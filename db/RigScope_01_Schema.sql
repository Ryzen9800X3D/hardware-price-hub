-- RigScope | 01 初始結構與分類字典 | PostgreSQL 15+ / UTF-8
-- 以有 CREATE SCHEMA 權限的專案帳號，在新的測試資料庫執行一次。
-- psql -X -v ON_ERROR_STOP=1 -d rigscope_dev -f RigScope_01_Schema.sql
-- 已存在 rigscope 時會停止，不刪表、不覆蓋資料。正式更新請另建版本遷移。
-- 所有 *_id 為應用程式提供的穩定字串。時間以 timestamptz 記錄，金額為整數新台幣。
BEGIN;
CREATE SCHEMA rigscope;
SET LOCAL search_path = rigscope, pg_catalog;

-- A. 分類與規格。子分類只分外型或市場用途，廠牌、晶片和容量另存。
CREATE TABLE categories (
 category_code text PRIMARY KEY, name_zh text NOT NULL UNIQUE, sort_no integer NOT NULL UNIQUE
);
CREATE TABLE subcategories (
 category_code text NOT NULL REFERENCES categories, subtype text NOT NULL, name_zh text NOT NULL,
 PRIMARY KEY(category_code,subtype)
);
CREATE TABLE attribute_defs (
 category_code text NOT NULL REFERENCES categories, attr_key text NOT NULL, name_zh text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('int','decimal','text')), unit text,
 required boolean NOT NULL, variant_key boolean NOT NULL, sort_no integer NOT NULL,
 PRIMARY KEY(category_code,attr_key), UNIQUE(category_code,attr_key,kind), UNIQUE(category_code,sort_no)
);
CREATE TABLE scenarios (
 category_code text NOT NULL REFERENCES categories, scenario_code text NOT NULL,
 name_zh text NOT NULL, display_order integer NOT NULL,
 PRIMARY KEY(category_code,scenario_code), UNIQUE(category_code,display_order)
);
CREATE TABLE merchants (
 merchant_code text PRIMARY KEY CHECK(merchant_code IN ('coolpc','sinya')), name_zh text NOT NULL UNIQUE
);
INSERT INTO categories VALUES
  ('gpu', '顯示卡', 10),
  ('cpu', '處理器', 20),
  ('ram', '記憶體', 30),
  ('ssd', '固態硬碟', 40),
  ('mb', '主機板', 50),
  ('psu', '電源供應器', 60),
  ('case', '機殼', 70),
  ('cooler', '散熱器', 80),
  ('other', '其他', 90),
  ('desktop', '套裝機', 95);

INSERT INTO subcategories VALUES
  ('gpu', 'desktop', '桌上型'),
  ('gpu', 'pro', '專業卡'),
  ('gpu', 'external', '外接顯卡'),
  ('gpu', 'nvidia', 'NVIDIA'),
  ('gpu', 'amd', 'AMD'),
  ('gpu', 'intel', 'Intel Arc'),
  ('cpu', 'desktop', '桌上型'),
  ('cpu', 'workstation', '工作站'),
  ('cpu', 'server', '伺服器'),
  ('cpu', 'amd-ryzen', 'AMD Ryzen'),
  ('cpu', 'intel-core', 'Intel Core'),
  ('cpu', 'intel-ultra', 'Intel Core Ultra'),
  ('cpu', 'xeon', 'Xeon'),
  ('ram', 'dimm', '桌機長條'),
  ('ram', 'sodimm', '筆電短條'),
  ('ram', 'rdimm', '伺服器註冊記憶體'),
  ('ram', 'ddr4', 'DDR4'),
  ('ram', 'ddr5', 'DDR5'),
  ('ssd', 'm2', 'M.2'),
  ('ssd', 'sata25', '2.5吋'),
  ('ssd', 'pcie_card', 'PCIe插卡'),
  ('ssd', 'u2', 'U.2'),
  ('ssd', 'nvme-gen4', 'NVMe Gen4'),
  ('ssd', 'nvme-gen5', 'NVMe Gen5'),
  ('ssd', 'sata', 'SATA SSD'),
  ('ssd', 'external', '外接 SSD'),
  ('mb', 'eatx', 'E-ATX'),
  ('mb', 'atx', 'ATX'),
  ('mb', 'matx', 'Micro-ATX'),
  ('mb', 'itx', 'Mini-ITX'),
  ('mb', 'am5', 'AMD AM5'),
  ('mb', 'am4', 'AMD AM4'),
  ('mb', 'lga1851', 'Intel LGA1851'),
  ('mb', 'lga1700', 'Intel LGA1700'),
  ('psu', 'atx', 'ATX'),
  ('psu', 'sfx', 'SFX'),
  ('psu', 'sfxl', 'SFX-L'),
  ('case', 'tower', '直立塔式'),
  ('case', 'sff', '小型機殼'),
  ('case', 'rack', '機架式'),
  ('case', 'atx', 'ATX'),
  ('case', 'matx', 'M-ATX'),
  ('case', 'itx', 'ITX'),
  ('case', 'full-tower', '全塔'),
  ('cooler', 'air', '空冷'),
  ('cooler', 'aio', '一體式水冷'),
  ('cooler', 'fan', '機殼風扇'),
  ('desktop', 'brand', '品牌桌機'),
  ('desktop', 'diy', 'DIY 套裝'),
  ('desktop', 'mini', 'Mini PC'),
  ('desktop', 'aio', 'AIO 主機'),
  ('other', 'misc', '其他');

