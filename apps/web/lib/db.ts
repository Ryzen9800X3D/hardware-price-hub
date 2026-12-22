import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://hwprice:hwprice2027@localhost:5433/hardware_price_hub",
});

export async function query(text: string, params?: any[]) {
  const client = await pool.connect();
  try {
    const result = await client.query(text, params);
    return result.rows;
  } finally {
    client.release();
  }
}

export interface Product {
  id: number;
  canonical_name: string;
  brand: string;
  mpn: string;
  category: string;
  min_price: number;
  merchant: string;
}

export async function getProducts(category?: string): Promise<Product[]> {
  let sql = `
    SELECT cp.id, cp.canonical_name, cp.brand, cp.mpn, c.slug as category,
           MIN(ps.price_ntd) as min_price, m.name as merchant
    FROM canonical_products cp
    JOIN categories c ON cp.category_id = c.id
    LEFT JOIN product_listings pl ON pl.canonical_product_id = cp.id
    LEFT JOIN price_snapshots ps ON ps.listing_id = pl.id
    LEFT JOIN merchants m ON m.id = pl.merchant_id
  `;
  const params: any[] = [];
  if (category) {
    sql += ` WHERE c.slug = $1`;
    params.push(category);
  }
  sql += ` GROUP BY cp.id, cp.canonical_name, cp.brand, cp.mpn, c.slug, m.name ORDER BY min_price ASC`;
  return query(sql, params);
}
