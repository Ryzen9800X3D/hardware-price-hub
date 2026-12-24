"""rigscope schema → 靜態 JSON 匯出（給 GitHub Pages / 本機 web 用）"""
import sys, os, json
from datetime import date, datetime, timezone, timedelta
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
        prods = conn.execute(text("""
            SELECT p.product_id, p.category_code, p.subtype, b.display_name AS brand,
                   p.model_name AS name, p.spec_label AS spec,
                   pb.coolpc_ntd, pb.sinya_ntd
            FROM rigscope.v_price_board pb
            JOIN rigscope.products p ON p.product_id = pb.product_id
            JOIN rigscope.brands b ON b.brand_id = p.brand_id
            ORDER BY p.category_code, pb.best_ntd NULLS LAST, p.product_id
        """)).fetchall()

        # 30 天每日最低價走勢（v_daily_prices，兩通路各一條）
        trend = {}
        since = date.today() - timedelta(days=30)
        for r in conn.execute(text("""
            SELECT product_id, merchant_code, day_tw, daily_low_ntd
            FROM rigscope.v_daily_prices
            WHERE day_tw >= :since
            ORDER BY product_id, merchant_code, day_tw
        """), {"since": since}):
            slot = "a" if r.merchant_code == "coolpc" else "b"
            trend.setdefault(r.product_id, {"a": [], "b": []})
            trend[r.product_id][slot].append([str(r.day_tw), r.daily_low_ntd])

        # 任搭參考價（bundle，不計入最低價）
        promo = {}
        for r in conn.execute(text("""
            SELECT obs.product_id, min(o.price_ntd) AS p
            FROM rigscope.offers o
            JOIN rigscope.observations obs ON obs.run_id = o.run_id AND obs.listing_id = o.listing_id
            JOIN rigscope.v_latest_runs lr ON lr.run_id = o.run_id
            WHERE o.price_type = 'bundle' AND o.stock_state = 'in_stock'
            GROUP BY obs.product_id
        """)):
            promo[r.product_id] = r.p

    data = []
    for r in prods:
        data.append({
            "id": r.product_id,
            "cat": r.category_code,
            "sub": r.subtype,
            "brand": r.brand,
            "name": r.name,
            "spec": r.spec,
            "a": r.coolpc_ntd,
            "b": r.sinya_ntd,
            "promo": promo.get(r.product_id),
            "trend": trend.get(r.product_id, {"a": [], "b": []}),
        })

    tw = timezone(timedelta(hours=8))
    payload = {
        "updatedAt": datetime.now(tw).isoformat(timespec="minutes"),
        "count": len(data),
        "products": data,
    }

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)
    print(f"[export] {len(data)} products → {OUT} (updatedAt={payload['updatedAt']})")

if __name__ == "__main__":
    export()