INSERT INTO attribute_defs VALUES
  ('gpu', 'chip', '晶片', 'text', NULL, TRUE, TRUE, 1),
  ('gpu', 'vram_gb', '顯存', 'int', 'GB', FALSE, TRUE, 2),
  ('gpu', 'vram_type', '記憶體世代', 'text', NULL, FALSE, TRUE, 3),
  ('gpu', 'edition', '板卡版本', 'text', NULL, FALSE, TRUE, 4),
  ('gpu', 'fans', '風扇數', 'int', '個', FALSE, FALSE, 5),
  ('gpu', 'length_mm', '卡長', 'decimal', 'mm', FALSE, FALSE, 6),
  ('gpu', 'slots', '槽厚', 'decimal', 'slot', FALSE, FALSE, 7),
  ('gpu', 'power_w', '板卡功耗', 'int', 'W', FALSE, FALSE, 8),
  ('gpu', 'power_plug', '電源接頭', 'text', NULL, FALSE, FALSE, 9),
  ('cpu', 'processor', '處理器型號', 'text', NULL, FALSE, TRUE, 1),
  ('cpu', 'socket', '腳位', 'text', NULL, FALSE, TRUE, 2),
  ('cpu', 'package', '盒裝或散裝', 'text', NULL, FALSE, TRUE, 3),
  ('cpu', 'cores', '核心數', 'int', '核', FALSE, FALSE, 4),
  ('cpu', 'threads', '執行緒數', 'int', '緒', FALSE, FALSE, 5),
  ('cpu', 'boost_ghz', '加速時脈', 'decimal', 'GHz', FALSE, FALSE, 6),
  ('cpu', 'tdp_w', '熱設計功耗', 'int', 'W', FALSE, FALSE, 7),
  ('cpu', 'igpu', '內顯型號', 'text', NULL, FALSE, FALSE, 8),
  ('ram', 'memory_type', '記憶體世代', 'text', NULL, FALSE, TRUE, 1),
  ('ram', 'total_gb', '套裝總容量', 'int', 'GB', FALSE, TRUE, 2),
  ('ram', 'sticks', '套裝條數', 'int', '條', FALSE, TRUE, 3),
  ('ram', 'speed_mts', '傳輸率', 'int', 'MT/s', FALSE, TRUE, 4),
  ('ram', 'cl', 'CAS延遲', 'int', 'cycle', FALSE, TRUE, 5),
  ('ram', 'ecc', '錯誤校正', 'text', NULL, FALSE, TRUE, 6),
  ('ram', 'profile', '超頻設定', 'text', NULL, FALSE, FALSE, 7),
  ('ram', 'voltage_v', '電壓', 'decimal', 'V', FALSE, FALSE, 8),
  ('ssd', 'capacity_gb', '標稱容量', 'int', 'GB', FALSE, TRUE, 1),
  ('ssd', 'bus', '匯流排版本', 'text', NULL, FALSE, TRUE, 2),
  ('ssd', 'form', '外型尺寸', 'text', NULL, FALSE, TRUE, 3),
  ('ssd', 'heatsink', '散熱片版本', 'text', NULL, FALSE, TRUE, 4),
  ('ssd', 'protocol', '傳輸協定', 'text', NULL, FALSE, FALSE, 5),
  ('ssd', 'read_mbs', '標稱循序讀取', 'int', 'MB/s', FALSE, FALSE, 6),
  ('ssd', 'write_mbs', '標稱循序寫入', 'int', 'MB/s', FALSE, FALSE, 7),
  ('ssd', 'tbw', '寫入耐久量', 'int', 'TB', FALSE, FALSE, 8),
  ('mb', 'socket', '腳位', 'text', NULL, FALSE, TRUE, 1),
  ('mb', 'chipset', '晶片組', 'text', NULL, FALSE, TRUE, 2),
  ('mb', 'memory_type', '記憶體世代', 'text', NULL, FALSE, TRUE, 3),
  ('mb', 'wifi', '無線模組', 'text', NULL, FALSE, TRUE, 4),
  ('mb', 'dimm_slots', '記憶體插槽', 'int', '個', FALSE, FALSE, 5),
  ('mb', 'm2_slots', 'M.2插槽', 'int', '個', FALSE, FALSE, 6),
  ('mb', 'bios', '起始支援版本', 'text', NULL, FALSE, FALSE, 7),
  ('psu', 'watts', '額定輸出', 'int', 'W', FALSE, TRUE, 1),
  ('psu', 'standard', '電源標準', 'text', NULL, FALSE, TRUE, 2),
  ('psu', 'efficiency', '認證等級', 'text', NULL, FALSE, TRUE, 3),
  ('psu', 'modular', '模組化', 'text', NULL, FALSE, TRUE, 4),
  ('psu', 'gpu_plugs', '顯卡接頭與數量', 'text', NULL, FALSE, FALSE, 5),
  ('psu', 'depth_mm', '機身深度', 'int', 'mm', FALSE, FALSE, 6),
  ('case', 'model', '機殼型號', 'text', NULL, FALSE, TRUE, 1),
  ('case', 'color', '顏色', 'text', NULL, FALSE, TRUE, 2),
  ('case', 'panel', '側板版本', 'text', NULL, FALSE, TRUE, 3),
  ('case', 'mb_forms', '支援板型', 'text', NULL, FALSE, FALSE, 4),
  ('case', 'gpu_max_mm', '顯卡限長', 'int', 'mm', FALSE, FALSE, 5),
  ('case', 'cooler_max_mm', '塔散限高', 'int', 'mm', FALSE, FALSE, 6),
  ('case', 'psu_forms', '支援電源尺寸', 'text', NULL, FALSE, FALSE, 7),
  ('case', 'radiator', '冷排位置與尺寸', 'text', NULL, FALSE, FALSE, 8),
  ('cooler', 'model', '散熱型號', 'text', NULL, FALSE, TRUE, 1),
  ('cooler', 'sockets', '支援腳位', 'text', NULL, FALSE, TRUE, 2),
  ('cooler', 'fan_mm', '風扇直徑', 'int', 'mm', FALSE, TRUE, 3),
  ('cooler', 'radiator_mm', '冷排規格', 'int', 'mm', FALSE, TRUE, 4),
  ('cooler', 'height_mm', '散熱器高度', 'int', 'mm', FALSE, FALSE, 5),
  ('cooler', 'noise_dba', '標稱噪音', 'decimal', 'dBA', FALSE, FALSE, 6),
  ('cooler', 'color', '顏色與燈效', 'text', NULL, FALSE, TRUE, 7);

