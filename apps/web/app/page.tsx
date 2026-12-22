import { getProducts } from "../lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const products = await getProducts("gpu").catch(() => []);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <h1>電腦硬體比價平台</h1>
      <p>跨通路比價（原價屋／欣亞／順發3C）＋ 国外評測 CP 值推薦</p>
      <h2>顯示卡比價</h2>
      {products.length === 0 ? (
        <p style={{ color: "#888" }}>尚無資料 — 請先執行爬蟲採集</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #ddd" }}>
              <th style={{ padding: 8, textAlign: "left" }}>產品</th>
              <th style={{ padding: 8 }}>品牌</th>
              <th style={{ padding: 8, textAlign: "right" }}>最低價</th>
              <th style={{ padding: 8 }}>通路</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 8 }}>{p.canonical_name}</td>
                <td style={{ padding: 8, textAlign: "center" }}>{p.brand}</td>
                <td style={{ padding: 8, textAlign: "right" }}>NT$ {p.min_price?.toLocaleString()}</td>
                <td style={{ padding: 8, textAlign: "center" }}>{p.merchant}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
