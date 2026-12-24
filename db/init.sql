-- hardware-price-hub DB Schema
-- PostgreSQL 16

CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(50) UNIQUE NOT NULL,  -- cpu, gpu, mb, ram, ssd, psu, case, cooler, desktop
    name VARCHAR(100) NOT NULL,
    parent_id INT REFERENCES categories(id)  -- 子分類指向大分類
);

CREATE TABLE IF NOT EXISTS merchants (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,  -- coolpc, sinya, isunfar
    name VARCHAR(100) NOT NULL,
    base_url VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS canonical_products (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES categories(id),
    brand VARCHAR(100),
    chipset_or_series VARCHAR(200),
    mpn VARCHAR(200) UNIQUE,  -- 標準料號
    canonical_name VARCHAR(300) NOT NULL,
    specs_json JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS product_listings (
    id SERIAL PRIMARY KEY,
    merchant_id INT REFERENCES merchants(id),
    canonical_product_id INT REFERENCES canonical_products(id),  -- Nullable
    category_id INT REFERENCES categories(id),  -- SQL 分類（db/classify.sql）
    raw_title VARCHAR(500) NOT NULL,
    merchant_sku_id VARCHAR(200),
    product_url VARCHAR(500),
    match_confidence FLOAT DEFAULT 0,
    match_status VARCHAR(20) DEFAULT 'pending',  -- auto, manual, pending, rejected
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE(merchant_id, merchant_sku_id)
);

CREATE TABLE IF NOT EXISTS price_snapshots (
    id BIGSERIAL PRIMARY KEY,
    listing_id INT REFERENCES product_listings(id),
    price_ntd INT NOT NULL,
    price_type VARCHAR(20) DEFAULT 'single',  -- single, bundle, member, promo
    in_stock BOOLEAN DEFAULT TRUE,
    promo_note VARCHAR(300),
    scraped_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS benchmark_sources (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    url VARCHAR(500),
    reliability_weight FLOAT DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS benchmark_scores (
    id SERIAL PRIMARY KEY,
    canonical_product_id INT REFERENCES canonical_products(id),
    source_id INT REFERENCES benchmark_sources(id),
    metric_key VARCHAR(100) NOT NULL,  -- raster_1080p, raster_2k, mt_score, tdp_load...
    raw_value FLOAT,
    normalized_score FLOAT,  -- 0~100 或基準=100
    source_url VARCHAR(500),
    measured_at DATE
);

CREATE TABLE IF NOT EXISTS review_summaries (
    id SERIAL PRIMARY KEY,
    canonical_product_id INT REFERENCES canonical_products(id),
    source_name VARCHAR(100),
    sentiment_label VARCHAR(20),  -- recommended, neutral, avoid
    pros_cons_tags JSONB DEFAULT '[]',
    source_url VARCHAR(500),
    short_note_zh TEXT
);

CREATE TABLE IF NOT EXISTS recommendation_cache (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES categories(id),
    scenario VARCHAR(50) NOT NULL,  -- cp_value, gaming_2k, ai, silent...
    canonical_product_id INT REFERENCES canonical_products(id),
    best_price_ntd INT,
    best_merchant_id INT REFERENCES merchants(id),
    recommend_score FLOAT,
    reason_payload JSONB,
    computed_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_listings_canonical ON product_listings(canonical_product_id);
CREATE INDEX IF NOT EXISTS idx_listings_merchant ON product_listings(merchant_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_listing ON price_snapshots(listing_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_time ON price_snapshots(scraped_at);
CREATE INDEX IF NOT EXISTS idx_benchmarks_product ON benchmark_scores(canonical_product_id);
CREATE INDEX IF NOT EXISTS idx_rec_cache_scenario ON recommendation_cache(category_id, scenario);

-- Seed data
INSERT INTO categories (slug, name) VALUES
    ('cpu', '處理器'),
    ('gpu', '顯示卡'),
    ('mb', '主機板'),
    ('ram', '記憶體'),
    ('ssd', '固態硬碟'),
    ('psu', '電源供應器'),
    ('case', '機殼'),
    ('cooler', '散熱器'),
    ('desktop', '套裝機')
ON CONFLICT (slug) DO NOTHING;

-- 子分類（parent_id 指向大分類）
INSERT INTO categories (slug, name, parent_id) VALUES
  ('gpu/nvidia', 'NVIDIA', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/amd', 'AMD', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/intel', 'Intel Arc', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/pro', '專業繪圖卡', (SELECT id FROM categories WHERE slug='gpu')),
  ('cpu/amd-ryzen', 'AMD Ryzen', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/intel-core', 'Intel Core', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/intel-ultra', 'Intel Core Ultra', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/xeon', 'Xeon', (SELECT id FROM categories WHERE slug='cpu')),
  ('mb/am5', 'AMD AM5', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/am4', 'AMD AM4', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/lga1851', 'Intel LGA1851', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/lga1700', 'Intel LGA1700', (SELECT id FROM categories WHERE slug='mb')),
  ('ram/ddr4', 'DDR4', (SELECT id FROM categories WHERE slug='ram')),
  ('ram/ddr5', 'DDR5', (SELECT id FROM categories WHERE slug='ram')),
  ('ram/sodimm', 'SO-DIMM', (SELECT id FROM categories WHERE slug='ram')),
  ('ssd/nvme-gen4', 'NVMe Gen4', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/nvme-gen5', 'NVMe Gen5', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/sata', 'SATA SSD', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/external', '外接 SSD', (SELECT id FROM categories WHERE slug='ssd')),
  ('psu/atx', 'ATX', (SELECT id FROM categories WHERE slug='psu')),
  ('psu/sfx', 'SFX', (SELECT id FROM categories WHERE slug='psu')),
  ('psu/sfxl', 'SFX-L', (SELECT id FROM categories WHERE slug='psu')),
  ('case/atx', 'ATX', (SELECT id FROM categories WHERE slug='case')),
  ('case/matx', 'M-ATX', (SELECT id FROM categories WHERE slug='case')),
  ('case/itx', 'ITX', (SELECT id FROM categories WHERE slug='case')),
  ('case/full-tower', '全塔', (SELECT id FROM categories WHERE slug='case')),
  ('cooler/air', '塔散／空冷', (SELECT id FROM categories WHERE slug='cooler')),
  ('cooler/aio', '一體式水冷', (SELECT id FROM categories WHERE slug='cooler')),
  ('cooler/fan', '機殼風扇', (SELECT id FROM categories WHERE slug='cooler')),
  ('desktop/brand', '品牌桌機', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/diy', 'DIY 套裝', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/mini', 'Mini PC', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/aio', 'AIO 主機', (SELECT id FROM categories WHERE slug='desktop'))
ON CONFLICT (slug) DO NOTHING;

INSERT INTO merchants (code, name, base_url) VALUES
    ('coolpc', '原價屋', 'https://www.coolpc.com.tw'),
    ('sinya', '欣亞數位', 'https://www.sinya.com.tw'),
    ('isunfar', '順發3C', 'https://www.isunfar.com.tw')
ON CONFLICT (code) DO NOTHING;

INSERT INTO benchmark_sources (name, url, reliability_weight) VALUES
    ('TechPowerUp', 'https://www.techpowerup.com/review/', 0.95),
    ('PassMark', 'https://www.passmark.com/benchmarks/', 0.85),
    ('TomsHardware', 'https://www.tomshardware.com/reviews/', 0.90),
    ('GamersNexus', 'https://www.gamersnexus.net/', 0.92)
ON CONFLICT (name) DO NOTHING;