INSERT INTO scenarios VALUES
  ('gpu', 'game_1080', '1080p', 1),
  ('gpu', 'game_1440', '1440p', 2),
  ('gpu', 'game_4k', '4K', 3),
  ('cpu', 'single', '單核心', 1),
  ('cpu', 'multi', '多核心', 2),
  ('cpu', 'gaming', '遊戲', 3),
  ('ram', 'bandwidth', '頻寬', 1),
  ('ram', 'latency', '低延遲', 2),
  ('ssd', 'sequential', '循序讀取', 1),
  ('ssd', 'random', '隨機讀取', 2);

INSERT INTO merchants VALUES
  ('coolpc', '原價屋'),
  ('sinya', '欣亞數位');

-- B. 標準商品、品牌與實際規格。MPN 缺漏可先建草稿，切勿以品名自動合併。
CREATE TABLE brands (
 brand_id text PRIMARY KEY, display_name text UNIQUE NOT NULL
);
CREATE TABLE products (
 product_id text PRIMARY KEY, category_code text NOT NULL, subtype text NOT NULL,
 brand_id text NOT NULL REFERENCES brands, model_name text NOT NULL, mpn_norm text,
 revision text NOT NULL DEFAULT '', spec_label text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','retired')),
 UNIQUE(product_id,category_code),
 FOREIGN KEY(category_code,subtype) REFERENCES subcategories(category_code,subtype),
 CHECK(mpn_norm IS NULL OR (length(trim(mpn_norm))>0 AND mpn_norm=upper(trim(mpn_norm))))
);
CREATE UNIQUE INDEX uq_product_mpn ON products(brand_id,mpn_norm,revision) WHERE mpn_norm IS NOT NULL;
CREATE INDEX ix_category ON products(category_code,status,brand_id);
CREATE TABLE product_aliases (
 product_id text NOT NULL REFERENCES products, alias_norm text NOT NULL,
 PRIMARY KEY(product_id,alias_norm)
);
CREATE INDEX ix_alias ON product_aliases(alias_norm);
CREATE TABLE product_specs (
 product_id text NOT NULL, category_code text NOT NULL, attr_key text NOT NULL, kind text NOT NULL,
 text_value text, num_value numeric(14,3),
 PRIMARY KEY(product_id,attr_key),
 FOREIGN KEY(product_id,category_code) REFERENCES products(product_id,category_code),
 FOREIGN KEY(category_code,attr_key,kind) REFERENCES attribute_defs(category_code,attr_key,kind),
 CHECK((kind='text' AND text_value IS NOT NULL AND length(trim(text_value))>0 AND num_value IS NULL)
 OR (kind IN ('int','decimal') AND text_value IS NULL AND num_value IS NOT NULL AND num_value>=0
     AND (kind<>'int' OR num_value=round(num_value)))),
 CHECK(attr_key NOT IN ('vram_gb','capacity_gb','total_gb','sticks','watts','speed_mts') OR num_value>0)
);
CREATE INDEX ix_spec_number ON product_specs(category_code,attr_key,num_value);
CREATE VIEW v_missing_specs AS
 SELECT p.product_id,d.category_code,d.attr_key
 FROM products p JOIN attribute_defs d ON d.category_code=p.category_code AND d.required
 WHERE NOT EXISTS(SELECT 1 FROM product_specs s WHERE s.product_id=p.product_id AND s.attr_key=d.attr_key);
