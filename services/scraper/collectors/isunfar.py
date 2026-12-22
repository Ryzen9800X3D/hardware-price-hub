"""順發 3C Isunfar 爬蟲"""
import httpx
import re
import time
from bs4 import BeautifulSoup
from config import REQUEST_DELAY_MIN, REQUEST_DELAY_MAX, USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot

BASE = "https://www.isunfar.com.tw"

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

def parse_isunfar_html(html):
    """解析順發商品列表"""
    soup = BeautifulSoup(html, "lxml")
    products = []
    # 順發商品列表結構
    for item in soup.select(".product-list li, .prod-box, [class*=product]"):
        title_el = item.select_one("h2 a, h3 a, .name a, a[title]")
        price_el = item.select_one(".price, .prod-price, [class*=price]")
        if not title_el or not price_el:
            continue
        title = title_el.get_text(strip=True)
        price_text = price_el.get_text(strip=True)
        nums = re.findall(r"[\d,]+", price_text)
        if not nums:
            continue
        price = int(nums[0].replace(",", ""))
        if price < 500:
            continue
        href = title_el.get("href", "")
        products.append({
            "title": title,
            "sku": re.sub(r"[^A-Za-z0-9-]", "", title)[:50],
            "url": BASE + href if href.startswith("/") else href,
            "price": price,
        })
    return products

def collect(category="gpu"):
    products = []
    url_map = {
        "gpu": "/product/productList.aspx?proBrCd=&proTypeCd=0201000000",
        "cpu": "/product/productList.aspx?proBrCd=&proTypeCd=0201010000",
        "mb": "/product/productList.aspx?proBrCd=&proTypeCd=0202000000",
        "ram": "/product/productList.aspx?proBrCd=&proTypeCd=0203000000",
        "ssd": "/product/productList.aspx?proBrCd=&proTypeCd=0204000000",
    }
    path = url_map.get(category, url_map["gpu"])
    with httpx.Client(headers={"User-Agent": USER_AGENT}, verify=False) as client:
        html = fetch_page(client, BASE + path)
        products = parse_isunfar_html(html)

    for p in products:
        lid = upsert_listing("isunfar", p["title"], p["sku"], p["url"])
        if lid:
            insert_price_snapshot(lid, p["price"], "single", True)

    return len(products)

if __name__ == "__main__":
    import sys
    cat = sys.argv[1] if len(sys.argv) > 1 else "gpu"
    n = collect(cat)
    print(f"[isunfar] {cat}: {n} products collected")
