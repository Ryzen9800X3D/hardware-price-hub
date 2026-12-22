"""原價屋 CoolPC 估價單爬蟲"""
import httpx
import re
from bs4 import BeautifulSoup
from config import REQUEST_DELAY_MIN, REQUEST_DELAY_MAX, USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot
import random
import time

BASE = "https://www.coolpc.com.tw"

def fetch_page(client, url):
    for attempt in range(RETRY_TIMES):
        try:
            r = client.get(url, timeout=30)
            r.raise_for_status()
            return r.text
        except Exception as e:
            if attempt == RETRY_TIMES - 1:
                raise
            time.sleep(RETRY_BACKOFF * (2 ** attempt))

def parse_coolpc_html(html):
    """解析原價屋估價單 HTML（Big5 編碼）"""
    soup = BeautifulSoup(html, "lxml")
    products = []
    # 原價屋估價單表格結構：每列一個產品
    for tr in soup.select("table tr"):
        tds = tr.select("td")
        if len(tds) < 4:
            continue
        # 尝试提取品名、价格
        title_el = tds[0].find("a") or tds[0]
        title = title_el.get_text(strip=True)
        if not title or len(title) < 5:
            continue
        # 价格通常在后续 td
        prices = []
        for td in tds[1:]:
            nums = re.findall(r"[\d,]+", td.get_text())
            for n in nums:
                val = int(n.replace(",", ""))
                if 500 < val < 500000:
                    prices.append(val)
        if prices:
            products.append({
                "title": title,
                "sku": re.sub(r"[^A-Za-z0-9-]", "", title.split("(")[0])[:50],
                "url": BASE + (title_el.get("href", "") or ""),
                "price": min(prices),
            })
    return products

def collect(category="gpu"):
    """抓取原價屋指定品類"""
    products = []
    with httpx.Client(headers={"User-Agent": USER_AGENT}, verify=False) as client:
        url = f"{BASE}/evaluate.php"
        html = fetch_page(client, url)
        # Big5 解碼
        import chardet
        detected = chardet.detect(html.encode("latin-1", errors="replace"))
        if detected and detected.get("encoding"):
            try:
                html = html.encode("latin-1", errors="replace").decode(detected["encoding"], errors="replace")
            except:
                pass
        products = parse_coolpc_html(html)

    # 寫入 DB
    for p in products:
        lid = upsert_listing("coolpc", p["title"], p["sku"], p["url"])
        if lid:
            insert_price_snapshot(lid, p["price"], "single", True)

    return len(products)

if __name__ == "__main__":
    import sys
    cat = sys.argv[1] if len(sys.argv) > 1 else "gpu"
    n = collect(cat)
    print(f"[coolpc] {cat}: {n} products collected")
