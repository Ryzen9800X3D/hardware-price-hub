"""原價屋 CoolPC 估價單爬蟲 — 解析 evaluate.php 的 OPTION 結構"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import httpx
import re
import time
from config import USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot

BASE = "https://www.coolpc.com.tw"

# 品類關鍵字分類（用于 MVP 快速分類）
CATEGORY_PATTERNS = {
    "gpu": [r"RTX\s*\d{4}", r"GTX\s*\d{4}", r"RX\s*\d{3,4}", r"Arc\s*A\d", r"顯示卡", r"顯卡"],
    "cpu": [r"Ryzen\s*\d", r"Core\s*i[3579]", r"CPU", r"處理器"],
    "mb": [r"主機板", r"B650", r"X670", r"Z790", r"B760", r"H610", r"X870", r"B850"],
    "ram": [r"DDR[45]", r"記憶體"],
    "ssd": [r"SSD", r"NVMe", r"M\.2", r"固態"],
    "psu": [r"電源", r"PSU", r"\d{3,4}W", r"80\s*PLUS"],
    "case": [r"機殼", r"CH\d+", r"CASE"],
    "cooler": [r"散熱", r"水冷", r"空冷", r"COOLER"],
}

def classify(title):
    """依品名關鍵字分類"""
    for cat, patterns in CATEGORY_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, title, re.IGNORECASE):
                return cat
    return None

def fetch_page(client, url):
    for attempt in range(RETRY_TIMES):
        try:
            r = client.get(url, timeout=30)
            r.raise_for_status()
            # 取原始 bytes（httpx 的 r.text 會猜錯編碼導致中文變 ?）
            return r.content
        except Exception:
            if attempt == RETRY_TIMES - 1:
                raise
            time.sleep(RETRY_BACKOFF * (2 ** attempt))

def parse_options(html):
    """解析所有 OPTION 元素，回傳 [{title, price, markers}]"""
    products = []
    # OPTION value=N ...>text</OPTION>（跳過 disabled 與 class=bf 的提示項）
    for m in re.finditer(r'<OPTION([^>]*)>([^<]+)</OPTION>', html):
        attrs, text = m.group(1), m.group(2)
        if 'disabled' in attrs or 'class=bf' in attrs:
            continue
        # 提取價格：$1190 或 $1,190
        price_m = re.search(r'\$\s*([\d,]+)', text)
        if not price_m:
            continue
        price = int(price_m.group(1).replace(',', ''))
        if price < 300:
            continue
        # 品名：去掉 $price 與標記後的文字
        title = re.sub(r',\s*\$[\d,]+.*$', '', text).strip()
        if not title or len(title) < 5:
            continue
        # 提取標記
        markers = []
        if '◆' in text: markers.append('hot')
        if '★' in text: markers.append('star')
        if '↓酷幣' in text: markers.append('coolcoin')
        if '限時' in text or '下殺' in text: markers.append('flash')
        # SKU：value + 品名前 30 字（避免跨分類 value 碰撞）
        val_m = re.search(r'value=(\d+)', attrs)
        title_key = title[:30].replace(' ', '').replace(',', '_')
        sku = f"coolpc-{val_m.group(1)}-{title_key}" if val_m else f"coolpc-t{hash(title) % 99999}"
        products.append({"title": title, "sku": sku, "price": price, "markers": markers})
    return products

def detect_price_type(title):
    """從品名偵測價格條件：限搭機/限組裝→system、任搭/合購→bundle、會員限定→member。"""
    if re.search(r"限搭機|限組裝|裝機價|組裝價|整機價", title):
        return "system"
    if re.search(r"任搭|合購|加購|買就送|買一送", title):
        return "bundle"
    if re.search(r"會員限定|會員價", title):
        return "member"
    return "single"

def collect(category=None):
    """抓取原價屋估價單，可選只存特定品類"""
    count = 0
    with httpx.Client(headers={"User-Agent": USER_AGENT}, verify=False, timeout=30) as client:
        raw = fetch_page(client, f"{BASE}/evaluate.php")
        # Big5 解碼（errors=replace 防个别字元失败）
        try:
            html = raw.decode('big5')
        except UnicodeDecodeError:
            html = raw.decode('big5', errors='replace')

    products = parse_options(html)
    print(f"[coolpc] parsed {len(products)} options")

    for p in products:
        cat = classify(p["title"])
        if category and cat != category:
            continue
        promo = ','.join(p["markers"]) if p["markers"] else None
        ptype = detect_price_type(p["title"])
        lid = upsert_listing("coolpc", p["title"], p["sku"], "", canonical_id=None, confidence=0.0, status="pending")
        if lid:
            insert_price_snapshot(lid, p["price"], ptype, True, promo)
            count += 1

    print(f"[coolpc] {category or 'all'}: {count} listings saved")
    return count

if __name__ == "__main__":
    import sys
    cat = sys.argv[1] if len(sys.argv) > 1 else None
    collect(cat)
