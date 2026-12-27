"""Refresh both Tom's Hardware hierarchies atomically. Run with --check for a dry run."""
import argparse
from datetime import date
import json
import logging
import os
import re
import tempfile
import time

import httpx
from bs4 import BeautifulSoup

from tom_scores import SNAPSHOT, URLS

HEADINGS = {
    "cpu": {"Gaming": "gaming", "Single-Threaded": "single", "Multi-Threaded": "multi",
            "Integrated GPU Gaming": "igpu"},
    "gpu": {"Rasterization": "raster", "Ray Tracing": "rt"},
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def tables(cat, html):
    doc = BeautifulSoup(html, "lxml")
    stamp = doc.select_one("time[datetime]")
    require(stamp, f"{cat} 缺少來源日期")
    found = {}
    for table in doc.select("table"):
        heading = table.find_previous(["h2", "h3"])
        if not heading:
            continue
        title = heading.get_text(" ", strip=True)
        for prefix, key in HEADINGS[cat].items():
            if not title.startswith(prefix + " " + cat.upper() + " Benchmarks"):
                continue
            require(key not in found, f"重複表格 {key}")
            found[key] = [[c.get_text(" ", strip=True) for c in row.select("td,th")]
                          for row in table.select("tr")]
    require(set(found) == set(HEADINGS[cat].values()), f"{cat} 表格不完整")
    return date.fromisoformat(stamp["datetime"][:10]).isoformat(), found


def parse_cpu(source):
    result = {}
    for key, rows in source.items():
        cols = {"gaming": [(2, "gaming")], "igpu": [(1, "igpu720"), (2, "igpu1080")]}.get(key, [(1, key)])
        if key == "igpu":
            require(rows[0][1:3] == ["1280x720", "1920x1080"], "內顯解析度變更")
        elif key == "gaming":
            require("1080p" in rows[0][2], "CPU 遊戲解析度變更")
        for row in rows[1:]:
            model = row[0].split(" ($")[0].split(" (Intel UHD")[0]
            model = model.replace("Ryzen 9 9700X", "Ryzen 7 9700X").replace("Ryzen 7 7900X3D", "Ryzen 9 7900X3D")
            names = [model]
            if model.endswith(" / 105W TDP"):
                base = model.removesuffix(" / 105W TDP")
                names = [base, base + " (105W)"]
            for col, metric in cols:
                for name, raw in zip(names, row[col].split(" / "), strict=True):
                    require(re.fullmatch(r"(Ryzen|Core) [\w .()+-]{2,70}", name), f"未知 CPU {name}")
                    require(re.fullmatch(r"\d+(?:\.\d+)?%", raw), f"無效百分比 {raw}")
                    entry = result.setdefault(name, {})
                    require(metric not in entry, f"重複 {name} {metric}")
                    entry[metric] = float(raw[:-1])
    return result


def parse_gpu(source, previous):
    result = {}
    # Only reuse unambiguous VRAM mappings. Preserve unnamed variants without guessing.
    aliases = {}
    for name in previous:
        aliases.setdefault(re.sub(r" \d+GB$", "", name), []).append(name)
    for mode, rows in source.items():
        require(rows[0][2:] == ["1080p Ultra", "1440p Ultra", "4K Ultra"], "GPU 欄位變更")
        for row in rows[1:]:
            name = re.sub(r"^(?:NVIDIA |AMD |Intel )?(?:GeForce |Radeon )?", "", row[0]).upper()
            name = re.sub(r"(\d+) GB$", r"\1GB", name)
            require(re.fullmatch(r"(RTX|GTX|RX|ARC) [A-Z0-9 +]{2,45}", name), f"未知 GPU {name}")
            if len(aliases.get(name, [])) == 1:
                name = aliases[name][0]
            entry = result.setdefault(name, {})
            require(mode not in entry and len(row) == 5, f"重複或缺欄 {name}")
            entry[mode], entry[mode+"Pct"] = [], []
            for cell in row[2:]:
                match = re.fullmatch(r"(\d+(?:\.\d+)?)%\s*\((\d+(?:\.\d+)?)\)", cell)
                require(match, f"無效 FPS {cell}")
                entry[mode].append(float(match[2]))
                entry[mode+"Pct"].append(float(match[1]))
    return result


def validate(data, old):
    for cat in HEADINGS:
        require(data["dates"][cat] >= old["dates"][cat], f"{cat} 日期倒退")
        require(len(old[cat].keys() & data[cat].keys()) >= len(old[cat]) * .85, f"{cat} 型號異常減少")
    for key in ("gaming", "single", "multi", "igpu720", "igpu1080"):
        vals = [r[key] for r in data["cpu"].values() if key in r]
        require(len(vals) >= .85 * sum(key in r for r in old["cpu"].values()), f"{key} 樣本驟減")
        require(max(vals) == 100 and min(vals) > 0, f"{key} 基準異常")
    for mode in ("raster", "rt"):
        for i in range(3):
            rows = list(data["gpu"].values())
            peak = max(r[mode][i] for r in rows)
            for r in rows:
                fps, pct = r[mode][i], r[mode+"Pct"][i]
                require(0 < fps < 5000 and 0 < pct <= 100 and abs(100*fps/peak-pct) < .3,
                        f"{mode} FPS 與相對百分比不符")
            require(any(r[mode+"Pct"][i] == 100 for r in rows), "缺少 GPU 基準")


def fetch(url):
    for attempt in range(3):
        try:
            r = httpx.get(url, follow_redirects=True, timeout=30)
            r.raise_for_status()
            return r.text
        except httpx.HTTPError:
            if attempt == 2:
                raise
            time.sleep(3 * (attempt + 1))


def refresh(path=SNAPSHOT, download=fetch, check=False):
    old = json.loads(path.read_text())
    data = {"dates": {}}
    for cat, url in URLS.items():
        stamp, source = tables(cat, download(url))
        data["dates"][cat] = stamp
        data[cat] = parse_cpu(source) if cat == "cpu" else parse_gpu(source, old[cat])
        print(cat, stamp, len(data[cat]))
    validate(data, old)
    if data == old:
        print("評測無變更")
        return False
    if not check:
        with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as tmp:
            json.dump(data, tmp, ensure_ascii=False, indent=2)
            tmp.write("\n")
        os.chmod(tmp.name, 0o644)
        os.replace(tmp.name, path)
    print("評測有變更")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    try:
        refresh(check=parser.parse_args().check)
    except Exception:
        logging.exception("評測更新失敗，保留原快照")
        raise
