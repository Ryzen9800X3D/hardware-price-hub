"""SKU Entity Resolution：三層配對（料號精準 → 模糊比對 → LLM 覆核）"""
import re
from rapidfuzz import fuzz

# 品牌別名統一字典
BRAND_ALIASES = {
    "華碩": "ASUS", "asus": "ASUS", "技嘉": "GIGABYTE", "gigabyte": "GIGABYTE",
    "微星": "MSI", "msi": "MSI", "_evga": "EVGA", "evga": "EVGA",
    " Zotac": "ZOTAC", "zotac": "ZOTAC", "麗台": "Leadex", "PNY": "PNY",
    "影馳": "GALAX", "galax": "GALAX", "耕升": "Gainward", "gainward": "Gainward",
    "索泰": "ZOTAC", "AMD": "AMD", "intel": "Intel", "英特爾": "Intel",
    "超微": "AMD", "美光": "Micron", "crucial": "Crucial", "金士頓": "Kingston",
    "kingston": "Kingston", "威剛": "ADATA", "adata": "ADATA", "宇瞻": "Apacer",
    "apacer": "Apacer", "創見": "Transcend", "transcend": "Transcend",
    "海盜船": "Corsair", "corsair": "Corsair", "海韻": "Seasonic", "seasonic": "Seasonic",
    "振華": "SuperFlower", "superflower": "SuperFlower", "be quiet": "be quiet",
    "酷碼": "CoolerMaster", "coolermaster": "CoolerMaster", "銀昕": "SilverStone",
    "silverstone": "SilverStone", "聯力": "LianLi", "lianli": "LianLi",
    "喬思伯": "JONSBO", "jonsbo": "JONSBO", "迎廣": "InWin", "inwin": "InWin",
    " Fractal": "Fractal", "fractal": "Fractal", "恩傑": "NZXT", "nzxt": "NZXT",
}

# 品類關鍵字
CATEGORY_KEYWORDS = {
    "gpu": ["顯卡", "顯示卡", "GPU", "RTX", "GTX", "RX", "Arc"],
    "cpu": ["CPU", "處理器", "Ryzen", "Core", "i5", "i7", "i9", "R5", "R7", "R9"],
    "mb": ["主機板", "主機板", "MB", "B650", "X670", "Z790", "B760", "H610"],
    "ram": ["記憶體", "RAM", "DDR4", "DDR5"],
    "ssd": ["固態", "SSD", "NVMe", "M.2"],
    "psu": ["電源", "PSU", "W", "80 PLUS"],
    "case": ["機殼", "CASE", "CH"],
    "cooler": ["散熱", "COOLER", "空冷", "水冷"],
}

def normalize_brand(title):
    """統一品牌名稱"""
    result = title
    for alias, canonical in BRAND_ALIASES.items():
        if alias in title:
            result = result.replace(alias, canonical)
    return result

def extract_mpn(title):
    """從品名提取料號（MPN）"""
    # 常見料號格式：括號內英數字、型號開頭
    patterns = [
        r"\(([A-Z0-9-]+)\)",           # 括號內
        r"([A-Z]{2,}-[A-Z0-9-]+)",        # XX-YYY 格式
        r"(RTX\s*\d{4}\s*Ti?)",        # GPU 晶片
        r"(R[579]\s*\d{4}[X3D]?)",      # AMD CPU
        r"(i[579]-\d{4,5}[A-Z]*)",       # Intel CPU
    ]
    for pat in patterns:
        m = re.search(pat, title, re.IGNORECASE)
        if m:
            return m.group(1).strip()
    return None

def match_score(title1, title2):
    """計算兩個品名的相似度分數"""
    # 品牌正規化後比對
    t1 = normalize_brand(title1.upper())
    t2 = normalize_brand(title2.upper())
    # Token 相似度
    return fuzz.token_sort_ratio(t1, t2) / 100.0

def resolve_sku(title, existing_products, threshold=0.75):
    """
    Entity Resolution：回配對到的 canonical product id 或 None
    existing_products: list of {"id": int, "canonical_name": str, "mpn": str}
    """
    mpn = extract_mpn(title)
    if mpn:
        # 第一層：料號精準比對
        for p in existing_products:
            if p.get("mpn") and mpn.upper() in p["mpn"].upper():
                return p["id"], 1.0

    # 第二層：模糊比對
    best_id, best_score = None, 0
    for p in existing_products:
        score = match_score(title, p["canonical_name"])
        if score > best_score:
            best_score = score
            best_id = p["id"]

    if best_score >= threshold:
        return best_id, best_score
    return None, best_score
