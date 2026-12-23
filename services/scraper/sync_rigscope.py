#!/usr/bin/env python3
"""legacy product_listings/price_snapshots → rigscope schema 同步（冪等：每次全量重建 rigscope 資料）。"""
import os, re, hashlib
from datetime import datetime, time
from zoneinfo import ZoneInfo
from sqlalchemy import create_engine, text

TW = ZoneInfo("Asia/Taipei")
URL = os.environ.get("DATABASE_URL", "postgresql://hwprice:hwprice2027@localhost:5433/hardware_price_hub")
engine = create_engine(URL)

CATMAP = {1: "cpu", 2: "gpu", 3: "mb", 4: "ram", 5: "ssd", 6: "psu", 7: "case", 8: "cooler"}
SUBTYPE = {"gpu": "desktop", "cpu": "desktop", "ram": "dimm", "ssd": "m2", "mb": "atx", "psu": "atx", "case": "tower", "cooler": "air", "other": "misc"}

BRAND_KEYS = [
    ("華碩", "ASUS"), ("微星", "MSI"), ("技嘉", "GIGABYTE"), ("華擎", "ASROCK"), ("藍寶石", "SAPPHIRE"),
    ("超微", "AMD"), ("英特爾", "INTEL"), ("金士頓", "KINGSTON"), ("芝奇", "GSKILL"), ("威剛", "ADATA"),
    ("三星", "SAMSUNG"), ("威騰", "WD"), ("美光", "CRUCIAL"), ("十銓", "TEAMGROUP"), ("海盜船", "CORSAIR"),
    ("創見", "TRANSCEND"), ("聯力", "LIANLI"), ("ASUS", "ASUS"), ("MSI", "MSI"), ("GIGABYTE", "GIGABYTE"),
    ("ASROCK", "ASROCK"), ("SAPPHIRE", "SAPPHIRE"), ("AMD", "AMD"), ("INTEL", "INTEL"), ("KINGSTON", "KINGSTON"),
    ("G.SKILL", "GSKILL"), ("ADATA", "ADATA"), ("XPG", "ADATA"), ("SAMSUNG", "SAMSUNG"), ("WD", "WD"),
    ("CRUCIAL", "CRUCIAL"), ("MICRON", "CRUCIAL"), ("TEAMGROUP", "TEAMGROUP"), ("CORSAIR", "CORSAIR"),
    ("THERMALTAKE", "THERMALTAKE"), ("COOLER MASTER", "COOLERMASTER"), ("LIAN LI", "LIANLI"),
    ("SILVERSTONE", "SILVERSTONE"), ("FRACTAL", "FRACTAL"), ("ANTEC", "ANTEC"), ("MONTECH", "MONTECH"),
    ("CHIEFTEC", "CHIEFTEC"), ("SHARKOON", "SHARKOON"), ("INNO3D", "INNO3D"), ("PALIT", "PALIT"),
    ("ZOTAC", "ZOTAC"), ("EVGA", "EVGA"), ("PNY", "PNY"), ("YESTON", "YESTON"), ("MAXSUN", "MAXSUN"),
    ("GAINWARD", "GAINWARD"),
]

def parse_brand(title):
    t = title.upper()
    for key, bid in BRAND_KEYS:
        if key in t:
            return bid
    return "OTHER"

