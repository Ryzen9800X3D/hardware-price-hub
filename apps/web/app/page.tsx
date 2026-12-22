"use client";

import { useEffect, useState } from "react";

interface Product {
  title: string;
  merchant: string;
  merchant_name: string;
  price: number;
  in_stock: boolean;
  updated: string;
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/data/products.json")
      .then((r) => r.json())
      .then((d) => { setProducts(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = q
    ? products.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
    : products;
  const shown = filtered.slice(0, 100);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <h1 style={{ marginBottom: 4 }}>電腦硬體比價平台</h1>
      <p style={{ color: "#666" }}>跨通路比價（原價屋／欣亞）＋ 國外評測 CP 值推薦</p>

      <div style={{ margin: "16px 0" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜尋品名（例：RTX 5060）"
          style={{ padding: "8px 12px", width: 300, borderRadius: 6, border: "1px solid #ccc" }}
        />
        <span style={{ marginLeft: 12, color: "#888", fontSize: 13 }}>
          {loading ? "載入中…" : `${filtered.length} 筆資料`}
        </span>
      </div>

      {!loading && shown.length === 0 ? (
        <p style={{ color: "#888" }}>查無資料</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
              <th style={{ padding: 8 }}>產品</th>
              <th style={{ padding: 8, width: 100 }}>通路</th>
              <th style={{ padding: 8, width: 120, textAlign: "right" }}>最低價</th>
              <th style={{ padding: 8, width: 80 }}>库存</th>
              <th style={{ padding: 8, width: 100 }}>更新</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={`${r.title}-${r.merchant}-${i}`} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 8 }}>{r.title.slice(0, 60)}</td>
                <td style={{ padding: 8 }}>{r.merchant_name}</td>
                <td style={{ padding: 8, textAlign: "right", fontWeight: 600 }}>
                  NT$ {r.price?.toLocaleString()}
                </td>
                <td style={{ padding: 8 }}>{r.in_stock ? "✅" : "❌"}</td>
                <td style={{ padding: 8, fontSize: 12, color: "#999" }}>{r.updated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p style={{ marginTop: 24, fontSize: 12, color: "#999" }}>
        價格以各通路實際結帳為準 ｜ 資料來源：原價屋估價單、欣亞 gateway API
      </p>
    </main>
  );
}
