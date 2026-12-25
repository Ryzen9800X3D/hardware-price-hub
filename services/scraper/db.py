from sqlalchemy import create_engine, text
from config import DATABASE_URL

engine = create_engine(DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1), pool_size=5, max_overflow=10)

def get_conn():
    return engine.connect()

def upsert_listing(merchant_code, raw_title, merchant_sku_id, product_url, canonical_id=None, confidence=0.0, status="pending"):
    """Upsert a product listing. Returns listing id."""
    with engine.connect() as conn:
        # Get merchant id
        r = conn.execute(text("SELECT id FROM merchants WHERE code = :code"), {"code": merchant_code})
        merchant_id = r.scalar()
        if not merchant_id:
            return None

        # Check existing
        r = conn.execute(text(
            "SELECT id FROM product_listings WHERE merchant_id = :mid AND merchant_sku_id = :sku"
        ), {"mid": merchant_id, "sku": merchant_sku_id})
        existing = r.scalar()

        if existing:
            conn.execute(text(
                "UPDATE product_listings SET raw_title = :title, product_url = :url, "
                "canonical_product_id = COALESCE(:cid, canonical_product_id), "
                "match_confidence = :conf, match_status = :st, is_active = TRUE "
                "WHERE id = :id"
            ), {"title": raw_title, "url": product_url, "cid": canonical_id, "conf": confidence, "st": status, "id": existing})
            conn.commit()
            return existing
        else:
            r = conn.execute(text(
                "INSERT INTO product_listings (merchant_id, canonical_product_id, raw_title, merchant_sku_id, product_url, match_confidence, match_status) "
                "VALUES (:mid, :cid, :title, :sku, :url, :conf, :st) RETURNING id"
            ), {"mid": merchant_id, "cid": canonical_id, "title": raw_title, "sku": merchant_sku_id, "url": product_url, "conf": confidence, "st": status})
            conn.commit()
            return r.scalar()

def insert_price_snapshot(listing_id, price_ntd, price_type="single", in_stock=True, promo_note=None):
    with engine.connect() as conn:
        conn.execute(text(
            "INSERT INTO price_snapshots (listing_id, price_ntd, price_type, in_stock, promo_note) "
            "VALUES (:lid, :price, :ptype, :stock, :note)"
        ), {"lid": listing_id, "price": price_ntd, "ptype": price_type, "stock": in_stock, "note": promo_note})
        conn.commit()
