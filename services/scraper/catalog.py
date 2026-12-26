"""Only standalone parts with enough information for the buying guide."""
import re
import unicodedata

EXCLUDE = re.compile(
    r"限組裝|裝機價|合購|會員價|加購|任搭|限搭|組裝價|組合價|搭購|專案|促銷|現省|準系統|整機|電腦|主機板|機殼|"
    r"筆電|筆記型|掌機|電競主機|酷!PC|欣亞PC|破界|曜界|麥拉倫|CUBI|NUC |Win1[01]|"
    r"EliteBook|ProArt|PRO DP|NAS\b|QNAP|Synology|\d+Bay|外接盒|擴充卡|"
    r"轉接|支撐架|延長線|散熱器|導管|TDP:|水冷頭|\d+吋|(?<!80)\+(?!\s*(?:牌|認證))", re.I
)


def cpu_name(name):
    return re.sub(r"^([｛{]?AMD )R([3579])\s+(?=\d{4})", r"\1Ryzen \2 ", name, flags=re.I)


def ryzen_key(name):
    s = cpu_name(name)
    match = re.match(r"^[｛{]?AMD Ryzen\s*([3579])\s+(\d{4}[A-Z0-9]*)(?=[盒｝}【\s]|$)", s, re.I)
    if match:
        package = "mpk" if "MPK" in s.upper() else "tray" if re.search("散裝|無外盒|Tray", s, re.I) else "retail"
        return (*match.groups(), package)


def eligible(cat, name):
    s = unicodedata.normalize("NFKC", cpu_name(name) if cat == "cpu" else name)
    # 去除 ~加送/送…~ 贈品片段（例：贈「行動電源」誤觸「行動」排除）
    s = re.sub(r"~[^~]*~", "", s)
    # 2.5吋 是 SATA SSD 常見尺寸，非筆電/螢幕吋數，避免被 \d+吋 誤排除
    s = s.replace("2.5吋", "2.5寸")
    if cat == "cpu" and ryzen_key(s):
        s = s.replace("含散熱器", "")
    if EXCLUDE.search(s):
        return False
    if cat == "cpu":
        return bool(re.search(r"Ryzen\s*[3579]\s*\d{4}|Core\s*(?:i[3579]-?\s*\d{4,5}|Ultra\s*[3579]\s*\d{3})", s, re.I)
                    and re.search(r"\d+核", s) and not re.search(r"DDR[45]|SSD|RTX|\d{3}[UH]\b", s, re.I))
    if cat == "gpu":
        return bool(re.search(r"(?:RTX|GTX|RX)\s*\d{4}|Arc\s*[AB]\d{3}", s, re.I)
                    and not re.search(r"Ryzen|Core i|(?<!G)DDR[45](?!X)|SSD|顯卡架|品牌機|\d{3,4}W\b", s, re.I))
    if cat == "ssd":
        return bool(re.search(r"\d+\s*(?:TB|GB|G\b)", s, re.I)
                    and re.search(r"NVMe|M\.2|SATA|PCIe|Gen[345]", s, re.I)
                    and not re.search(r"USB|Type-C|行動|外接|DDR|RTX|CPU|硬碟盒|監控|HDD|GB10|FLASHSTOR|四核心", s, re.I))
    if cat == "ram":
        return bool(re.search(r"DDR[45][- ]?\d{4}", s, re.I)
                    and re.search(r"\d+\s*GB?", s, re.I)
                    and not re.search(r"SSD|RTX|Ryzen|Intel|\dTB|LPDDR|\d{3}W|\d{3}Hz|Radeon", s, re.I))
    if cat == "psu":
        return bool(re.search(r"\d{3,4}\s*W", s, re.I)
                    and re.search(r"80\s*(?:PLUS|\+)|銅牌|金牌|白金|鈦金|銀牌|全模|ATX\s*3|SFX|Bronze|Gold|Platinum", s, re.I)
                    and not re.search(r"內附|CPU高|顯卡長|RTX|DDR|Ryzen|\d+VA|UPS|充電|行動電源|透側|玻璃|\d+核", s, re.I))
    return False


def consolidate(rows):
    """Combine reviewed equivalents, retaining both listings and daily lows."""
    from reviewed import GROUPS

    for row in rows:
        if row.get("brand") == "其他":
            name = row["name"].lstrip("｛{ ")
            # Only use explicit brand prefixes, never the NAND or memory supplier.
            brand = re.match(
                r"Origin Code|致態|鎧俠|ENERMAX|保銳|酷碼|全漢|振華|UMAX|曜越|海韻|銀欣|"
                r"Apexgaming|KLEVV|COUGAR|darkFlash|Biwin|幾何未來|巨蟒|九州風神|台達|"
                r"NZXT|SAMA|迎廣|ROGUEWARE|EPONTEC", name, re.I)
            if brand:
                row["brand"] = brand[0]
    by_id = {row["id"]: row for row in rows}
    if len(by_id) != len(rows):
        raise ValueError("重複的商品 ID")
    ryzen = {}
    for row in rows:
        if row["cat"] == "cpu" and (model := ryzen_key(row["name"])):
            ryzen.setdefault(model, []).append(row["id"])
    for ids in [*GROUPS, *(v for v in ryzen.values() if len(v)>1)]:
        group = [by_id[key] for key in ids if key in by_id]
        if not group:
            continue
        if len({r["cat"] for r in group}) != 1:
            raise ValueError(f"跨分類商品 {ids}")
        if group[0]["cat"] == "cpu" and ryzen_key(group[0]["name"]):
            group.sort(key=lambda r: (not (r["a"] or r["b"]), not (r["b"] or r.get("bundle", {}).get("b")), r["id"]))
        main = group[0]
        main["aliases"] = [key for key in ids if key != main["id"]]
        if len(group) == 1:
            continue
        main["listings"] = [
            {k: r[k] for k in ("id", "name", "a", "b", "bundle") if k in r} for r in group
        ]
        for key in ("a", "b", "promo"):
            main[key] = min((r[key] for r in group if r[key]), default=None)
        if any(r.get("bundle") for r in group):
            main["bundle"] = {k: min((r["bundle"][k] for r in group if r.get("bundle", {}).get(k)), default=None)
                              for k in ("a", "b")}
        for store in ("a", "b"):
            days = {}
            for row in group:
                for day, price in row["trend"][store]:
                    days[day] = min(price, days.get(day, price))
            main["trend"][store] = sorted(days.items())
        for r in group[1:]:
            del by_id[r["id"]]
    return list(by_id.values())