CREATE VIEW v_catalog AS
 SELECT p.* FROM products p WHERE p.status='active'
 AND NOT EXISTS(SELECT 1 FROM v_missing_specs m WHERE m.product_id=p.product_id);

-- C. 一個批次只處理一家通路一個主分類的完整快照。發布時由應用程式鎖定對應範圍。
-- 筆數以當批不同通路商品數計，不以報價條件數計。只有完整、通過審查的批次可見。
CREATE TABLE import_runs (
 run_id text PRIMARY KEY, merchant_code text NOT NULL REFERENCES merchants,
 category_code text NOT NULL REFERENCES categories, captured_at timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'staging' CHECK(state IN ('staging','approved','quarantine','failed')),
 row_count integer NOT NULL CHECK(row_count>=0), prior_count integer CHECK(prior_count>0),
 fields_ok boolean NOT NULL DEFAULT FALSE, parser_version text NOT NULL, snapshot_ref text,
 reviewed_by text, UNIQUE(run_id,merchant_code,category_code),
 CHECK(state<>'approved' OR (fields_ok AND row_count>0 AND snapshot_ref IS NOT NULL
   AND ((prior_count IS NULL AND reviewed_by IS NOT NULL)
     OR (prior_count IS NOT NULL AND row_count*5>=prior_count*4))))
);
CREATE INDEX ix_runs ON import_runs(merchant_code,category_code,captured_at DESC,run_id DESC) WHERE state='approved';
CREATE TABLE listings (
 listing_id text PRIMARY KEY, merchant_code text NOT NULL REFERENCES merchants,
 category_code text NOT NULL REFERENCES categories, external_sku text NOT NULL,
 product_url text, UNIQUE(merchant_code,category_code,external_sku),
 UNIQUE(listing_id,merchant_code,category_code)
);
-- 一次觀測綁定當時的商品，避免通路重用編號後讓舊價格轉移到另一型號。
CREATE TABLE observations (
 run_id text NOT NULL, listing_id text NOT NULL, merchant_code text NOT NULL, category_code text NOT NULL,
 raw_title text NOT NULL, spec_fingerprint text NOT NULL,
 product_id text, match_state text NOT NULL CHECK(match_state IN ('pending','exact','manual','rejected')),
 confidence numeric(5,4) CHECK(confidence BETWEEN 0 AND 1),
 has_conflict boolean NOT NULL DEFAULT TRUE, condition_code text NOT NULL
   CHECK(condition_code IN ('new','open_box','refurb','used','unknown')),
 PRIMARY KEY(run_id,listing_id),
 FOREIGN KEY(run_id,merchant_code,category_code) REFERENCES import_runs(run_id,merchant_code,category_code),
 FOREIGN KEY(listing_id,merchant_code,category_code) REFERENCES listings(listing_id,merchant_code,category_code),
 FOREIGN KEY(product_id,category_code) REFERENCES products(product_id,category_code),
 CHECK(match_state NOT IN ('exact','manual') OR (product_id IS NOT NULL AND NOT has_conflict))
);
CREATE INDEX ix_obs_product ON observations(product_id,run_id);
CREATE TABLE match_events (
 event_id text PRIMARY KEY, run_id text NOT NULL, listing_id text NOT NULL,
 old_product_id text REFERENCES products, new_product_id text REFERENCES products,
 reason text NOT NULL, actor text NOT NULL, changed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(run_id,listing_id) REFERENCES observations(run_id,listing_id)
);
CREATE TABLE offers (
 run_id text NOT NULL, listing_id text NOT NULL,
 price_type text NOT NULL CHECK(price_type IN ('single','bundle','system','member','promo')),
 condition_id text NOT NULL DEFAULT 'base', price_ntd integer CHECK(price_ntd>0),
 stock_state text NOT NULL CHECK(stock_state IN ('in_stock','out','unknown','preorder')),
 tax_included boolean, expires_at timestamptz, promo_note text,
 PRIMARY KEY(run_id,listing_id,price_type,condition_id),
 FOREIGN KEY(run_id,listing_id) REFERENCES observations(run_id,listing_id),
 CHECK(stock_state<>'in_stock' OR price_ntd IS NOT NULL)
);
-- 同一批次必須完整落庫才可進入公開查詢，批次筆數用不同刊登計算。
CREATE VIEW v_valid_runs AS
 SELECT r.* FROM import_runs r
 JOIN (SELECT run_id,count(*) AS n FROM observations GROUP BY run_id) n ON n.run_id=r.run_id
 WHERE r.state='approved' AND n.n=r.row_count AND r.captured_at<=CURRENT_TIMESTAMP;