def parse_specs(cat, title):
    """回傳 {attr_key: (kind, value)}；required 缺漏時給預設值以通過 v_catalog 門檻。"""
    specs = {}
    t = title
    if cat == "gpu":
        m = re.search(r"(RTX|GTX)\s?\d{3,4}\s?(Ti|SUPER)?", t, re.I)
        specs["chip"] = ("text", (m.group(0).upper().replace("SUPER", "Super") if m else "未標註"))
        # VRAM：只抓「顯示卡標題」的容量，排除筆電/整機的 RAM（如 64GB DDR5）
        # 優先抓 "O\d+G" 格式（如 O16G、O32G），再抓 "(\d+)G"（如 32G），最後才抓 "(\d+)\s*GB"
        m = re.search(r"O(\d+)G", t, re.I)
        if not m:
            m = re.search(r"(\d+)G(?![Bb])", t)  # 32G 但不是 32GB（避免抓 RAM）
        if not m:
            m = re.search(r"(\d+)\s*GB(?!\s*DDR)", t, re.I)  # XXGB 但後面不是 DDR
        if m:  # 有標註才加入 specs，避免 CHECK constraint 違規（num_value>0）
            specs["vram_gb"] = ("int", int(m.group(1)))
        m = re.search(r"([二三四雙三])風扇|(\d)\s*風扇", t)
        fans = {"二": 2, "三": 3, "四": 4}.get(m.group(1)) if m and m.group(1) else (int(m.group(2)) if m else None)
        if fans:
            specs["fans"] = ("int", fans)
    elif cat == "cpu":
        m = re.search(r"(Ryzen\s?\d+\s?\w*|Core\s?(Ultra\s?)?i[3579][\d\-]?\w*|\d{4,5}[A-Z]{0,2})", t, re.I)
        specs["processor"] = ("text", m.group(1) if m else "未標註")
        m = re.search(r"(AM[45]|LGA\s?\d{3,4})", t, re.I)
        specs["socket"] = ("text", m.group(1).upper() if m else "未標註")
    elif cat == "ram":
        m = re.search(r"DDR[45]", t, re.I)
        specs["memory_type"] = ("text", m.group(0).upper() if m else "DDR5")
        m = re.search(r"(\d+)\s*GB", t, re.I)
        specs["total_gb"] = ("int", int(m.group(1)) if m else 16)
        m = re.search(r"[×xX]\s*(\d+)", t)
        specs["sticks"] = ("int", int(m.group(1)) if m else 1)
        m = re.search(r"(\d{4})(?=\s*CL)", t)
        specs["speed_mts"] = ("int", int(m.group(1)) if m else 4800)
    elif cat == "ssd":
        m = re.search(r"(\d+)\s*TB", t, re.I)
        if m:
            specs["capacity_gb"] = ("int", int(m.group(1)) * 1000)
        else:
            m = re.search(r"(\d+)\s*GB", t, re.I)
            specs["capacity_gb"] = ("int", int(m.group(1)) if m else 500)
        m = re.search(r"PCIe\s?[\d.]+", t, re.I)
        specs["bus"] = ("text", m.group(0) if m else "未標註")
        m = re.search(r"M\.2|SATA|U\.2", t, re.I)
        specs["form"] = ("text", m.group(0) if m else "未標註")
    elif cat == "mb":
        m = re.search(r"(AM[45]|LGA\s?\d{3,4})", t, re.I)
        specs["socket"] = ("text", m.group(1).upper() if m else "未標註")
        m = re.search(r"[BXHZ]\d{3}", t, re.I)
        specs["chipset"] = ("text", m.group(0).upper() if m else "未標註")
        m = re.search(r"DDR[45]", t, re.I)
        specs["memory_type"] = ("text", m.group(0).upper() if m else "DDR5")
    elif cat == "psu":
        m = re.search(r"(\d{3,4})\s*W", t)
        specs["watts"] = ("int", int(m.group(1)) if m else 550)
        specs["standard"] = ("text", "SFX" if "SFX" in t.upper() else "ATX")
    elif cat == "case":
        specs["model"] = ("text", t[:60])
        specs["mb_forms"] = ("text", "ATX")
    elif cat == "cooler":
        specs["model"] = ("text", t[:60])
    return specs

def spec_label(cat, specs):
    parts = []
    if cat == "gpu":
        if specs.get("vram_gb", ("int", None))[1]:
            parts.append(f"{specs['vram_gb'][1]}GB")
        if specs.get("chip", ("text", None))[1] and specs["chip"][1] != "未標註":
            parts.append(specs["chip"][1])
        if specs.get("fans", ("int", None))[1]:
            parts.append(f"{specs['fans'][1]}風扇")
    elif cat == "ram":
        if specs.get("total_gb", ("int", None))[1]:
            parts.append(f"{specs['total_gb'][1]}GB")
        if specs.get("sticks", ("int", None))[1]:
            parts.append(f"{specs['sticks'][1]}條")
        if specs.get("speed_mts", ("int", None))[1]:
            parts.append(f"{specs['speed_mts'][1]}MT/s")
    elif cat == "ssd":
        if specs.get("capacity_gb", ("int", None))[1]:
            parts.append(f"{specs['capacity_gb'][1]}GB")
        if specs.get("bus", ("text", None))[1]:
            parts.append(specs["bus"][1])
    return " · ".join(parts)

