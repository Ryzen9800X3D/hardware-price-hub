"""CP 值與情境推薦引擎"""
from sqlalchemy import text
from db import engine

# 情境權重設定
SCENARIO_WEIGHTS = {
    "cp_value":   {"perf": 0.25, "value": 0.45, "eff": 0.10, "review": 0.10, "trend": 0.10},
    "gaming_4k":  {"perf": 0.45, "value": 0.15, "eff": 0.10, "review": 0.20, "trend": 0.10},
    "ai_local":   {"perf": 0.40, "value": 0.25, "eff": 0.10, "review": 0.15, "trend": 0.10},
    "silent_sff": {"perf": 0.20, "value": 0.25, "eff": 0.30, "review": 0.20, "trend": 0.05},
}

def compute_value_score(perf_score, min_price_ntd):
    """ValueScore = S_perf / P_min * 1000（每 NT$1,000 的效能分數）"""
    if min_price_ntd <= 0:
        return 0
    return perf_score / min_price_ntd * 1000

def recommend(category_slug, scenario="cp_value", limit=10):
    """
    情境推薦：回傳 Top N 推薦清單
    """
    weights = SCENARIO_WEIGHTS.get(scenario, SCENARIO_WEIGHTS["cp_value"])

    with engine.connect() as conn:
        # 取得该品類所有產品 + 最低價 + 效能分數
        rows = conn.execute(text("""
            SELECT cp.id, cp.canonical_name, cp.brand, cp.mpn,
                   MIN(ps.price_ntd) FILTER (WHERE ps.in_stock = TRUE AND ps.price_type = 'single') as min_price,
                   AVG(bs.normalized_score) as avg_perf
            FROM canonical_products cp
            JOIN categories c ON cp.category_id = c.id
            LEFT JOIN product_listings pl ON pl.canonical_product_id = cp.id AND pl.is_active = TRUE
            LEFT JOIN price_snapshots ps ON ps.listing_id = pl.id
            LEFT JOIN benchmark_scores bs ON bs.canonical_product_id = cp.id
            WHERE c.slug = :slug
            GROUP BY cp.id, cp.canonical_name, cp.brand, cp.mpn
            HAVING MIN(ps.price_ntd) FILTER (WHERE ps.in_stock = TRUE) IS NOT NULL
            ORDER BY min_price ASC
            LIMIT :limit
        """), {"slug": category_slug, "limit": limit})

        results = []
        for row in rows:
            perf = row.avg_perf or 50  # 無跑分時給基準分
            value = compute_value_score(perf, row.min_price) if row.min_price else 0
            # 簡化：以 value 為主排序
            results.append({
                "id": row.id,
                "name": row.canonical_name,
                "brand": row.brand,
                "min_price": row.min_price,
                "perf_score": round(perf, 1),
                "value_score": round(value, 2),
            })

        # 依 value_score 排序
        results.sort(key=lambda x: x["value_score"], reverse=True)
        return results[:limit]

def get_price_history(listing_id, days=90):
    """取得歷史價格曲線"""
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT DATE(scraped_at) as date, AVG(price_ntd) as avg_price, MIN(price_ntd) as min_price
            FROM price_snapshots
            WHERE listing_id = :lid AND scraped_at >= NOW() - INTERVAL ':days days'
            GROUP BY DATE(scraped_at)
            ORDER BY date
        """), {"lid": listing_id, "days": days})
        return [{"date": str(r.date), "avg": r.avg_price, "min": r.min_price} for r in rows]