CREATE VIEW v_latest_runs AS
 SELECT run_id,merchant_code,category_code,captured_at FROM (
 SELECT r.*,row_number() OVER(PARTITION BY merchant_code,category_code
 ORDER BY captured_at DESC,run_id DESC) AS seq FROM v_valid_runs r
 ) q WHERE seq=1;
-- 歷史價只檢核採集當下的資格。重新檢視當前價時還要排除已逾期條件。
CREATE VIEW v_qualified_history AS
 SELECT o.product_id,o.listing_id,r.merchant_code,r.category_code,r.run_id,r.captured_at,
 f.price_ntd,f.expires_at
 FROM v_valid_runs r JOIN observations o ON o.run_id=r.run_id
 JOIN offers f ON f.run_id=o.run_id AND f.listing_id=o.listing_id
 WHERE o.match_state IN ('exact','manual') AND NOT o.has_conflict AND o.condition_code='new'
 AND f.price_type='single' AND f.stock_state='in_stock' AND f.tax_included IS TRUE
 AND f.price_ntd>0 AND (f.expires_at IS NULL OR f.expires_at>r.captured_at);
CREATE VIEW v_daily_prices AS
 SELECT product_id,merchant_code,CAST(captured_at AT TIME ZONE 'Asia/Taipei' AS date) AS day_tw,
 min(price_ntd) AS daily_low_ntd FROM v_qualified_history
 GROUP BY product_id,merchant_code,CAST(captured_at AT TIME ZONE 'Asia/Taipei' AS date);
