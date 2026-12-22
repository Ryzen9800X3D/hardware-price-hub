"""DB → 靜態 JSON 匯出（給 GitHub Pages 用）"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sqlalchemy import text
from db import engine

# 容器內 /app = services/scraper，需掛載對應；主機用相對路徑
_here = os.path.dirname(os.path.abspath(__file__))
if os.environ.get("EXPORT_OUT"):
    OUT = os.environ["EXPORT_OUT"]
elif _here == "/app":
    OUT = "/web_public/data/products.json"
else:
    OUT = os.path.join(_here, "..", "..", "apps", "web", "public", "data", "products.json")

def export():
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT pl.raw_title, m.code as merchant, m.name as merchant_name,
                   MIN(ps.price_ntd) as min_price,
                   BOOL_OR(ps.in_stock) as in_stock,
                   MAX(ps.scraped_at) as updated_at
            FROM product_listings pl
            JOIN merchants m ON m.id = pl.merchant_id
            JOIN price_snapshots ps ON ps.listing_id = pl.id
            WHERE pl.is_active = TRUE
            GROUP BY pl.raw_title, m.code, m.name
            ORDER BY min_price ASC
        """))
        data = []
        for r in rows:
            data.append({
                "title": r.raw_title,
                "merchant": r.merchant,
                "merchant_name": r.merchant_name,
                "price": r.min_price,
                "in_stock": r.in_stock,
                "updated": str(r.updated_at)[:10],
            })

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"[export] {len(data)} products → {OUT}")

if __name__ == "__main__":
    export()
