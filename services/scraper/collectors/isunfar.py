"""順發 3C Isunfar 爬蟲 — 使用 prodlist_pt.ashx API（bc_no + ept）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import httpx
import re
import time
from bs4 import BeautifulSoup
from config import USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot

BASE = "https://www.isunfar.com.tw"

# 品類 → (bc_no, ept) 對照（來自首頁導航 #/bcNo=X&ept=Y）
CATEGORY_MAP = {
    "gpu": ("16", "58"),      # 遊戲顯卡
    "cpu": ("14", "56"),      # 全系列CPU
    "mb": ("15", "57"),       # 主機板
    "ram": ("17", "60"),      # 全系列記憶體
    "cooler": ("20", "65"),   # CPU散熱/水冷散熱
}

def fetch_api(client, bc_no, ept):
    """呼叫 prodlist_pt.ashx（慢，給長 timeout）"""
    for attempt in range(RETRY_TIMES):
        try:
            r = client.get(
                f"{BASE}/ashx/prodlist_pt.ashx",
                params={"bc_no": bc_no, "ept": ept},
                headers={
                    "User-Agent": USER_AGENT,
                    "Referer": f"{BASE}/product/prodlist.aspx?mpt={ept}",
                    "Accept": "*/*",
                },
                timeout=300,
            )
            r.raise_for_status()
            text = r.text
            if text and text != "取不到資料":
                return text
            return ""
        except Exception:
            if attempt == RETRY_TIMES - 1:
                return ""
            time.sleep(RETRY_BACKOFF * (2 ** attempt))
    return ""

def parse_fragment(html):
    """解析 API 回傳的 HTML 片段，提取產品名與價格"""
    products = []
    if not html:
        return products
    soup = BeautifulSoup(html, "lxml")
    # 產品連結格式：/product/?prodseq=XXX#/bcNo=..&ept=..
    for a in soup.select("a[href*='prodseq']"):
        title = a.get_text(strip=True)
        href = a.get("href", "")
        if not title or len(title) < 5:
            continue
        # 找相鄰價格（同容器內的 .price 或含 $ 的文字）
        parent = a.find_parent(["li", "div", "td"])
        price = None
        if parent:
            price_el = parent.select_one(".price, [class*=price], .pt_price")
            if price_el:
                nums = re.findall(r"[\d,]+", price_el.get_text())
                if nums:
                    price = int(nums[0].replace(",", ""))
            if price is None:
                # 找父容器內所有 $ 數字
                text = parent.get_text()
                m = re.search(r"\$\s*([\d,]+)", text)
                if m:
                    price = int(m.group(1).replace(",", ""))
        if price and price >= 300:
            sku_m = re.search(r"prodseq=([A-Z0-9]+)", href)
            sku = f"isunfar-{sku_m.group(1)}" if sku_m else re.sub(r"[^A-Za-z0-9-]", "", title)[:40]
            products.append({"title": title, "sku": sku, "price": price, "url": BASE + href})
    return products

def collect(category="gpu"):
    bc_no, ept = CATEGORY_MAP.get(category, CATEGORY_MAP["gpu"])
    count = 0
    with httpx.Client(verify=False) as client:
        html = fetch_api(client, bc_no, ept)
        products = parse_fragment(html)
        print(f"[isunfar] {category} (bc_no={bc_no}, ept={ept}): {len(products)} products parsed")

        for p in products:
            lid = upsert_listing("isunfar", p["title"], p["sku"], p["url"],
                                 canonical_id=None, confidence=0.0, status="pending")
            if lid:
                insert_price_snapshot(lid, p["price"], "single", True)
                count += 1

    print(f"[isunfar] {category}: {count} listings saved")
    return count

if __name__ == "__main__":
    cat = sys.argv[1] if len(sys.argv) > 1 else "gpu"
    collect(cat)