-- 先取最新批次，後判斷庫存。不可在最新缺貨、撤刊或過期時回補舊價。
CREATE VIEW v_current_offers AS
 SELECT h.* FROM v_qualified_history h JOIN v_latest_runs r ON r.run_id=h.run_id
 JOIN v_catalog p ON p.product_id=h.product_id
 WHERE h.captured_at>=CURRENT_TIMESTAMP - INTERVAL '24 hours'
 AND (h.expires_at IS NULL OR h.expires_at>CURRENT_TIMESTAMP);
CREATE VIEW v_price_board AS
 WITH shops AS (
  SELECT p.product_id,p.category_code,
   min(CASE WHEN h.merchant_code='coolpc' THEN h.price_ntd END) AS coolpc_ntd,
   min(CASE WHEN h.merchant_code='sinya' THEN h.price_ntd END) AS sinya_ntd,
   min(h.price_ntd) AS best_ntd
  FROM v_catalog p LEFT JOIN v_current_offers h ON h.product_id=p.product_id
  GROUP BY p.product_id,p.category_code
 )
 SELECT s.*,abs(coolpc_ntd-sinya_ntd) AS gap_ntd,
 CASE WHEN best_ntd IS NULL THEN 'none' WHEN coolpc_ntd=sinya_ntd THEN 'tie'
 WHEN coolpc_ntd=best_ntd THEN 'coolpc' ELSE 'sinya' END AS best_store
 FROM shops s;

-- D. 每個測試版本只對應一個品類、一種工作負載及一個基準值。
CREATE TABLE benchmark_suites (
 suite_id text PRIMARY KEY, category_code text NOT NULL, scenario_code text NOT NULL,
 version_tag text NOT NULL, source_name text NOT NULL, source_url text NOT NULL,
 test_setup text NOT NULL, unit text NOT NULL, higher_is_better boolean NOT NULL,
 reference_name text NOT NULL, reference_value numeric(18,6) NOT NULL CHECK(reference_value>0),
 UNIQUE(suite_id,category_code),
 FOREIGN KEY(category_code,scenario_code) REFERENCES scenarios(category_code,scenario_code)
);
CREATE TABLE benchmark_results (
 suite_id text NOT NULL, product_id text NOT NULL, category_code text NOT NULL,
 raw_value numeric(18,6) NOT NULL CHECK(raw_value>0), measured_on date NOT NULL,
 scope text NOT NULL CHECK(scope IN ('sku','chip_reference')),
 PRIMARY KEY(suite_id,product_id),
 FOREIGN KEY(suite_id,category_code) REFERENCES benchmark_suites(suite_id,category_code),
 FOREIGN KEY(product_id,category_code) REFERENCES products(product_id,category_code)
);
CREATE TABLE reviews (
 review_id text PRIMARY KEY, product_id text NOT NULL REFERENCES products,
 source_name text NOT NULL, source_url text NOT NULL, published_on date NOT NULL,
 scope text NOT NULL CHECK(scope IN ('sku','chip_reference')),
 verdict text CHECK(verdict IN ('recommend','neutral','avoid')),
 summary_zh text, UNIQUE(product_id,source_url)
);
CREATE VIEW v_performance AS
 SELECT b.product_id,s.category_code,s.scenario_code,s.suite_id,s.version_tag,b.scope,
 CASE WHEN s.higher_is_better THEN 100.0*b.raw_value/s.reference_value
 ELSE 100.0*s.reference_value/b.raw_value END AS perf_index
 FROM benchmark_results b JOIN benchmark_suites s ON b.suite_id=s.suite_id
 JOIN v_catalog p ON p.product_id=b.product_id;
