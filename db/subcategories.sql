-- 子分類架構：categories 加 parent_id（self-referencing），大分類 parent_id=NULL
-- 子分類 slug 格式：{parent}/{child}，例如 gpu/nvidia、desktop/mini

ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES categories(id);

-- 大分類（既有 8 類 + 套裝機）
INSERT INTO categories (slug, name) VALUES ('desktop', '套裝機') ON CONFLICT (slug) DO NOTHING;

-- GPU 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('gpu/nvidia', 'NVIDIA', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/amd', 'AMD', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/intel', 'Intel Arc', (SELECT id FROM categories WHERE slug='gpu')),
  ('gpu/pro', '專業繪圖卡', (SELECT id FROM categories WHERE slug='gpu'))
ON CONFLICT (slug) DO NOTHING;

-- CPU 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('cpu/amd-ryzen', 'AMD Ryzen', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/intel-core', 'Intel Core', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/intel-ultra', 'Intel Core Ultra', (SELECT id FROM categories WHERE slug='cpu')),
  ('cpu/xeon', 'Xeon', (SELECT id FROM categories WHERE slug='cpu'))
ON CONFLICT (slug) DO NOTHING;

-- MB 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('mb/am5', 'AMD AM5', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/am4', 'AMD AM4', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/lga1851', 'Intel LGA1851', (SELECT id FROM categories WHERE slug='mb')),
  ('mb/lga1700', 'Intel LGA1700', (SELECT id FROM categories WHERE slug='mb'))
ON CONFLICT (slug) DO NOTHING;

-- RAM 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('ram/ddr4', 'DDR4', (SELECT id FROM categories WHERE slug='ram')),
  ('ram/ddr5', 'DDR5', (SELECT id FROM categories WHERE slug='ram')),
  ('ram/sodimm', 'SO-DIMM', (SELECT id FROM categories WHERE slug='ram'))
ON CONFLICT (slug) DO NOTHING;

-- SSD 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('ssd/nvme-gen4', 'NVMe Gen4', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/nvme-gen5', 'NVMe Gen5', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/sata', 'SATA SSD', (SELECT id FROM categories WHERE slug='ssd')),
  ('ssd/external', '外接 SSD', (SELECT id FROM categories WHERE slug='ssd'))
ON CONFLICT (slug) DO NOTHING;

-- PSU 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('psu/atx', 'ATX', (SELECT id FROM categories WHERE slug='psu')),
  ('psu/sfx', 'SFX', (SELECT id FROM categories WHERE slug='psu')),
  ('psu/sfxl', 'SFX-L', (SELECT id FROM categories WHERE slug='psu'))
ON CONFLICT (slug) DO NOTHING;

-- Case 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('case/atx', 'ATX', (SELECT id FROM categories WHERE slug='case')),
  ('case/matx', 'M-ATX', (SELECT id FROM categories WHERE slug='case')),
  ('case/itx', 'ITX', (SELECT id FROM categories WHERE slug='case')),
  ('case/full-tower', '全塔', (SELECT id FROM categories WHERE slug='case'))
ON CONFLICT (slug) DO NOTHING;

-- Cooler 子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('cooler/air', '塔散／空冷', (SELECT id FROM categories WHERE slug='cooler')),
  ('cooler/aio', '一體式水冷', (SELECT id FROM categories WHERE slug='cooler')),
  ('cooler/fan', '機殼風扇', (SELECT id FROM categories WHERE slug='cooler'))
ON CONFLICT (slug) DO NOTHING;

-- 套裝機子分類
INSERT INTO categories (slug, name, parent_id) VALUES
  ('desktop/brand', '品牌桌機', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/diy', 'DIY 套裝', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/mini', 'Mini PC', (SELECT id FROM categories WHERE slug='desktop')),
  ('desktop/aio', 'AIO 主機', (SELECT id FROM categories WHERE slug='desktop'))
ON CONFLICT (slug) DO NOTHING;

-- 驗證
SELECT c.id, c.slug, c.name, p.slug AS parent
FROM categories c
LEFT JOIN categories p ON p.id = c.parent_id
ORDER BY c.parent_id NULLS FIRST, c.id;