"""rigscope schema → 靜態 JSON 匯出（給 GitHub Pages / 本機 web 用）"""
import os, json, tempfile, re
from pathlib import Path
from datetime import datetime, timezone, timedelta

from sqlalchemy import text
from db import engine
from catalog import eligible, consolidate, cpu_name, ryzen_key

DEFAULT_OUT = Path(__file__).resolve().parents[2] / "apps/web/public/data/products.json"
TW = timezone(timedelta(hours=8))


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
        since = datetime.now(TW).date() - timedelta(days=29)
        for r in conn.execute(text("""
            SELECT product_id, merchant_code, day_tw, daily_low_ntd
            FROM rigscope.v_daily_prices
            WHERE day_tw >= :since AND merchant_code IN ('coolpc', 'sinya')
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

        # Only a standalone CPU advertised with 任搭 qualifies here, never a combo SKU.
        bundles = {}
        for r in conn.execute(text("""
            SELECT obs.product_id, obs.raw_title, lr.merchant_code, o.price_ntd
            FROM rigscope.offers o
            JOIN rigscope.observations obs USING (run_id, listing_id)
            JOIN rigscope.v_latest_runs lr ON lr.run_id = o.run_id
            WHERE lr.category_code='cpu' AND lr.merchant_code IN ('coolpc','sinya')
              AND lr.captured_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
              AND obs.match_state IN ('manual','exact') AND NOT obs.has_conflict
              AND obs.condition_code='new' AND o.tax_included
              AND o.price_type='bundle' AND o.stock_state='in_stock'
              AND (o.expires_at IS NULL OR o.expires_at>CURRENT_TIMESTAMP)
              AND obs.raw_title LIKE '%任搭%'
        """)):
            name = cpu_name(re.sub(r"^【任搭】|~任搭價~", "", r.raw_title))
            if not ryzen_key(name) or not eligible("cpu", name):
                continue
            item = bundles.setdefault(r.product_id, {"a": None, "b": None, "name": name})
            key = "a" if r.merchant_code == "coolpc" else "b"
            item[key] = min(item[key] or r.price_ntd, r.price_ntd)

    data = []
    for r in prods:
        bundle = bundles.get(r.product_id)
        name = bundle["name"] if bundle else cpu_name(r.name) if r.category_code == "cpu" else r.name
        if not eligible(r.category_code, name):
            continue
        data.append({
            "id": r.product_id,
            "cat": r.category_code,
            "sub": r.subtype,
            "brand": r.brand,
            "name": name,
            **({"bundle": {k: bundle[k] for k in ("a","b")}} if bundle else {}),
            "spec": r.spec,
            "a": r.coolpc_ntd,
            "b": r.sinya_ntd,
            "promo": promo.get(r.product_id),
            "trend": trend.get(r.product_id, {"a": [], "b": []}),
        })

    data = consolidate([r for r in data if r["a"] or r["b"] or r.get("bundle")])
    if not data:
        raise RuntimeError("商品清單為空，保留上次匯出")
    payload = {
        "updatedAt": datetime.now(TW).isoformat(timespec="minutes"),
        "count": len(data),
        "products": data,
    }

    out = Path(os.getenv("EXPORT_OUT") or DEFAULT_OUT)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=out.parent, delete=False, mode="w", encoding="utf-8") as f:
        tmp = Path(f.name)
        try:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
            f.close()
            tmp.chmod(0o644)
            tmp.replace(out)
        finally:
            tmp.unlink(missing_ok=True)
    print(f"[export] {len(data)} products → {out}")


if __name__ == "__main__":
    export()
