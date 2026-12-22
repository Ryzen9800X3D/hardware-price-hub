"use client";

import { useEffect, useMemo, useState } from "react";

interface Product {
  title: string;
  merchant: string;
  merchant_name: string;
  price: number;
  in_stock: boolean;
  updated: string;
}

interface Grouped {
  title: string;
  coolpc?: Product;
  sinya?: Product;
}

// 品類關鍵字（與爬蟲 classify 一致）＋ 排除規則（筆電/整機/線材不混入零件類）
const CATEGORIES: { key: string; label: string; patterns: RegExp[]; exclude?: RegExp }[] = [
  { key: "all", label: "全部", patterns: [] },
  { key: "gpu", label: "顯示卡", patterns: [/RTX\s*\d{4}/i, /GTX\s*\d{4}/i, /RX\s*\d{3,4}/i, /顯示卡/, /顯卡/], exclude: /筆電|筆記型|電競筆電|遊戲主機|桌上型|整機|套裝|DIY機|電腦主機/ },
  { key: "cpu", label: "處理器", patterns: [/Ryzen\s*\d/i, /Core\s*i[3579]/i, /CPU/i, /處理器/], exclude: /筆電|筆記型|電競筆電|遊戲主機|桌上型|整機|套裝|DIY機|電腦主機/ },
  { key: "mb", label: "主機板", patterns: [/主機板/, /B650/, /X670/, /Z790/, /B760/, /H610/, /X870/, /B850/], exclude: /筆電|筆記型|電競筆電/ },
  { key: "ram", label: "記憶體", patterns: [/DDR[45]/i, /記憶體/], exclude: /筆電|筆記型|電競筆電/ },
  { key: "ssd", label: "固態硬碟", patterns: [/SSD/i, /NVMe/i, /M\.2/i, /固態/], exclude: /筆電|筆記型|電競筆電/ },
  { key: "psu", label: "電源", patterns: [/電源/, /PSU/i, /\d{3,4}W/, /80\s*PLUS/i], exclude: /電源線|電源轉接|延長線|線材|筆電|筆記型|電競筆電|遊戲主機|桌上型/ },
  { key: "case", label: "機殼", patterns: [/機殼/, /CH\d+/i], exclude: /筆電|筆記型/ },
  { key: "cooler", label: "散熱", patterns: [/散熱/, /水冷/, /空冷/, /COOLER/i], exclude: /筆電|筆記型/ },
];

