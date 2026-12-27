"""Import the shared Tom's Hardware snapshot without manufacturing retail listings."""
import json
import re
import unicodedata
from pathlib import Path

from sqlalchemy import text

import cpu_reviews
from catalog import cpu_name, eligible

SNAPSHOT = Path(__file__).resolve().parents[2] / "apps/web/lib/gaming.json"
SOURCE = "TomsHardware"
URLS = {k: f"https://www.tomshardware.com/reviews/{k}-hierarchy,{n}.html"
        for k, n in (("cpu", 4312), ("gpu", 4388))}
PREFIX = "tom-current-"
RES = ["1080", "1440", "4k"]


def model(cat, title):
    title = unicodedata.normalize("NFKC", cpu_name(title))
    if cat == "cpu":
        title = re.sub(r"^【任搭】|~任搭價~", "", title)
    if not eligible(cat, title):
        return None
    if cat == "cpu":
        m = re.search(r"Ryzen\s*([3579])\s*(\d{4}\w*)|Core\s*Ultra\s*(\d)\s*(\d+\w*)( Plus)?|Core\s*i(\d)[ -]*(\d+\w*)", title, re.I)
        if not m:
            return None
        if m[1]:
            return f"Ryzen {m[1]} {m[2].upper()}"
        if m[3]:
            return f"Core Ultra {m[3]} {m[4].upper()}" + (" Plus" if m[5] else "")
        return f"Core i{m[6]}-{m[7].upper()}"
    m = re.search(r"(RTX|RX|ARC)\s*([AB]?\d{3,4})(?:\s*(TI SUPER|TI|SUPER|XTX|XT LP|XT|GRE|D V2|D\b))?", title.upper())
    gb = re.search(r"(?<!\d)(\d{1,2})\s*G(?:B|\b)", title.upper())
    if m and gb:
        return " ".join(x for x in m.groups() if x) + f" {gb[1]}GB"


def scores(cat, entry):
    if cat == "cpu":
        for key, value in entry.items():
            yield key, value, value
    else:
        for mode in ("raster", "rt"):
            for i, res in enumerate(RES):
                yield mode+"_"+res, entry[mode][i], entry[mode+"Pct"][i]


def clear_matches(conn):
    cpu_reviews.clear(conn)
    for prefix in ("tom-2026-11-", PREFIX):
        conn.execute(text("""DELETE FROM rigscope.benchmark_results
            WHERE suite_id LIKE :pattern AND scope='chip_reference'"""), {"pattern": prefix+"%"})
    conn.execute(text("""DELETE FROM rigscope.benchmark_suites s
        WHERE source_name='TomsHardware' AND suite_id LIKE 'tom-2026-11-%'
        AND NOT EXISTS (SELECT FROM rigscope.benchmark_results b WHERE b.suite_id=s.suite_id)"""))


def canonical(conn, cat, name):
    token = f"{cat}/{name}"
    pid = conn.execute(text("SELECT id FROM canonical_products WHERE specs_json->>'tom_model'=:token"),
                       {"token": token}).scalar_one_or_none()
    if pid is None:
        brand = "AMD" if name.startswith(("RX", "Ryzen")) else "NVIDIA" if name.startswith("RTX") else "Intel"
        pid = conn.execute(text("""INSERT INTO canonical_products(category_id,brand,canonical_name,specs_json)
            SELECT id,:brand,:name,jsonb_build_object('tom_model',CAST(:token AS text)) FROM categories
            WHERE slug=:cat RETURNING id"""), dict(brand=brand, name=name, token=token, cat=cat)).scalar_one()
    return pid


def load(conn):
    cpu_reviews.load(conn, model, canonical)
    data = json.loads(SNAPSHOT.read_text())
    dates = data.pop("dates")
    source = conn.execute(text("SELECT id FROM benchmark_sources WHERE name='TomsHardware'")).scalar_one()
    conn.execute(text("""INSERT INTO rigscope.scenarios VALUES
        ('cpu','igpu720','內顯 720p',4),('cpu','igpu1080','內顯 1080p',5),
        ('gpu','rt_1080','光追 1080p',4),('gpu','rt_1440','光追 1440p',5),
        ('gpu','rt_4k','光追 4K',6) ON CONFLICT (category_code,scenario_code) DO NOTHING"""))
    for cat, entries in data.items():
        refs = {}
        for name, entry in entries.items():
            pid = canonical(conn,cat,name)
            conn.execute(text("""DELETE FROM benchmark_scores WHERE source_id=:src AND canonical_product_id=:pid
                AND measured_at=:date"""), dict(src=source, pid=pid, date=dates[cat]))
            for key, raw, pct in scores(cat, entry):
                if pct == 100:
                    refs[key] = (name, raw)
                conn.execute(text("""INSERT INTO benchmark_scores
                    (canonical_product_id,source_id,metric_key,raw_value,normalized_score,source_url,measured_at)
                    VALUES (:pid,:src,:key,:raw,:pct,:url,:date)"""),
                    dict(pid=pid, src=source, key=key, raw=raw, pct=pct, url=URLS[cat], date=dates[cat]))
        for key, (ref, base) in refs.items():
            setup = ("Ultra · geometric mean" if cat == "gpu" else
                     "1080p gaming" if key == "gaming" else
                     "Integrated graphics" if key.startswith("igpu") else "CPU applications")
            conn.execute(text("""INSERT INTO rigscope.benchmark_suites
                VALUES (:suite,:cat,:scenario,:version,:source,:url,:setup,:unit,true,:ref,:base)
                ON CONFLICT (suite_id) DO UPDATE SET reference_value=excluded.reference_value,
                version_tag=excluded.version_tag,reference_name=excluded.reference_name,test_setup=excluded.test_setup"""),
                dict(suite=PREFIX+key, cat=cat, scenario=key.replace("raster_", "game_"), version=dates[cat],
                     source=SOURCE, url=URLS[cat], setup=setup, unit="FPS" if cat=="gpu" else "%", ref=ref, base=base))
        for pid, title in conn.execute(text("SELECT product_id,model_name FROM rigscope.products WHERE category_code=:cat"), {"cat": cat}):
            entry = entries.get(model(cat, title))
            if entry:
                for key, raw, _ in scores(cat, entry):
                    conn.execute(text("""INSERT INTO rigscope.benchmark_results VALUES
                        (:suite,:pid,:cat,:raw,:date,'chip_reference')"""),
                        dict(suite=PREFIX+key, pid=pid, cat=cat, raw=raw, date=dates[cat]))


if __name__ == "__main__":
    from db import engine
    with engine.begin() as conn:
        conn.execute(text("SELECT pg_advisory_xact_lock(834521)"))
        clear_matches(conn)
        load(conn)