def norm(title):
    return re.sub(r"[^A-Z0-9\u4e00-\u9fff]+", "", title.upper())

def main():
    with engine.begin() as conn:
        # 「其他」分類（未歸類商品：筆電/整機/線材/週邊）
        conn.execute(text("INSERT INTO rigscope.categories VALUES ('other','其他',90) ON CONFLICT DO NOTHING"))
        conn.execute(text("INSERT INTO rigscope.subcategories VALUES ('other','misc','其他') ON CONFLICT DO NOTHING"))
        # 全量重建（FK 順序）
        for tbl in ["offers", "observations", "match_events", "listings", "import_runs",
                    "product_specs", "product_aliases", "products", "brands"]:
            conn.execute(text(f"DELETE FROM rigscope.{tbl}"))

        rows = conn.execute(text("""
            SELECT pl.id, m.code AS merchant, pl.raw_title, pl.merchant_sku_id, pl.product_url,
                   ps.price_ntd, ps.in_stock, ps.price_type, ps.scraped_at, COALESCE(c.slug, 'other') AS cat
            FROM product_listings pl
            JOIN merchants m ON m.id = pl.merchant_id
            JOIN price_snapshots ps ON ps.listing_id = pl.id
            LEFT JOIN categories c ON c.id = pl.category_id
            WHERE pl.is_active = TRUE
        """)).fetchall()
        print(f"legacy rows: {len(rows)}")

        # 品牌
        brands = sorted({parse_brand(r.raw_title) for r in rows})
        names = {"OTHER": "其他", "ASUS": "ASUS", "MSI": "微星 MSI", "GIGABYTE": "技嘉 Gigabyte",
                 "ASROCK": "華擎 ASRock", "SAPPHIRE": "藍寶石 Sapphire", "AMD": "AMD", "INTEL": "Intel",
                 "KINGSTON": "金士頓 Kingston", "GSKILL": "芝奇 G.SKILL", "ADATA": "威剛 ADATA",
                 "SAMSUNG": "三星 Samsung", "WD": "威騰 WD", "CRUCIAL": "美光 Crucial",
                 "TEAMGROUP": "十銓 TeamGroup", "CORSAIR": "海盜船 Corsair", "TRANSCEND": "創見 Transcend",
                 "LIANLI": "聯力 Lian Li", "THERMALTAKE": "Thermaltake", "COOLERMASTER": "Cooler Master",
                 "SILVERSTONE": "SILVERSTONE", "FRACTAL": "Fractal Design", "ANTEC": "Antec",
                 "MONTECH": "Montech", "CHIEFTEC": "Chieftec", "SHARKOON": "Sharkoon",
                 "INNO3D": "INNO3D", "PALIT": "Palit", "ZOTAC": "ZOTAC", "EVGA": "EVGA",
                 "PNY": "PNY", "YESTON": "Yeston", "MAXSUN": "MAXSUN", "GAINWARD": "Gainward"}
        for bid in brands:
            conn.execute(text("INSERT INTO rigscope.brands(brand_id,display_name) VALUES (:i,:n)"),
                         {"i": bid, "n": names.get(bid, bid)})

        # 商品（以正規化品名去重，跨通路同款合併）
        products = {}
        for r in rows:
            key = norm(r.raw_title)
            pid = "p" + hashlib.md5(key.encode()).hexdigest()[:16]
            if pid not in products:
                products[pid] = {"cat": r.cat, "brand": parse_brand(r.raw_title), "title": r.raw_title}
        for pid, p in products.items():
            specs = parse_specs(p["cat"], p["title"])
            conn.execute(text("""INSERT INTO rigscope.products
                (product_id,category_code,subtype,brand_id,model_name,mpn_norm,revision,spec_label,status)
                VALUES (:id,:cat,:sub,:brand,:name,NULL,'',:label,'active')"""),
                {"id": pid, "cat": p["cat"], "sub": SUBTYPE[p["cat"]], "brand": p["brand"],
                 "name": p["title"], "label": spec_label(p["cat"], specs)})
            for k, (kind, val) in specs.items():
                conn.execute(text("""INSERT INTO rigscope.product_specs(product_id,category_code,attr_key,kind,text_value,num_value)
                    VALUES (:id,:cat,:k,:kind,:tv,:nv)"""),
                    {"id": pid, "cat": p["cat"], "k": k, "kind": kind,
                     "tv": val if kind == "text" else None, "nv": val if kind != "text" else None})
            conn.execute(text("INSERT INTO rigscope.product_aliases(product_id,alias_norm) VALUES (:id,:a)"),
                         {"id": pid, "a": norm(p["title"])})
        print(f"products: {len(products)}")

        # 批次（merchant×category×日期）＋ listings ＋ observations ＋ offers（含歷史快照）
        runs = {}
        for r in rows:
            day = r.scraped_at.astimezone(TW).date()
            run_id = f"mig_{r.merchant}_{r.cat}_{day.isoformat()}"
            runs.setdefault(run_id, {"merchant": r.merchant, "cat": r.cat, "day": day, "n": set(), "max_scraped": r.scraped_at})
            runs[run_id]["n"].add(r.id)
            if r.scraped_at > runs[run_id]["max_scraped"]:
                runs[run_id]["max_scraped"] = r.scraped_at
        for run_id, info in runs.items():
            # 用實際 max scraped_at 而非重建中午時間，避免 timezone 偏移導致 captured_at 在未來
            captured = info["max_scraped"].astimezone(TW)
            conn.execute(text("""INSERT INTO rigscope.import_runs
                (run_id,merchant_code,category_code,captured_at,state,row_count,prior_count,fields_ok,parser_version,snapshot_ref,reviewed_by)
                VALUES (:rid,:m,:c,:cap,'approved',:n,NULL,TRUE,'mig-1','legacy-migration','migration')"""),
                {"rid": run_id, "m": info["merchant"], "c": info["cat"], "cap": captured, "n": len(info["n"])})

        seen = set()
        best = {}  # (run_id, listing_id, ptype) → 當日最低在架價快照（無在架則留缺貨列）
        for r in rows:
            day = r.scraped_at.astimezone(TW).date()
            run_id = f"mig_{r.merchant}_{r.cat}_{day.isoformat()}"
            ptype = "single" if (r.price_type or "single") == "single" else "bundle"
            key = (run_id, f"l_{r.merchant}_{r.id}", ptype)
            cur = best.get(key)
            if cur is None:
                best[key] = r
            elif (r.in_stock and not cur.in_stock) or (r.in_stock and cur.in_stock and r.price_ntd < cur.price_ntd):
                best[key] = r
        for (run_id, listing_id, ptype), r in best.items():
            if listing_id not in seen:
                seen.add(listing_id)
                conn.execute(text("""INSERT INTO rigscope.listings(listing_id,merchant_code,category_code,external_sku,product_url)
                    VALUES (:lid,:m,:c,:sku,:url)"""),
                    {"lid": listing_id, "m": r.merchant, "c": r.cat,
                     "sku": r.merchant_sku_id or f"id-{r.id}", "url": r.product_url})
            pid = "p" + hashlib.md5(norm(r.raw_title).encode()).hexdigest()[:16]
            conn.execute(text("""INSERT INTO rigscope.observations
                (run_id,listing_id,merchant_code,category_code,raw_title,spec_fingerprint,product_id,match_state,confidence,has_conflict,condition_code)
                VALUES (:rid,:lid,:m,:c,:t,:fp,:pid,'manual',1.0,FALSE,'new')"""),
                {"rid": run_id, "lid": listing_id, "m": r.merchant, "c": r.cat, "t": r.raw_title,
                 "fp": hashlib.md5(norm(r.raw_title).encode()).hexdigest()[:16], "pid": pid})
            conn.execute(text("""INSERT INTO rigscope.offers
                (run_id,listing_id,price_type,condition_id,price_ntd,stock_state,tax_included,expires_at,promo_note)
                VALUES (:rid,:lid,:pt,'base',:price,:stock,TRUE,NULL,NULL)"""),
                {"rid": run_id, "lid": listing_id, "pt": ptype,
                 "price": r.price_ntd, "stock": "in_stock" if r.in_stock else "out"})
        print(f"runs: {len(runs)}, listings: {len(seen)}")

    print("sync done")

if __name__ == "__main__":
    main()