CREATE VIEW v_cp_rank AS
 WITH vals AS (
 SELECT t.*,p.best_ntd,p.best_store,1000.0*t.perf_index/p.best_ntd AS cp_value
 FROM v_performance t JOIN v_price_board p ON p.product_id=t.product_id
 WHERE p.best_ntd IS NOT NULL
 )
 SELECT v.*,dense_rank() OVER(PARTITION BY suite_id ORDER BY cp_value DESC) AS cp_rank FROM vals v;

-- E. 帳號只存外部登入識別，資料存取由服務端依 user_id 驗證。
CREATE TABLE app_users (user_id text PRIMARY KEY, auth_subject text NOT NULL UNIQUE);
CREATE TABLE favorites (
 user_id text NOT NULL REFERENCES app_users, product_id text NOT NULL REFERENCES products,
 PRIMARY KEY(user_id,product_id)
);
CREATE TABLE builds (
 build_id text PRIMARY KEY, user_id text NOT NULL REFERENCES app_users, title text NOT NULL
);
CREATE TABLE build_items (
 build_id text NOT NULL REFERENCES builds, category_code text NOT NULL, product_id text NOT NULL,
 qty integer NOT NULL DEFAULT 1 CHECK(qty BETWEEN 1 AND 99),
 PRIMARY KEY(build_id,category_code),
 FOREIGN KEY(product_id,category_code) REFERENCES products(product_id,category_code)
);
CREATE VIEW v_build_totals AS
 SELECT i.build_id,count(*) AS selected_categories,
 CASE WHEN count(b.coolpc_ntd)=count(*) THEN sum(i.qty*b.coolpc_ntd) END AS coolpc_total,
 CASE WHEN count(b.sinya_ntd)=count(*) THEN sum(i.qty*b.sinya_ntd) END AS sinya_total,
 CASE WHEN count(b.best_ntd)=count(*) THEN sum(i.qty*b.best_ntd) END AS mixed_total
 FROM build_items i LEFT JOIN v_price_board b ON i.product_id=b.product_id GROUP BY i.build_id;
CREATE TABLE price_alerts (
 user_id text NOT NULL REFERENCES app_users, product_id text NOT NULL REFERENCES products,
 threshold_ntd integer NOT NULL CHECK(threshold_ntd>0), enabled boolean NOT NULL DEFAULT TRUE,
 last_eligible_ntd integer CHECK(last_eligible_ntd>0), last_sent_at timestamptz,
 PRIMARY KEY(user_id,product_id)
);

-- F. 自動產出完整欄位字典，供 API 開發與查核。
CREATE VIEW v_column_dictionary AS
 SELECT table_name,ordinal_position,column_name,data_type,is_nullable,column_default,
 character_maximum_length,numeric_precision,numeric_scale
 FROM information_schema.columns WHERE table_schema='rigscope';
COMMIT;

-- 讀取示例。正式環境請用參數化查詢。
-- SELECT * FROM rigscope.v_column_dictionary ORDER BY table_name,ordinal_position;
-- SELECT * FROM rigscope.attribute_defs WHERE category_code='gpu' ORDER BY sort_no;
-- SELECT * FROM rigscope.v_price_board WHERE category_code='gpu' ORDER BY best_ntd NULLS LAST;
-- SELECT * FROM rigscope.v_cp_rank WHERE suite_id='demo_gpu_game_1440' ORDER BY cp_rank;
