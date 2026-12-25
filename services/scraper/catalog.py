"""Only standalone parts with enough information for the buying guide."""
import re
import unicodedata

EXCLUDE = re.compile(
    r"限組裝|裝機價|合購|會員價|加購|任搭|限搭|組裝價|組合價|搭購|專案|促銷|現省|準系統|整機|電腦|主機板|機殼|"
    r"筆電|筆記型|掌機|電競主機|酷!PC|欣亞PC|破界|曜界|麥拉倫|CUBI|NUC |Win1[01]|"
    r"EliteBook|ProArt|PRO DP|NAS\b|QNAP|Synology|\d+Bay|外接盒|擴充卡|"
    r"轉接|支撐架|延長線|散熱器|導管|TDP:|水冷頭|\d+吋|(?<!80)\+(?!\s*(?:牌|認證))", re.I
)


def eligible(cat, name):
    s = unicodedata.normalize("NFKC", name)
    # 去除 ~加送/送…~ 贈品片段（例：贈「行動電源」誤觸「行動」排除）
    s = re.sub(r"~[^~]*~", "", s)
    # 2.5吋 是 SATA SSD 常見尺寸，非筆電/螢幕吋數，避免被 \d+吋 誤排除
    s = s.replace("2.5吋", "2.5寸")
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
