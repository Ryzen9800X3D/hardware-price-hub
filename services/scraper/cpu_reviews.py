"""Independent historical CPU comparisons. Never rescale them onto the Tom's chart."""
import hashlib
import json
import re
from pathlib import Path

from bs4 import BeautifulSoup
import httpx
from sqlalchemy import text

FILE = Path(__file__).resolve().parents[2] / "apps/web/lib/cpu-reviews.json"
CHART = "https://tpucdn.com/review/amd-ryzen-7-7700-non-x/images/relative-performance-games-1920-1080.png"
CHART_SHA = "a4ad7509687288a8cccd62faf003bea8d32c8f3ed1e38a17bdc15aaac8e0f871"
SUITES = {"cb": "computerbase-720p-20230109", "tpu": "techpowerup-1080p-20230109"}


def computerbase(html, previous):
    doc = BeautifulSoup(html, "lxml")
    rows = doc.select("#diagramm-performancerating-rasterizer-avg-fps .chart__row")
    values = {}
    for row in rows:
        name = row.select_one(".chart__item").get_text(" ", strip=True).split(" DDR")[0]
        name = re.sub(r"^(Intel|AMD) ", "", name)
        value = float(row.select_one(".chart__label").text.strip().replace(",", "."))
        if name in values or name not in previous or not 0.8*previous[name] < value < 1.2*previous[name]:
            raise ValueError(f"ComputerBase 型號或數值變更過大 {name}")
        values[name] = value
    if values.keys() != previous.keys():
        raise ValueError("ComputerBase 表格不完整")
    return values


def refresh():
    data = json.loads(FILE.read_text())
    with httpx.Client(follow_redirects=True, timeout=20) as client:
        try:
            cb = data["cb"]
            values = computerbase(client.get(cb["url"]).raise_for_status().text, cb["scores"])
            if values != cb["scores"]:
                cb["scores"] = values
                tmp = FILE.with_suffix(".tmp")
                tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")
                tmp.replace(FILE)
            print("ComputerBase 已核對", len(values))
        except (ValueError, AttributeError, httpx.HTTPError) as e:
            print(f"::warning::ComputerBase 保留上次數值 {e}")
        try:
            if hashlib.sha256(client.get(CHART).raise_for_status().content).hexdigest() != CHART_SHA:
                print("::warning::TechPowerUp 圖表已變更，需重新核對")
            else:
                print("TechPowerUp 圖表未變更")
        except httpx.HTTPError:
            print("::warning::TechPowerUp 圖表暫時無法核對")
        for review, phrase in zip(data["hub"].values(), ["7700 just 5% slower", "from the 35% seen with the Medium settings to 28%"], strict=True):
            try:
                doc = BeautifulSoup(client.get(review["url"]).raise_for_status().text, "lxml")
                if phrase not in doc.get_text(" ", strip=True):
                    print("::warning::TechSpot 原文有變動，需重新核對 "+review["url"])
            except httpx.HTTPError:
                print("::warning::TechSpot 暫時無法核對，保留原評測 "+review["url"])


def clear(conn):
    for suite in SUITES.values():
        conn.execute(text("DELETE FROM rigscope.benchmark_results WHERE suite_id=:suite"), {"suite":suite})
    conn.execute(text("DELETE FROM rigscope.reviews WHERE source_name='Hardware Unboxed / TechSpot' AND review_id LIKE 'hub-cpu-%'"))


def load(conn, model, canonical):
    data = json.loads(FILE.read_text())
    products = [(pid, model("cpu", title)) for pid,title in conn.execute(text(
        "SELECT product_id,model_name FROM rigscope.products WHERE category_code='cpu'"))]
    for key, suite in SUITES.items():
        r = data[key]
        ref = "Ryzen 7 7700" if key == "tpu" else "Core i5-13600K"
        args = dict(suite=suite, date=r["date"], source=r["source"], url=r["url"],
                    setup=r["setup"], unit=r["unit"].strip(), ref=ref, base=r["scores"][ref])
        conn.execute(text("""INSERT INTO rigscope.benchmark_suites VALUES
            (:suite,'cpu','gaming',:date,:source,:url,:setup,:unit,true,:ref,:base)
            ON CONFLICT (suite_id) DO UPDATE SET reference_value=excluded.reference_value"""),args)
        conn.execute(text("""INSERT INTO benchmark_sources(name,url) VALUES (:source,:url)
            ON CONFLICT (name) DO NOTHING"""), args)
        for name, value in r["scores"].items():
            row = dict(args, pid=canonical(conn,"cpu",name), value=value, pct=value*100/args["base"])
            conn.execute(text("""DELETE FROM benchmark_scores WHERE canonical_product_id=:pid
                AND source_url=:url AND metric_key=:suite"""),row)
            conn.execute(text("""INSERT INTO benchmark_scores
                (source_id,canonical_product_id,metric_key,source_url,measured_at,raw_value,normalized_score)
                SELECT id,:pid,:suite,:url,:date,:value,:pct FROM benchmark_sources WHERE name=:source"""),row)
        for pid, name in products:
            if name in r["scores"]:
                conn.execute(text("""INSERT INTO rigscope.benchmark_results VALUES
                    (:suite,:pid,'cpu',:value,:date,'chip_reference')"""),
                    dict(args,pid=pid,value=r["scores"][name]))
    for pid, name in products:
        if name in data["hub"]:
            review = data["hub"][name]
            conn.execute(text("""INSERT INTO rigscope.reviews
                (review_id,product_id,source_name,source_url,published_on,scope,summary_zh)
                VALUES (:rid,:pid,'Hardware Unboxed / TechSpot',:url,:date,'chip_reference',:summary)"""),
                dict(rid="hub-cpu-"+pid,pid=pid,url=review["url"],date=review["date"],summary=review["text"]))


if __name__ == "__main__":
    refresh()
