"use client";

import { useEffect, useMemo, useState } from "react";

interface Product {
  title: string;
  merchant: string;
  merchant_name: string;
  price: number;
  in_stock: boolean;
  updated: string;
  category: string;
}

interface Grouped {
  title: string;
  category: string;
  coolpc?: Product;
  sinya?: Product;
}

// 品類分頁（分類邏輯在 SQL：db/classify.sql，前端只讀 category 欄位）
const TABS: { key: string; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "gpu", label: "顯示卡" },
  { key: "cpu", label: "處理器" },
  { key: "mb", label: "主機板" },
  { key: "ram", label: "記憶體" },
  { key: "ssd", label: "固態硬碟" },
  { key: "psu", label: "電源" },
  { key: "case", label: "機殼" },
  { key: "cooler", label: "散熱" },
  { key: "other", label: "其他" },
];

// 品類圖示與漸層（商品圖佔位）
const CAT_STYLE: Record<string, { emoji: string; bg: string }> = {
  all: { emoji: "🔧", bg: "linear-gradient(135deg,#475569,#94a3b8)" },
  gpu: { emoji: "🎮", bg: "linear-gradient(135deg,#6d28d9,#2563eb)" },
  cpu: { emoji: "⚙️", bg: "linear-gradient(135deg,#0e7490,#06b6d4)" },
  mb: { emoji: "🧩", bg: "linear-gradient(135deg,#15803d,#4ade80)" },
  ram: { emoji: "💾", bg: "linear-gradient(135deg,#b45309,#fbbf24)" },
  ssd: { emoji: "💽", bg: "linear-gradient(135deg,#be123c,#fb7185)" },
  psu: { emoji: "⚡", bg: "linear-gradient(135deg,#a16207,#facc15)" },
  case: { emoji: "🖥️", bg: "linear-gradient(135deg,#334155,#64748b)" },
  cooler: { emoji: "❄️", bg: "linear-gradient(135deg,#0369a1,#38bdf8)" },
  other: { emoji: "📦", bg: "linear-gradient(135deg,#57534e,#a8a29e)" },
};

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

  // 同款分組（兩家並排）；category 取自 SQL 分類
  const grouped = useMemo(() => {
    const map = new Map<string, Grouped>();
    for (const p of products) {
      const key = p.title.replace(/\s+/g, "");
      if (!map.has(key)) map.set(key, { title: p.title, category: p.category || "other" });
      const g = map.get(key)!;
      if (p.merchant === "coolpc") g.coolpc = p;
      if (p.merchant === "sinya") g.sinya = p;
    }
    return Array.from(map.values());
  }, [products]);

  const filtered = useMemo(() => {
    let list = cat === "all" ? grouped : grouped.filter((g) => g.category === cat);
    if (q.trim()) {
      const kw = q.trim().toLowerCase();
      list = list.filter((g) => g.title.toLowerCase().includes(kw));
    }
    const minPrice = (g: Grouped) =>
      Math.min(g.coolpc?.price ?? Infinity, g.sinya?.price ?? Infinity);
    list.sort((a, b) => (sortAsc ? minPrice(a) - minPrice(b) : minPrice(b) - minPrice(a)));
    return list;
  }, [grouped, q, cat, sortAsc]);

  const shown = filtered.slice(0, 120);
  const style = CAT_STYLE[cat] ?? CAT_STYLE.all;

  // 購物站風格：商品卡片
  const merchantRow = (name: string, p: Product | undefined, isLowest: boolean) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 0", borderTop: "1px solid #f1f5f9" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
        <span style={{ fontSize: 12, color: "#64748b", whiteSpace: "nowrap" }}>{name}</span>
        {p ? (
          <span style={{ fontSize: 18, fontWeight: 800, color: isLowest ? "#e2231a" : "#334155", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            NT${p.price.toLocaleString()}
          </span>
        ) : (
          <span style={{ fontSize: 13, color: "#cbd5e1" }}>無報價</span>
        )}
      </div>
      {p && (
        <a href={p.merchant === "coolpc" ? "https://www.coolpc.com.tw/evaluate.php" : "https://www.sinya.com.tw"}
           target="_blank" rel="noopener noreferrer"
           style={{ fontSize: 12, padding: "5px 12px", borderRadius: 999, background: isLowest ? "#e2231a" : "#f1f5f9", color: isLowest ? "#fff" : "#475569", textDecoration: "none", whiteSpace: "nowrap", fontWeight: 600 }}>
          購買
        </a>
      )}
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f5f6f8", color: "#1e293b", fontFamily: "'Noto Sans TC',system-ui,sans-serif" }}>
      {/* 頂部导航 */}
      <header style={{ background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", position: "sticky", top: 0, zIndex: 20 }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "10px 16px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div style={{ fontWeight: 800, fontSize: 19, whiteSpace: "nowrap", background: "linear-gradient(90deg,#2563eb,#0d9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            🖥️ 硬體比價
          </div>
          <div style={{ flex: 1, minWidth: 220, maxWidth: 460, position: "relative" }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 14 }}>🔍</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜尋型號或料號，例：5060ti 16g"
              style={{ width: "100%", boxSizing: "border-box", padding: "10px 14px 10px 36px", borderRadius: 999, border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: 14, outline: "none" }}
            />
          </div>
          <button
            onClick={() => setSortAsc(!sortAsc)}
            style={{ padding: "9px 16px", borderRadius: 999, border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", fontSize: 13, minHeight: 40, color: "#475569", fontWeight: 600 }}
          >
            {sortAsc ? "↑ 低→高" : "↓ 高→低"}
          </button>
        </div>
        {/* 品類 tabs */}
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 16px 10px", display: "flex", gap: 8, overflowX: "auto" }}>
          {TABS.map((c) => (
            <button
              key={c.key}
              onClick={() => setCat(c.key)}
              style={{
                padding: "7px 18px", borderRadius: 999, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", minHeight: 36, fontWeight: 600,
                border: cat === c.key ? "1px solid #1e293b" : "1px solid #e2e8f0",
                background: cat === c.key ? "#1e293b" : "#fff",
                color: cat === c.key ? "#fff" : "#64748b",
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </header>

      <main style={{ maxWidth: 1280, margin: "0 auto", padding: "18px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
          <h1 style={{ fontSize: 18, margin: 0, fontWeight: 700 }}>硬體比價</h1>
          <span style={{ fontSize: 13, color: "#94a3b8" }}>
            {loading ? "載入中…" : `${filtered.length.toLocaleString()} 款商品 ｜ 更新 2026-12-22`}
          </span>
        </div>

        {/* 商品卡片網格（購物站風格） */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(270px,1fr))", gap: 14 }}>
          {shown.map((g, i) => {
            const prices = [g.coolpc?.price, g.sinya?.price].filter((p): p is number => p != null);
            const lowest = prices.length ? Math.min(...prices) : null;
            const diff = g.coolpc && g.sinya ? g.coolpc.price - g.sinya.price : null;
            return (
              <div key={i} className="pcard" style={{ background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                {/* 圖片佔位區 */}
                <div style={{ height: 130, background: style.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, position: "relative" }}>
                  <span style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.25))" }}>{style.emoji}</span>
                  {lowest != null && (
                    <span style={{ position: "absolute", top: 8, left: 8, fontSize: 11, fontWeight: 700, background: "#e2231a", color: "#fff", borderRadius: 4, padding: "2px 8px" }}>最低價</span>
                  )}
                  {g.coolpc && !g.coolpc.in_stock && (
                    <span style={{ position: "absolute", top: 8, right: 8, fontSize: 11, fontWeight: 700, background: "#d97706", color: "#fff", borderRadius: 4, padding: "2px 8px" }}>缺貨</span>
                  )}
                </div>
                {/* 資訊區 */}
                <div style={{ padding: "10px 12px 12px" }}>
                  <div style={{ fontSize: 13, lineHeight: 1.45, height: 38, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", marginBottom: 6 }}>
                    {g.title}
                  </div>
                  {merchantRow("原價屋", g.coolpc, lowest != null && g.coolpc?.price === lowest)}
                  {merchantRow("欣亞", g.sinya, lowest != null && g.sinya?.price === lowest)}
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 11, color: "#94a3b8" }}>
                    <span>
                      {diff != null ? (diff === 0 ? "兩家同價" : `價差 ${diff > 0 ? "+" : ""}${diff.toLocaleString()}`) : "僅一家有報"}
                    </span>
                    <span>{(g.coolpc ?? g.sinya)?.updated ?? "—"}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p style={{ marginTop: 22, fontSize: 12, color: "#94a3b8", textAlign: "center" }}>
          價格以通路結帳為準 ｜ 來源：原價屋估價單、欣亞 gateway API ｜ 每 6 小時更新
        </p>
      </main>

      <style jsx global>{`
        .pcard { transition: transform .18s ease, box-shadow .18s ease; }
        .pcard:hover { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(0,0,0,0.12) !important; }
        @media (max-width: 640px) {
          header div { gap: 10px; }
        }
      `}</style>
    </div>
  );
}
