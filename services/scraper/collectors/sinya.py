"""欣亞數位 Sinya 爬蟲"""
import httpx
import re
import json
import time
from bs4 import BeautifulSoup
from config import REQUEST_DELAY_MIN, REQUEST_DELAY_MAX, USER_AGENT, RETRY_TIMES, RETRY_BACKOFF
from db import upsert_listing, insert_price_snapshot

BASE = "https://www.sinya.com.tw"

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

def parse_sinya_html(html):
    """解析欣亞商品列表頁"""
    soup = BeautifulSoup(html, "lxml")
    products = []
    # 欣亞商品卡片結構
    for card in soup.select(".product-card, .prod-item, [class*=product]"):
        title_el = card.select_one("h2, h3, .title, a[title]")
        price_el = card.select_one(".price, .prod-price, [class*=price]")
        link_el = card.select_one("a[href]")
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
        href = link_el.get("href", "") if link_el else ""
        products.append({
            "title": title,
            "sku": re.sub(r"[^A-Za-z0-9-]", "", title)[:50],
            "url": BASE + href if href.startswith("/") else href,
            "price": price,
        })
    return products

def collect(category="gpu"):
    products = []
    with httpx.Client(headers={"User-Agent": USER_AGENT}, verify=False) as client:
        # 欣亞品類列表頁
        url_map = {"gpu": "/prod/list/2", "cpu": "/prod/list/1", "mb": "/prod/list/3", "ram": "/prod/list/4", "ssd": "/prod/list/5"}
        path = url_map.get(category, "/prod/list/2")
        html = fetch_page(client, BASE + path)
        products = parse_sinya_html(html)

    for p in products:
        lid = upsert_listing("sinya", p["title"], p["sku"], p["url"])
        if lid:
            insert_price_snapshot(lid, p["price"], "single", True)

    return len(products)

if __name__ == "__main__":
    import sys
    cat = sys.argv[1] if len(sys.argv) > 1 else "gpu"
    n = collect(cat)
    print(f"[sinya] {cat}: {n} products collected")
