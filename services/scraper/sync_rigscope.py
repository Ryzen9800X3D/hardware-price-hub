#!/usr/bin/env python3
"""legacy product_listings/price_snapshots → rigscope schema 同步（冪等：每次全量重建 rigscope 資料）。"""
import os, re, hashlib
from datetime import datetime, time
from zoneinfo import ZoneInfo
from sqlalchemy import create_engine, text

TW = ZoneInfo("Asia/Taipei")
URL = os.environ.get("DATABASE_URL", "postgresql://hwprice:hwprice2027@localhost:5433/hardware_price_hub")
engine = create_engine(URL)

CATMAP = {1: "cpu", 2: "gpu", 3: "mb", 4: "ram", 5: "ssd", 6: "psu", 7: "case", 8: "cooler", 9: "desktop"}
SUBTYPE = {"gpu": "desktop", "cpu": "desktop", "ram": "dimm", "ssd": "m2", "mb": "atx", "psu": "atx", "case": "tower", "cooler": "air", "desktop": "brand", "other": "misc"}

# 子分類 ID → slug 對照（供 export 用）
SUBCAT_SLUG = {
    10: "gpu/nvidia", 11: "gpu/amd", 12: "gpu/intel", 13: "gpu/pro",
    14: "cpu/amd-ryzen", 15: "cpu/intel-core", 16: "cpu/intel-ultra", 17: "cpu/xeon",
    18: "mb/am5", 19: "mb/am4", 20: "mb/lga1851", 21: "mb/lga1700",
    22: "ram/ddr4", 23: "ram/ddr5", 24: "ram/sodimm",
    25: "ssd/nvme-gen4", 26: "ssd/nvme-gen5", 27: "ssd/sata", 28: "ssd/external",
    29: "psu/atx", 30: "psu/sfx", 31: "psu/sfxl",
    32: "case/atx", 33: "case/matx", 34: "case/itx", 35: "case/full-tower",
    36: "cooler/air", 37: "cooler/aio", 38: "cooler/fan",
    39: "desktop/brand", 40: "desktop/diy", 41: "desktop/mini", 42: "desktop/aio",
}

BRAND_KEYS = [
    ("華碩", "ASUS"), ("微星", "MSI"), ("技嘉", "GIGABYTE"), ("華擎", "ASROCK"), ("藍寶石", "SAPPHIRE"),
    ("超微", "AMD"), ("英特爾", "INTEL"), ("金士頓", "KINGSTON"), ("芝奇", "GSKILL"), ("威剛", "ADATA"),
    ("三星", "SAMSUNG"), ("威騰", "WD"), ("美光", "CRUCIAL"), ("十銓", "TEAMGROUP"), ("海盜船", "CORSAIR"),
    ("創見", "TRANSCEND"), ("聯力", "LIANLI"), ("撼訊", "POWERCOLOR"), ("麗臺", "PNY"),
    ("ASUS", "ASUS"), ("MSI", "MSI"), ("GIGABYTE", "GIGABYTE"),
    ("ASROCK", "ASROCK"), ("SAPPHIRE", "SAPPHIRE"), ("AMD", "AMD"), ("INTEL", "INTEL"), ("KINGSTON", "KINGSTON"),
    ("G.SKILL", "GSKILL"), ("ADATA", "ADATA"), ("XPG", "ADATA"), ("SAMSUNG", "SAMSUNG"), ("WD", "WD"),
    ("CRUCIAL", "CRUCIAL"), ("MICRON", "CRUCIAL"), ("TEAMGROUP", "TEAMGROUP"), ("CORSAIR", "CORSAIR"),
    ("THERMALTAKE", "THERMALTAKE"), ("COOLER MASTER", "COOLERMASTER"), ("LIAN LI", "LIANLI"),
    ("SILVERSTONE", "SILVERSTONE"), ("FRACTAL", "FRACTAL"), ("ANTEC", "ANTEC"), ("MONTECH", "MONTECH"),
    ("CHIEFTEC", "CHIEFTEC"), ("SHARKOON", "SHARKOON"), ("INNO3D", "INNO3D"), ("PALIT", "PALIT"),
    ("ZOTAC", "ZOTAC"), ("EVGA", "EVGA"), ("PNY", "PNY"), ("YESTON", "YESTON"), ("MAXSUN", "MAXSUN"),
    ("GAINWARD", "GAINWARD"), ("POWERCOLOR", "POWERCOLOR"), ("ACER", "ACER"), ("HONOR", "HONOR"),
]

def parse_brand(title):
    t = title.upper()
    for key, bid in BRAND_KEYS:
        if key in t:
            return bid
    return "OTHER"

