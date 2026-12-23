"""欣亞數位 Sinya 爬蟲 — 使用 gateway.sinya.com.tw API"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import httpx
import re
import time
from config import USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot

API_BASE = "https://gateway.sinya.com.tw"

# 品類搜尋關鍵字（gateway API 用 keyword 搜尋）
CATEGORY_KEYWORDS = {
    "gpu": ["RTX", "GTX", "RX 7", "RX 9", "RX7", "RX9", "Radeon", "顯示卡", "顯卡", "Arc A"],
    "cpu": ["Ryzen", "Core i5", "Core i7", "Core i9", "Core Ultra"],
    "mb": ["主機板", "B850", "X870", "Z890", "B860"],
    "ram": ["DDR5", "DDR4"],
    "ssd": ["SSD", "NVMe"],
    "psu": ["電源供應器", "80 PLUS"],
    "case": ["機殼"],
    "cooler": ["水冷", "空冷", "散熱器"],
}

def detect_price_type(title):
    """從品名偵測價格條件。"""
    if re.search(r"限搭機|限組裝|裝機價|組裝價|整機價", title):
        return "system"
    if re.search(r"任搭|合購|加購|買就送|買一送", title):
        return "bundle"
    if re.search(r"會員限定|會員價", title):
        return "member"
    return "single"

def strip_html(text):
    """去掉 HTML 標籤"""
    return re.sub(r'<[^>]+>', '', text or '').strip()

def fetch_api(client, keyword):
    """呼叫 gateway search API"""
    for attempt in range(RETRY_TIMES):
        try:
            r = client.get(f"{API_BASE}/api/diy/search", params={"keyword": keyword}, timeout=30)
            r.raise_for_status()
            data = r.json()
            if data.get("status") == "success":
                return data.get("data", [])
            return []
        except Exception:
            if attempt == RETRY_TIMES - 1:
                return []
            time.sleep(RETRY_BACKOFF * (2 ** attempt))
    return []

def collect(category=None):
    """用 keyword 搜尋採集，可選只採特定品類"""
    count = 0
    seen_skus = set()

    with httpx.Client(headers={"User-Agent": USER_AGENT}, verify=False) as client:
        # category=None 時用所有品類關鍵字的聯集
        if category:
            keywords = CATEGORY_KEYWORDS.get(category, ["RTX", "Ryzen", "DDR5", "SSD"])
        else:
            keywords = list({kw for kws in CATEGORY_KEYWORDS.values() for kw in kws})

        for kw in keywords:
            items = fetch_api(client, kw)
            print(f"[sinya] keyword '{kw}': {len(items)} items")

            for it in items:
                prod_id = it.get("prod_id")
                name = strip_html(it.get("prod_name", ""))
                price = it.get("current_price") or it.get("price") or 0
                stocks = it.get("stocks", 0)

                if not prod_id or not name or price < 300:
                    continue
                sku = f"sinya-{prod_id}"
                if sku in seen_skus:
                    continue
                seen_skus.add(sku)

                url = f"https://www.sinya.com.tw/prod/{prod_id}"
                promo = it.get("discount_text") or None
                in_stock = stocks > 0 if isinstance(stocks, (int, float)) else True
                ptype = detect_price_type(name)

                lid = upsert_listing("sinya", name, sku, url, canonical_id=None, confidence=0.0, status="pending")
                if lid:
                    insert_price_snapshot(lid, int(price), ptype, in_stock, promo)
                    count += 1

            time.sleep(1.5)  # 禮貌間隔

    print(f"[sinya] {category or 'all'}: {count} listings saved")
    return count

if __name__ == "__main__":
    import sys
    cat = sys.argv[1] if len(sys.argv) > 1 else None
    collect(cat)