function matchCategory(title: string, patterns: RegExp[], exclude?: RegExp): boolean {
  if (patterns.length === 0) return true;
  if (exclude && exclude.test(title)) return false;
  return patterns.some((p) => p.test(title));
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("data/products.json")
      .then((r) => r.json())
      .then((d) => { setProducts(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // 同款分組（兩家並排）
  const grouped = useMemo(() => {
    const map = new Map<string, Grouped>();
    for (const p of products) {
      const key = p.title.replace(/\s+/g, "");
      if (!map.has(key)) map.set(key, { title: p.title });
      const g = map.get(key)!;
      if (p.merchant === "coolpc") g.coolpc = p;
      if (p.merchant === "sinya") g.sinya = p;
    }
    return Array.from(map.values());
  }, [products]);

  const filtered = useMemo(() => {
    const c = CATEGORIES.find((x) => x.key === cat);
    const patterns = c?.patterns ?? [];
    const exclude = c?.exclude;
    let list = grouped.filter((g) => matchCategory(g.title, patterns, exclude));
    if (q.trim()) {
      const kw = q.trim().toLowerCase();
      list = list.filter((g) => g.title.toLowerCase().includes(kw));
    }
    const minPrice = (g: Grouped) =>
      Math.min(g.coolpc?.price ?? Infinity, g.sinya?.price ?? Infinity);
    list.sort((a, b) => (sortAsc ? minPrice(a) - minPrice(b) : minPrice(b) - minPrice(a)));
    return list;
  }, [grouped, q, cat, sortAsc]);

  const shown = filtered.slice(0, 150);

  const priceCell = (p: Product | undefined, isLowest: boolean) => {
    if (!p) return <span style={{ color: "#94a3b8" }}>—</span>;
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: isLowest ? 700 : 500 }}>
          {p.price.toLocaleString()}
        </span>
        {isLowest && (
          <span style={{ fontSize: 11, background: "#0d9488", color: "#fff", borderRadius: 4, padding: "1px 5px" }}>最低</span>
        )}
        {!p.in_stock && (
          <span style={{ fontSize: 11, background: "#d97706", color: "#fff", borderRadius: 4, padding: "1px 5px" }}>缺貨</span>
        )}
      </span>
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9", color: "#1e293b", fontFamily: "'Noto Sans TC', system-ui, sans-serif" }}>
      {/* Header */}
      <header style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "12px 16px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ fontWeight: 700, fontSize: 18, whiteSpace: "nowrap" }}>
            🖥️ 硬體比價平台
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜尋型號或料號（例：5060ti 16g）"
            style={{ flex: 1, minWidth: 200, maxWidth: 420, padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none" }}
          />
          <button
            onClick={() => setSortAsc(!sortAsc)}
            style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, minHeight: 44 }}
          >
            {sortAsc ? "↑ 價格低→高" : "↓ 價格高→低"}
          </button>
        </div>
        {/* 品類篩選 */}
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 16px 10px", display: "flex", gap: 8, flexWrap: "wrap" }}>
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => setCat(c.key)}
              style={{
                padding: "8px 16px", borderRadius: 999, fontSize: 13, cursor: "pointer", minHeight: 36,
                border: cat === c.key ? "1px solid #2563eb" : "1px solid #cbd5e1",
                background: cat === c.key ? "#2563eb" : "#fff",
                color: cat === c.key ? "#fff" : "#475569",
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </header>

      <main style={{ maxWidth: 1280, margin: "0 auto", padding: "20px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <h1 style={{ fontSize: 20, margin: 0 }}>硬體比價</h1>
          <span style={{ fontSize: 13, color: "#64748b" }}>
            {loading ? "載入中…" : `${filtered.length} 款商品 ｜ 資料時間 2026-12-22`}
          </span>
        </div>

        {/* 桌機表格 */}
        <div className="desktop-table" style={{ background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0", textAlign: "left" }}>
                <th style={{ padding: "12px 16px" }}>產品</th>
                <th style={{ padding: "12px 16px", width: 180, textAlign: "right" }}>原價屋（單買）</th>
                <th style={{ padding: "12px 16px", width: 180, textAlign: "right" }}>欣亞（單買）</th>
                <th style={{ padding: "12px 16px", width: 100, textAlign: "right" }}>價差</th>
                <th style={{ padding: "12px 16px", width: 90 }}>更新</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((g, i) => {
                const prices = [g.coolpc?.price, g.sinya?.price].filter((p): p is number => p != null);
                const lowest = prices.length ? Math.min(...prices) : null;
                const diff = g.coolpc && g.sinya ? g.coolpc.price - g.sinya.price : null;
                return (
                  <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <td style={{ padding: "12px 16px", maxWidth: 480 }}>
                      <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                        {g.title}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      {priceCell(g.coolpc, lowest != null && g.coolpc?.price === lowest)}
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      {priceCell(g.sinya, lowest != null && g.sinya?.price === lowest)}
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 13, color: diff != null ? (diff > 0 ? "#d97706" : "#0d9488") : "#94a3b8" }}>
                      {diff != null ? (diff === 0 ? "同價" : (diff > 0 ? "+" : "") + diff.toLocaleString()) : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: "#94a3b8" }}>
                      {(g.coolpc ?? g.sinya)?.updated ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 手機卡片 */}
        <div className="mobile-cards" style={{ display: "none" }}>
          {shown.map((g, i) => {
            const prices = [g.coolpc?.price, g.sinya?.price].filter((p): p is number => p != null);
            const lowest = prices.length ? Math.min(...prices) : null;
            return (
              <div key={i} style={{ background: "#fff", borderRadius: 12, padding: 14, marginBottom: 10, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
                <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 10 }}>{g.title.slice(0, 60)}</div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  {([["原價屋", g.coolpc], ["欣亞", g.sinya]] as [string, Product | undefined][]).map(([name, p]) => (
                    <div key={name} style={{ flex: 1, textAlign: "center", padding: 8, borderRadius: 8, background: "#f8fafc" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{name}</div>
                      <div style={{ fontSize: 16, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: lowest != null && p?.price === lowest ? "#0d9488" : "#1e293b" }}>
                        {p ? `NT$ ${p.price.toLocaleString()}` : "—"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <p style={{ marginTop: 20, fontSize: 12, color: "#94a3b8" }}>
          價格以通路結帳為準 ｜ 來源：原價屋估價單、欣亞 gateway API ｜ 每 6 小時更新
        </p>
      </main>

      <style jsx global>{`
        @media (max-width: 768px) {
          .desktop-table { display: none !important; }
          .mobile-cards { display: block !important; }
        }
      `}</style>
    </div>
  );
}
