import { query } from "../lib/db";

export const dynamic = "force-dynamic";

interface ListingRow {
  id: number;
  raw_title: string;
  merchant: string;
  min_price: number;
  in_stock: boolean;
}

async function getCompareRows(keyword?: string): Promise<ListingRow[]> {
  let sql = `
    SELECT pl.id, pl.raw_title, m.name as merchant,
           MIN(ps.price_ntd) as min_price,
           BOOL_OR(ps.in_stock) as in_stock
    FROM product_listings pl
    JOIN merchants m ON m.id = pl.merchant_id
    JOIN price_snapshots ps ON ps.listing_id = pl.id
    WHERE pl.is_active = TRUE
  `;
  const params: any[] = [];
  if (keyword) {
    sql += ` AND pl.raw_title ILIKE $1`;
    params.push(`%${keyword}%`);
  }
  sql += ` GROUP BY pl.id, pl.raw_title, m.name ORDER BY min_price ASC LIMIT 50`;
  return query(sql, params);
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const rows = await getCompareRows(q).catch(() => []);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <h1 style={{ marginBottom: 4 }}>電腦硬體比價平台</h1>
      <p style={{ color: "#666" }}>跨通路比價（原價屋／欣亞／順發3C）＋ 國外評測 CP 值推薦</p>

      <form method="GET" style={{ margin: "16px 0" }}>
        <input
          name="q"
          defaultValue={q || ""}
          placeholder="搜尋品名（例：RTX 5060）"
          style={{ padding: "8px 12px", width: 300, borderRadius: 6, border: "1px solid #ccc" }}
        />
        <button type="submit" style={{ padding: "8px 16px", marginLeft: 8, borderRadius: 6 }}>搜尋</button>
      </form>

      {rows.length === 0 ? (
        <p style={{ color: "#888" }}>尚無資料 — 請先執行爬蟲採集，或搜尋其他關鍵字</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
              <th style={{ padding: 8 }}>產品</th>
              <th style={{ padding: 8, width: 100 }}>通路</th>
              <th style={{ padding: 8, width: 120, textAlign: "right" }}>最低價</th>
              <th style={{ padding: 8, width: 80 }}>库存</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.id}-${r.merchant}`} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 8 }}>{r.raw_title.slice(0, 60)}</td>
                <td style={{ padding: 8 }}>{r.merchant}</td>
                <td style={{ padding: 8, textAlign: "right", fontWeight: 600 }}>
                  NT$ {r.min_price?.toLocaleString()}
                </td>
                <td style={{ padding: 8 }}>{r.in_stock ? "✅" : "❌"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p style={{ marginTop: 24, fontSize: 12, color: "#999" }}>
        價格以各通路實際結帳為準 ｜ 資料來源：原價屋估價單、欣亞 gateway API、順發3C
      </p>
    </main>
  );
}