# 晶片→VRAM 對照（第二層驗證：標題沒標 VRAM 或標錯時用晶片型號推定）
VRAM_BY_CHIP = {
    "RTX5090": 32, "RTX5080": 16, "RTX5070TI": 16, "RTX5070": 12, "RTX5060TI16": 16, "RTX5060TI8": 8,
    "RTX5060": 8, "RTX4090": 24, "RTX4080SUPER": 16, "RTX4080": 16, "RTX4070TISUPER": 16,
    "RTX4070TI": 12, "RTX4070SUPER": 12, "RTX4070": 12, "RTX4060TI8": 8, "RTX4060TI": 8, "RTX4060": 8,
    "RX9070XT": 16, "RX9070": 16, "RX9070GRE": 12, "RX7900XTX": 24, "RX7900XT": 20,
    "RX7800XT": 16, "RX7700XT": 12, "RX7600XT": 16, "RX7600": 8, "RX7650GRE": 8,
    "RX6750GRE": 12, "RX6750XT": 12, "RX6650XT": 8, "RX6600": 8,
}

def parse_vram(t, chip=None):
    """VRAM 解析：①分隔符後的合法容量（避免 RX9070GRE 的 9070G 誤抓）②晶片型號推定。無法解析回傳 None。"""
    # ① 明確標註：必須在分隔符/字串開頭後，且 G/GB 後面不能再接英數字
    m = re.search(r"(?:^|[\s\-/｛{(])(?:O)?(4|6|8|10|11|12|16|20|24|32|40|48|64|80|96)\s*G(?:B)?(?![A-Z0-9])", t, re.I)
    if m:
        return int(m.group(1))
    # ② 晶片型號推定（RX9070GRE → 12GB）
    if chip:
        cu = re.sub(r"[^A-Z0-9]", "", chip.upper())
        for k, v in VRAM_BY_CHIP.items():
            if k in cu:
                return v
    return None

def detect_price_type(title):
    """從品名偵測價格條件：限搭機/限組裝→system、任搭/合購/加購→bundle、會員限定→member。"""
    t = title
    if re.search(r"限搭機|限組裝|裝機價|組裝價|整機價", t):
        return "system"
    if re.search(r"任搭|合購|加購|買就送|買一送", t):
        return "bundle"
    if re.search(r"會員限定|會員價", t):
        return "member"
    return "single"

def core_title(title):
    """去掉贈品/任搭/限搭等後綴，取主商品名稱（跨通路配對用）。"""
    t = title
    t = re.sub(r"[＋+].*$", "", t)  # ＋黑色鍵盤、+鍵盤
    t = re.sub(r"^[【\[（(][^】\]）)]{0,12}[】\]）)]\s*", "", t)  # 去掉開頭【加購優惠】等標記
    t = re.sub(r"(任搭|限搭機|限組裝|裝機價|組裝價|合購|加購|買就送|買一送|會員限定|下殺|殺|送).*$", "", t)
    return t.strip()

def parse_specs(cat, title):
    """回傳 {attr_key: (kind, value)}；無法解析時不寫入（取消猜測性預設值）。"""
    specs = {}
    t = title
    if cat == "gpu":
        m = re.search(r"(RTX|GTX)\s?(\d{3,4})\s?(Ti|SUPER)?|RX\s?(\d{3,4})\s?(XT|GRE)?", t, re.I)
        if m:
            if m.group(1):
                chip = f"{m.group(1).upper()} {m.group(2)}" + (f" {m.group(3).upper()}" if m.group(3) else "")
            else:
                chip = f"RX {m.group(4)}" + (f" {m.group(5).upper()}" if m.group(5) else "")
        else:
            chip = "未標註"
        specs["chip"] = ("text", chip)
        # VRAM：三層解析（明確標註→晶片推定），無法解析則不寫入
        vram = parse_vram(t, chip if chip != "未標註" else None)
        if vram:
            specs["vram_gb"] = ("int", vram)
        m = re.search(r"([二三四雙三])風扇|(\d)\s*風扇", t)
        fans = {"二": 2, "三": 3, "四": 4}.get(m.group(1)) if m and m.group(1) else (int(m.group(2)) if m else None)
        if fans:
            specs["fans"] = ("int", fans)
    elif cat == "cpu":
        m = re.search(r"(Ryzen\s?\d+\s?\w*|Core\s?(Ultra\s?)?i[3579][\d\-]?\w*|\d{4,5}[A-Z]{0,2})", t, re.I)
        if m:
            specs["processor"] = ("text", m.group(1))
        m = re.search(r"(AM[45]|LGA\s?\d{3,4})", t, re.I)
        if m:
            specs["socket"] = ("text", m.group(1).upper())
    elif cat == "ram":
        m = re.search(r"DDR[45]", t, re.I)
        if m:
            specs["memory_type"] = ("text", m.group(0).upper())
        # 速率：從 DDR4-2400 / DDR5 6000 / 3200CL16 解析，不猜測
        m = re.search(r"DDR[45][-\s]*(\d{3,4})", t, re.I)
        if not m:
            m = re.search(r"(\d{4})(?=\s*CL)", t)
        if m:
            specs["speed_mts"] = ("int", int(m.group(1)))
        # 容量：套裝總容量（第一個 GB/G 數字；lookbehind 避免 "2.5Gb" 誤抓 5）
        m = re.search(r"(?<![\d.])(\d+)\s*GB?(?![A-Z])", t, re.I)
        if m:
            specs["total_gb"] = ("int", int(m.group(1)))
        # 條數：只認明確的 "8GB×2" 標註（避免 UMAX 的 X 被誤判）
        m = re.search(r"(\d+)\s*GB?\s*[×xX*]\s*(\d+)", t)
        if m:
            specs["sticks"] = ("int", int(m.group(2)))
    elif cat == "ssd":
        m = re.search(r"(\d+)\s*TB", t, re.I)
        if m:
            specs["capacity_gb"] = ("int", int(m.group(1)) * 1000)
        else:
            m = re.search(r"(\d+)\s*GB", t, re.I)
            if m:
                specs["capacity_gb"] = ("int", int(m.group(1)))
        m = re.search(r"PCIe\s?[\d.]+", t, re.I)
        if m:
            specs["bus"] = ("text", m.group(0))
        m = re.search(r"M\.2|SATA|U\.2", t, re.I)
        if m:
            specs["form"] = ("text", m.group(0) if m else None)
    elif cat == "mb":
        m = re.search(r"(AM[45]|LGA\s?\d{3,4})", t, re.I)
        if m:
            specs["socket"] = ("text", m.group(1).upper())
        m = re.search(r"[BXHZ]\d{3}", t, re.I)
        if m:
            specs["chipset"] = ("text", m.group(0).upper())
        m = re.search(r"DDR[45]", t, re.I)
        if m:
            specs["memory_type"] = ("text", m.group(0).upper())
    elif cat == "psu":
        m = re.search(r"(\d{3,4})\s*W", t)
        if m:
            specs["watts"] = ("int", int(m.group(1)))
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
                   ps.price_ntd, ps.in_stock, ps.price_type, ps.scraped_at, COALESCE(c.slug, 'other') AS cat,
                   pl.subcategory_id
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
                 "PNY": "PNY", "YESTON": "Yeston", "MAXSUN": "MAXSUN", "GAINWARD": "Gainward",
                 "POWERCOLOR": "撼訊 PowerColor", "ACER": "Acer", "HONOR": "Honor"}
        for bid in brands:
            conn.execute(text("INSERT INTO rigscope.brands(brand_id,display_name) VALUES (:i,:n)"),
                         {"i": bid, "n": names.get(bid, bid)})

        # 商品（以核心品名+分類去重，跨通路同款合併；贈品/任搭後綴不影響 key）
        products = {}
        for r in rows:
            key = r.cat + "|" + norm(core_title(r.raw_title))
            pid = "p" + hashlib.md5(key.encode()).hexdigest()[:16]
            if pid not in products:
                # 子分類 slug（從 subcategory_id 轉）
                sub_slug = SUBCAT_SLUG.get(r.subcategory_id) if r.subcategory_id else None
                products[pid] = {"cat": r.cat, "brand": parse_brand(r.raw_title), "title": r.raw_title, "sub": sub_slug}
        for pid, p in products.items():
            specs = parse_specs(p["cat"], p["title"])
            # 子分類：從 sub slug 取最後段（例如 "gpu/nvidia" → "nvidia"）
            sub = p.get("sub", "").split("/")[-1] if p.get("sub") else SUBTYPE[p["cat"]]
            conn.execute(text("""INSERT INTO rigscope.products
                (product_id,category_code,subtype,brand_id,model_name,mpn_norm,revision,spec_label,status)
                VALUES (:id,:cat,:sub,:brand,:name,NULL,'',:label,'active')"""),
                {"id": pid, "cat": p["cat"], "sub": sub, "brand": p["brand"],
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
        obs_seen = set()  # (run_id, listing_id) 避免同刊登多 price_type 重複插入 observations
        best = {}  # (run_id, listing_id, ptype) → 當日最低在架價快照（無在架則留缺貨列）
        for r in rows:
            day = r.scraped_at.astimezone(TW).date()
            run_id = f"mig_{r.merchant}_{r.cat}_{day.isoformat()}"
            # 保留實際 price_type（single/bundle/system/member/promo），不再二分
            ptype = r.price_type if r.price_type in ("single", "bundle", "system", "member", "promo") else "single"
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
            pid = "p" + hashlib.md5((r.cat + "|" + norm(core_title(r.raw_title))).encode()).hexdigest()[:16]
            if (run_id, listing_id) not in obs_seen:
                obs_seen.add((run_id, listing_id))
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
