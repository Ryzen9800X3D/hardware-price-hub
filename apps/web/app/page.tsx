"use client";

import { useEffect, useMemo, useState } from "react";
import { perfIndex, cpValue } from "../lib/bench";

type Pt = [string, number];
type Prod = {
  id: string; cat: string; sub?: string; brand: string; name: string; spec: string;
  a: number | null; b: number | null; promo: number | null;
  trend: { a: Pt[]; b: Pt[] };
};

const CATS: Record<string, string> = {
  gpu: "顯示卡", cpu: "處理器", ram: "記憶體", ssd: "固態硬碟",
  mb: "主機板", psu: "電源供應器", case: "機殼", cooler: "散熱器",
  desktop: "套裝機", other: "其他",
};

// 子分類（大分類 → 子分類列表）
const SUBCATS: Record<string, { key: string; label: string }[]> = {
  gpu: [{ key: "nvidia", label: "NVIDIA" }, { key: "amd", label: "AMD" }, { key: "intel", label: "Intel Arc" }, { key: "pro", label: "專業繪圖卡" }],
  cpu: [{ key: "amd-ryzen", label: "AMD Ryzen" }, { key: "intel-core", label: "Intel Core" }, { key: "intel-ultra", label: "Core Ultra" }, { key: "xeon", label: "Xeon" }],
  mb: [{ key: "am5", label: "AMD AM5" }, { key: "am4", label: "AMD AM4" }, { key: "lga1851", label: "LGA1851" }, { key: "lga1700", label: "LGA1700" }],
  ram: [{ key: "ddr4", label: "DDR4" }, { key: "ddr5", label: "DDR5" }, { key: "sodimm", label: "SO-DIMM" }],
  ssd: [{ key: "nvme-gen4", label: "NVMe Gen4" }, { key: "nvme-gen5", label: "NVMe Gen5" }, { key: "sata", label: "SATA" }, { key: "external", label: "外接" }],
  psu: [{ key: "atx", label: "ATX" }, { key: "sfx", label: "SFX" }, { key: "sfxl", label: "SFX-L" }],
  case: [{ key: "atx", label: "ATX" }, { key: "matx", label: "M-ATX" }, { key: "itx", label: "ITX" }, { key: "full-tower", label: "全塔" }],
  cooler: [{ key: "air", label: "塔散／空冷" }, { key: "aio", label: "一體式水冷" }, { key: "fan", label: "機殼風扇" }],
  desktop: [{ key: "brand", label: "品牌桌機" }, { key: "diy", label: "DIY 套裝" }, { key: "mini", label: "Mini PC" }, { key: "aio", label: "AIO 主機" }],
};

// 熱門搜尋 → 自動切換分類
const SEARCH_CAT: Record<string, string> = {
  "RTX 5070": "gpu", "RX 9070": "gpu", "9800X3D": "cpu", "DDR5": "ram",
};

const PATHS: Record<string, string> = {
  heart: "M12 21 3 12C-3 4 7 0 12 6c5-6 15-2 9 6Z",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  moon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z",
  search: "M17 17l4 4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  gpu: "M2 4v16m0-14h20v12H2m7 0v2h6v-2M11 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0m8 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  cpu: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  ram: "M2 6h20v11H2zM5 10v3m4-3v3m5-3v3m5-3v3M5 17v2m4-2v2m6-2v2m4-2v2",
  ssd: "M2 15 5 5h14l3 10v4H2zM2 14h20m-4 2.5h.1m-4 0h.1",
  filter: "M3 6h4m4 0h10M3 18h4m4 0h10M3 12h10m4 0h4M7 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4Z",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2",
  trophy: "M6 3h12v5c0 9-12 9-12 0zM6 5H2c0 5 2 7 6 7m10-7h4c0 5-2 7-6 7M12 15v4m-5 2h10",
  up: "M2 18 9 11l4 4 9-11m-7 0h7v7",
  close: "M5 5l14 14M5 19 19 5",
  plus: "M12 5v14M5 12h14",
  check: "M4 12l5 5L20 6",
  compare: "M3 5h7v14H3zM14 5h7v14h-7z",
  arrow: "M4 12h16m-6-6 6 6-6 6",
};

function Icon({ n }: { n: string }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[n] || PATHS.filter} />
    </svg>
  );
}

const money = (n: number | null) => (n == null ? "缺貨" : "NT$" + n.toLocaleString("en-US"));
const bestOf = (p: Prod) => (p.a == null ? p.b : p.b == null ? p.a : Math.min(p.a, p.b));
const scoreOf = (p: Prod) => perfIndex(p.cat, p.name);
const cpOf = (p: Prod) => cpValue(scoreOf(p), bestOf(p));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");

const HUES = ["#323e55", "#626c82", "#243147", "#48566b", "#202b38"];
const ACCENTS = ["#4fabff", "#f65c35", "#e84247", "#ffae34", "#69d2c2"];

function Thumb({ p, idx }: { p: Prod; idx: number }) {
  const hue = HUES[idx % 5];
  const accent = ACCENTS[idx % 5];
  let shape: React.ReactNode = null;
  if (p.cat === "gpu") {
    const fans = /三風扇/.test(p.spec) ? 3 : 2;
    shape = (
      <>
        <path d="M5 15 12 10h71l5 4-6 3Z" fill="#889ab0" />
        <rect x="5" y="15" width="79" height="36" rx="3" fill={hue} />
        <path d="M84 16l5-2v32l-5 5Z" fill="#181e2c" />
        <path d="M7 18h19m26 29h28" stroke={accent} strokeWidth="3" />
        <path d="M15 52h33" stroke="#d9a759" strokeWidth="3" />
        {Array.from({ length: fans }, (_, i) => (
          <g key={i} transform={`translate(${5 + (79 / fans) * (i + 0.5)} 33) scale(${fans === 2 ? 1 : 0.78})`}>
            <circle r="15" fill="#111725" stroke="#9ca9ba" />
            {Array.from({ length: 9 }, (_, k) => (
              <path key={k} d="M0-3Q-8-8-3-13L3-13Q-2-8 2-4Z" fill="#596478" transform={`rotate(${40 * k})`} />
            ))}
            <circle r="4" fill={accent} />
          </g>
        ))}
      </>
    );
  } else if (p.cat === "cpu") {
    shape = (
      <>
        <rect x="21" y="4" width="51" height="51" rx="3" fill="#375d58" />
        <rect x="25" y="8" width="43" height="43" rx="4" stroke="#8397a9" fill="#c4cfd8" />
        <text x="46" y="32" textAnchor="middle" fill="#263e52" fontSize="11" fontWeight="bold">{p.brand}</text>
      </>
    );
  } else if (p.cat === "ram" || p.cat === "ssd") {
    shape = (
      <>
        <rect x="6" y="17" width="81" height="28" rx="3" fill={hue} />
        <path d="M8 18h76" stroke={accent} strokeWidth="4" />
        {Array.from({ length: 5 }, (_, i) => (
          <rect key={i} x={12 + i * 14} y="24" width="11" height="15" fill="#0e1523" />
        ))}
        <path d="M9 46h34m4 0h37" stroke="#dfb650" strokeWidth="3" />
      </>
    );
  } else {
    shape = (
      <>
        <rect x="10" y="14" width="74" height="32" rx="4" fill={hue} />
        <path d="M14 20h66" stroke={accent} strokeWidth="3" />
        <rect x="18" y="28" width="24" height="12" rx="2" fill="#0e1523" />
      </>
    );
  }
  return (
    <span className="thumb">
      <svg viewBox="0 0 94 60" aria-hidden="true"><g transform="rotate(-10 47 30)">{shape}</g></svg>
    </span>
  );
}

function Spark({ series }: { series: Pt[] }) {
  if (series.length < 2) return <span className="muted">—</span>;
  const vals = series.map((s) => s[1]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const color = vals[vals.length - 1] <= vals[0] ? "var(--ok)" : "#de7541";
  const pts = vals.map((v, i) => `${(i * (78 / (vals.length - 1))).toFixed(1)},${(23 - ((v - lo) * 19) / (hi - lo || 1)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 78 28" style={{ width: 78, height: 28 }}>
      <polygon fill={color} opacity=".08" points={`0,28 ${pts} 77.43,28`} />
      <polyline fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" points={pts} />
    </svg>
  );
}

function Chart({ trend }: { trend: { a: Pt[]; b: Pt[] } }) {
  const sets = [trend.a, trend.b];
  const vals = sets.flat().map((s) => s[1]);
  if (!vals.length) return <p className="muted">目前無可用紀錄</p>;
  const lo = Math.min(...vals) - 100;
  const hi = Math.max(...vals) + 100;
  const w = 620;
  const n = Math.max(...sets.map((s) => s.length));
  const x = (i: number) => 63 + i * ((w - 78) / Math.max(n - 1, 1));
  const y = (v: number) => 15 + 125 * ((hi - v) / (hi - lo));
  const ticks = [0, 1, 2, 3].map((i) => Math.round(lo + ((hi - lo) * i) / 3));
  const first = (trend.a.length ? trend.a : trend.b)[0];
  return (
    <>
      <svg viewBox={`0 0 ${w} 174`} className="plot" role="img" aria-label="近三十天單買價格">
        <g fontSize="12" fill="var(--sub)">
          {ticks.map((v, i) => (
            <g key={i}>
              <text x="54" textAnchor="end" y={y(v) + 4}>{v.toLocaleString("en-US")}</text>
              <path d={`M63 ${y(v)}H${w - 12}`} stroke="var(--border)" />
            </g>
          ))}
          {sets.map((set, k) =>
            set.length > 1 ? (
              <polyline key={k} fill="none" stroke={k ? "var(--ok)" : "var(--blue)"} strokeWidth="2.6"
                strokeDasharray={k ? "6 4" : undefined}
                points={set.map((s, i) => `${x(i)},${y(s[1])}`).join(" ")} />
            ) : null
          )}
          <text x="63" y="165">{first ? `${first[0]} 起` : "29 天前"}</text>
          <text x={x(Math.floor(n / 2))} y="165" textAnchor="middle">中間</text>
          <text x={x(n - 1)} y="165" textAnchor="end">今天</text>
        </g>
      </svg>
      <div className="flex muted">
        {trend.a.length ? <b style={{ color: "var(--blue)" }}>━ 原價屋</b> : null}
        {trend.b.length ? <b className="win">┄ 欣亞數位</b> : null}
        <span>區間最低 {money(Math.min(...vals))}</span>
      </div>
    </>
  );
}

export default function Home() {
  const [products, setProducts] = useState<Prod[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cat, setCatState] = useState("gpu");
  const [sub, setSub] = useState("");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("pop");
  const [brand, setBrand] = useState("");
  const [budget, setBudget] = useState("");
  const [stock, setStock] = useState("all");
  const [compare, setCompare] = useState<string[]>([]);
  const [fav, setFav] = useState<string[]>([]);
  const [build, setBuild] = useState<Record<string, string>>({});
  const [dark, setDark] = useState(false);
  const [mode, setMode] = useState<"price" | "rank">("price");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modal, setModal] = useState<{ t: string; id?: string } | null>(null);
  const [toast, setToast] = useState("");

  const [updatedAt, setUpdatedAt] = useState("");

  useEffect(() => {
    fetch("data/products.json")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d) => {
        const arr = Array.isArray(d) ? d : d.products;
        if (!Array.isArray(arr)) throw new Error("Invalid catalog");
        setProducts(arr);
        if (!Array.isArray(d) && d.updatedAt) setUpdatedAt(d.updatedAt);
        setLoading(false);
      })
      .catch(() => { setLoadFailed(true); setLoading(false); });
    try {
      setFav(JSON.parse(localStorage.getItem("rig.v1.fav") || "[]"));
      setBuild(JSON.parse(localStorage.getItem("rig.v1.build") || "{}"));
      setDark(JSON.parse(localStorage.getItem("rig.v1.dark") || "false"));
    } catch { /* noop */ }
  }, []);

  useEffect(() => { document.documentElement.dataset.mode = dark ? "dark" : "light"; }, [dark]);
  useEffect(() => { try { localStorage.setItem("rig.v1.fav", JSON.stringify(fav)); } catch { /* noop */ } }, [fav]);
  useEffect(() => { try { localStorage.setItem("rig.v1.build", JSON.stringify(build)); } catch { /* noop */ } }, [build]);
  useEffect(() => { try { localStorage.setItem("rig.v1.dark", JSON.stringify(dark)); } catch { /* noop */ } }, [dark]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2450);
    return () => clearTimeout(t);
  }, [toast]);

  const [visibleCount, setVisibleCount] = useState(60);
  useEffect(() => { setVisibleCount(60); }, [cat, sub, query, brand, budget, stock, order]);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const brands = useMemo(
    () => Array.from(new Set(products.filter((p) => cat === "all" || p.cat === cat).map((p) => p.brand))).sort(),
    [products, cat]
  );

  const rows = useMemo(() => {
    const qs = query.trim().split(/\s+/).filter(Boolean).map(norm);
    const bud = Number(budget);
    const list = products.filter((p) => {
      // 分類條件永遠生效（"all" = 全站搜尋）
      if (cat !== "all" && p.cat !== cat) return false;
      // 子分類条件（有選才篩）
      if (sub && p.sub !== sub) return false;
      if (qs.length) {
        const src = norm([p.brand, p.name, p.spec, CATS[p.cat]].join(" "));
        if (!qs.every((s) => src.includes(s))) return false;
      }
      if (brand && p.brand !== brand) return false;
      const b = bestOf(p);
      if (bud > 0 && !(b != null && b <= bud)) return false;
      if (stock === "both" && !(p.a && p.b)) return false;
      if (stock === "one" && !b) return false;
      return true;
    });
    const exact = new Set<Prod>();
    // 搜尋時精確符合排前面（query 為完整 token 而非子字串），再依價格排序
    if (qs.length) {
      const isExact = (p: Prod) => {
        const src = norm([p.brand, p.name, p.spec].join(" "));
        return qs.every((s) => {
          const idx = src.indexOf(s);
          if (idx === -1) return false;
          const after = src.slice(idx + s.length);
          return !/^[a-z0-9]/.test(after); // 後面不接英數字 → 完整型號
        });
      };
      for (const product of list) {
        if (isExact(product)) exact.add(product);
      }
    }
    list.sort((x, y) => {
      const priority = Number(exact.has(y)) - Number(exact.has(x));
      if (priority) return priority;
      const bx = bestOf(x), by = bestOf(y);
      const nx = bx == null ? 1 : 0, ny = by == null ? 1 : 0;
      if (nx !== ny) return nx - ny;
      if (order === "low") return (bx as number) - (by as number);
      if (order === "high") return (by as number) - (bx as number);
      return 0;
    });
    return list;
  }, [products, cat, sub, query, brand, budget, stock, order]);

  // CP 值排行：全站有評測指數且可單買的商品，依每千元效能降序取前 10 名
  const cpRank = useMemo(
    () =>
      products
        .map((p) => ({ p, cp: cpOf(p) }))
        .filter((x): x is { p: Prod; cp: number } => x.cp != null)
        .sort((a, b) => b.cp - a.cp)
        .slice(0, 10),
    [products]
  );

  // 排行模式下表格依每千元效能降序（無指數排最後）
  const displayRows = useMemo(() => {
    if (mode !== "rank") return rows;
    return [...rows].sort((a, b) => (cpOf(b) ?? -1) - (cpOf(a) ?? -1));
  }, [rows, mode]);

  const setCat = (k: string) => { setCatState(k); setSub(""); setCompare([]); setBrand(""); };
  const toggleFav = (id: string) => setFav((f) => (f.includes(id) ? f.filter((i) => i !== id) : f.concat(id)));
  const toggleCompare = (id: string) => {
    setCompare((c) => {
      if (c.includes(id)) return c.filter((i) => i !== id);
      if (c.length >= 4) { setToast("最多可比較四款商品"); return c; }
      return c.concat(id);
    });
  };
  const seriesOf = (p: Prod): Pt[] => (p.a != null ? p.trend.a : p.trend.b);

  const quoteBtn = (p: Prod, price: number | null) => {
    const low = price != null && price === bestOf(p);
    const sub = price == null ? "暫無報價" : !p.a || !p.b ? "僅此店有貨" : p.a === p.b ? "同價" : low ? "最低價" : "現貨";
    return (
      <button className={"quote " + (low ? "win" : price == null ? "na" : "")} onClick={() => setModal({ t: "detail", id: p.id })}>
        {price != null ? "$" + price.toLocaleString("en-US") : "缺貨"}
        <small>{sub}</small>
      </button>
    );
  };

  const productCell = (p: Prod, idx: number) => (
    <button className="product" onClick={() => setModal({ t: "detail", id: p.id })}>
      <Thumb p={p} idx={idx} />
      <span><strong>{p.brand} {p.name}</strong><small>{p.spec}</small></span>
    </button>
  );

  const compareRows = compare.map((id) => byId.get(id)!).filter(Boolean);
  const buildParts = Object.values(build).map((id) => byId.get(id)).filter((p): p is Prod => !!p);
  const sum = (f: (p: Prod) => number | null) =>
    buildParts.length && buildParts.every((p) => f(p) != null) ? buildParts.reduce((n, p) => n + (f(p) as number), 0) : null;

  return (
    <>
      <style jsx global>{`
        *{box-sizing:border-box}
        :root{--bg:#f5f7fb;--card:#fff;--ink:#152238;--sub:#607089;--border:#e1e7f0;--soft:#f6f8fc;--blue:#225de2;--tint:#eaf1ff;--ok:#008368;--mint:#e2f7f0;--amber:#a15c0d;--fade:#e8edf6;--shadow:0 3px 9px #203f7105}
        :root[data-mode=dark]{color-scheme:dark;--bg:#0e1420;--card:#172235;--ink:#eef4ff;--sub:#acbbd3;--border:#2b3a51;--soft:#1d2b40;--blue:#88b5ff;--tint:#233b64;--ok:#48debb;--mint:#103b37;--amber:#ffd58b;--fade:#2d3b55;--shadow:none}
        body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 "Segoe UI",Arial,"PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
        button,input,select{font:inherit;color:inherit}button,a,select{cursor:pointer}button{display:inline-flex;align-items:center;justify-content:center;gap:7px;background:none;border:none;padding:0;font-weight:600;transition:background .15s,color .15s}button:hover,a:hover{color:var(--blue)}button:disabled{cursor:default;opacity:.5}a{color:var(--blue);text-decoration:none}
        button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #5397ff;outline-offset:2px}svg{display:block;flex-shrink:0}
        h1,h2,h3,p{margin:0}h2{font-size:20px;letter-spacing:-.35px}h3{font-size:16px}
        .wrap{width:min(1240px,92%);margin:auto}
        .flex,.split,.tools,nav,.controls,.logo,.brandline,.tabs{display:flex;align-items:center;gap:12px}.split{justify-content:space-between}
        header{background:var(--card);border-bottom:1px solid var(--border)}
        header>.wrap{height:72px;gap:32px}
        .logo{font-size:25px;font-weight:850;letter-spacing:-1.15px;gap:8px}
        nav{gap:30px;height:100%;margin-right:auto}
        nav button{position:relative;color:var(--sub);height:100%;font-size:15px}
        nav button.active{color:var(--blue)}nav .active:after{content:"";height:3px;position:absolute;bottom:0;left:0;right:0;background:var(--blue);border-radius:3px}
        .tools{gap:17px}.tools button{white-space:nowrap}
        .ico{width:19px;height:19px;vertical-align:middle}.circle,.sq{height:36px;width:36px;border-radius:9px;color:var(--sub);flex-shrink:0}
        .circle:hover,.sq:hover,.marked{background:var(--tint);color:var(--blue)}
        .count{font-size:12px;border-radius:6px;background:var(--tint);color:var(--blue);padding:1px 7px}
        .divider{height:21px;width:1px;background:var(--border)}
        .hero{overflow:hidden;position:relative;border-radius:21px;background:radial-gradient(ellipse at 78% 77%,#1647ae,transparent 46%),linear-gradient(114deg,#0a1833 18%,#122a5b 70%,#0c1f42);color:white;margin:26px auto 24px;isolation:isolate}
        .hero:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;z-index:-2;background-image:radial-gradient(#78aaff4a 1px,transparent 1px);background-size:15px 15px;mask-image:linear-gradient(90deg,transparent 10%,black 85%);-webkit-mask-image:linear-gradient(90deg,transparent 10%,black 85%)}
        .heroText{width:62%;padding:33px 0 34px 4%}
        .brandline{color:#b9ceef;font-size:13px;letter-spacing:.7px;gap:10px}
        .pulse{background:#57e3c3;width:7px;height:7px;border-radius:50%;box-shadow:0 0 0 4px #54f4d21c}
        h1{font-size:clamp(28px,3vw,42px);line-height:1.32;letter-spacing:-.8px;margin:10px 0 20px;font-weight:800}
        h1 em{font-style:normal;color:#84bbff}
        .search{width:94%;background:white;border-radius:11px;display:flex;align-items:center;gap:12px;padding:6px 7px 6px 17px;color:#677893;box-shadow:0 5px 20px #07132925}
        .search input{border:0;padding:0;background:white;color:#132039;flex:1;font-size:15px;width:0;min-width:0;outline:0}
        .search:focus-within{box-shadow:0 0 0 3px #79aeff}.search input::placeholder{color:#79869c}
        .btn,.primary,select{min-height:38px;border:1px solid var(--border);border-radius:9px;background:var(--card);padding:7px 13px;white-space:nowrap}
        .btn:hover{background:var(--soft)}.primary{background:#245fe3;border-color:#245fe3;color:white}.primary:hover{color:white;background:#124bc6}.search .primary{min-width:77px;font-size:15px}
        .quick{display:flex;gap:16px;margin-top:14px;align-items:center;font-size:13px;color:#a9bee1}
        .quick button{font-weight:400;color:#e3edff}.quick button:hover{text-decoration:underline}
        .tabs{gap:8px;flex-wrap:wrap}.tabs button{padding:9px 16px;white-space:nowrap;background:var(--card);border:1px solid var(--border);border-radius:10px;color:var(--sub)}
        .tabs button:hover{color:var(--blue)}.tabs button.active{background:var(--tint);color:var(--blue);border-color:var(--blue)}
        .subtabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 0;padding:0 2px}
        .subchip{padding:5px 12px;font-size:13px;border:1px solid var(--border);border-radius:16px;background:var(--card);color:var(--sub);cursor:pointer}
        .subchip:hover{color:var(--blue);border-color:var(--blue)}
        .subchip.active{background:var(--blue);color:#fff;border-color:var(--blue)}
        .bar{margin-bottom:18px;flex-wrap:wrap}.controls{gap:8px;flex-wrap:wrap}select{font-size:14px;font-weight:500;max-width:100%}
        .grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:20px;align-items:start}
        .panel{background:var(--card);border:1px solid var(--border);border-radius:16px;overflow:hidden;box-shadow:var(--shadow)}
        .head{padding:20px 22px;flex-wrap:wrap}
        .muted,small{color:var(--sub);font-size:13px;font-weight:400}
        .link{color:var(--blue);font-size:13px}
        table{width:100%;border-collapse:collapse;text-align:left}
        th{background:var(--soft);font-size:13px;color:var(--sub);font-weight:500;padding:11px 8px}
        td{padding:17px 8px;border-top:1px solid var(--border)}
        th:first-child,td:first-child{padding-left:21px}th:last-child,td:last-child{padding-right:16px}
        tbody tr:hover{background:var(--soft)}
        .product{text-align:left;justify-content:flex-start;gap:13px;max-width:100%}
        .product strong{font-size:15px;letter-spacing:-.15px;line-height:1.45;display:block}
        .product small{margin-top:4px;display:block;font-size:12px}
        .thumb{width:68px;height:51px;display:grid;place-items:center;border-radius:9px;background:#f0f3f8;flex-shrink:0;overflow:hidden}
        .thumb svg{width:100%;height:auto}
        .quote{font-size:15px;font-weight:650;white-space:nowrap;letter-spacing:-.25px;flex-direction:column;gap:1px;align-items:flex-end}
        .money{text-align:right;width:14%}.quote small{font-size:11px;letter-spacing:.1px}.win,.win small{color:var(--ok)}.win small{font-weight:600}.na{font-weight:500;font-size:13px;color:var(--sub)}
        .tick{width:14%;text-align:center}
        .actions{width:95px;text-align:right;white-space:nowrap}.actions .sq{width:32px;height:34px}
        .heart{color:#e04d70}.heart svg{fill:currentColor}.heart:hover{color:#cd345e}
        aside{display:grid;gap:18px}.side{padding:20px}
        .side h3{display:flex;align-items:center;gap:9px;font-size:17px}
        .side h3 svg{color:var(--blue)}
        .note{border-top:1px solid var(--border);padding-top:13px;font-size:12px;color:var(--sub)}
        .callout{margin-top:12px;padding:14px;border-radius:10px;background:var(--tint);color:var(--blue);font-size:14px;line-height:1.7}
        .ranklist{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px}
        .rankitem{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:1px solid var(--border);border-radius:10px;background:var(--soft);cursor:pointer;text-align:left;font:inherit;color:inherit}
        .rankitem:hover{border-color:var(--blue)}
        .rankno{flex:none;width:24px;height:24px;border-radius:50%;background:var(--fade);color:var(--sub);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
        .rankno.first{background:var(--blue);color:#fff}
        .rankname{flex:1;min-width:0;display:grid;gap:2px}
        .rankname strong{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .rankname small{font-size:11px;color:var(--sub)}
        .rankcp{flex:none;font-size:15px;color:var(--ok)}
        .empty{padding:50px 18px;text-align:center;color:var(--sub)}
        .empty button{margin-top:15px}
        footer{color:var(--sub);font-size:12px;line-height:1.8;padding:24px 0 100px}
        [hidden]{display:none!important}
        #filters{display:flex;align-items:flex-end;gap:14px;margin-bottom:18px;flex-wrap:wrap;padding:15px 18px}
        #filters label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--sub)}
        #tray{position:fixed;width:min(630px,94%);bottom:20px;left:50%;transform:translateX(-50%);background:#112448;color:white;border-radius:15px;box-shadow:0 8px 40px #07163438;padding:12px 14px;z-index:3}
        #tray small{color:#c4d8f9}
        #tray .sq{color:white}#tray .sq:hover{background:#263d65}
        #overlay{position:fixed;top:0;right:0;bottom:0;left:0;background:#07162f82;z-index:6;display:grid;place-items:center;padding:16px;backdrop-filter:blur(3px)}
        #modal{width:min(760px,100%);min-width:0;max-height:91vh;overflow:auto;overscroll-behavior:contain}
        #modal .head{padding:14px 20px;position:sticky;top:0;background:var(--card);border-bottom:1px solid var(--border);z-index:2;flex-wrap:nowrap}
        #inside{padding:22px}
        #inside h3{margin:20px 0 10px}
        .offers{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}
        .offer{border:1px solid var(--border);border-radius:12px;padding:15px}
        .offer.best{border-color:var(--ok)}
        .offer strong{display:block;font-size:21px;margin:5px 0}
        .tag{font-size:12px;padding:2px 6px;border-radius:5px;background:var(--mint);color:var(--ok)}
        .plot{width:100%;height:auto;overflow:visible;margin:10px 0}
        .scroll{overflow:auto}
        #inside .block{display:flex;gap:14px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);padding:14px 0}
        #inside .block>span{flex:1}
        #toast{position:fixed;left:50%;top:20px;transform:translateX(-50%);padding:12px 20px;font-weight:600;max-width:92%;width:max-content;background:#102441;color:white;box-shadow:0 3px 28px #07163422;border-radius:11px;z-index:9}
        @media(max-width:990px){.grid{grid-template-columns:1fr}aside{grid-template-columns:1fr 1fr}.heroText{width:70%}.tabs button{padding:8px 10px}header>.wrap{gap:22px}nav{gap:20px}.tools{gap:10px}.quick{gap:10px}}
        @media(max-width:760px){.wrap{width:93%}header>.wrap{height:auto;flex-wrap:wrap;gap:0;padding-top:13px}.logo{font-size:22px}nav{order:3;width:100%;height:49px;justify-content:space-around}nav button{font-size:14px}.tools{gap:8px}.tools .divider{display:none}.hero{margin:16px 0;border-radius:15px}.heroText{width:100%;padding:22px}h1{font-size:26px;margin:10px 0 18px}h1 em{display:block}.search{width:100%}.quick{font-size:12px;gap:11px;flex-wrap:wrap}.brandline{font-size:11px;gap:7px}.bar{gap:12px;margin-bottom:12px}.tabs{width:100%;gap:6px;flex-wrap:nowrap;overflow-x:auto}.tabs button{flex:1;padding:9px 4px;font-size:13px}.controls{width:100%}.head{padding:15px}h2{font-size:18px}aside{grid-template-columns:1fr}.side{padding:18px}.tools .word{display:none}.search input{font-size:14px}.search{padding:5px 5px 5px 12px;gap:7px}.search .primary{min-width:58px}}
        @media(max-width:660px){
          #catalog,#catalog tbody{display:block}#catalog thead{display:none}
          #catalog tr{display:grid;grid-template-columns:1fr 1fr .9fr;gap:13px 6px;padding:15px;border-top:1px solid var(--border);position:relative}
          #catalog td{display:block;border:0;padding:0;width:auto;text-align:left}
          #catalog td:first-child{grid-column:1/-1;padding-right:68px}
          #catalog td.actions{position:absolute;top:16px;right:10px}
          #catalog td[data-label]:before{display:block;content:attr(data-label);font-size:12px;color:var(--sub);margin-bottom:4px}
          #catalog .quote{align-items:flex-start;font-size:15px}
          #catalog .tick{text-align:right}
          #catalog .actions .sq{height:40px;width:34px}
          #catalog .product strong{font-size:15px}#catalog .product small{font-size:11px}
          #catalog .thumb{width:56px}
          #inside{padding:15px}#overlay{padding:8px}.offer{padding:10px}.offer strong{font-size:17px}.offers{gap:8px}
        }
      `}</style>

      <header>
        <div className="wrap split">
          <button className="logo" onClick={() => { setMode("price"); setCat("gpu"); setQuery(""); }}>
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><path fill="#2465f4" d="M1 29 12 7h7L8 29zm10 0L22 7h7L18 29z" /><path fill="#53a4ff" d="m22 29 7-14 6 14z" /></svg>
            RigScope
          </button>
          <nav aria-label="主選單">
            <button className={mode === "price" ? "active" : ""} onClick={() => setMode("price")}>硬體比價</button>
            <button className={mode === "rank" ? "active" : ""} onClick={() => setMode("rank")}>效能排行</button>
            <button onClick={() => setModal({ t: "build" })}>裝機清單{Object.keys(build).length ? <span className="count">{Object.keys(build).length}</span> : null}</button>
          </nav>
          <div className="tools">
            <button onClick={() => setModal({ t: "fav" })}><Icon n="heart" /><span className="word">我的收藏</span>{fav.length ? <span className="count">{fav.length}</span> : null}</button>
            <span className="divider" />
            <button className="circle" onClick={() => setDark(!dark)} aria-label="切換深淺色"><Icon n={dark ? "sun" : "moon"} /></button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <div className="heroText">
            <div className="brandline"><span className="pulse" />原價屋 &nbsp;×&nbsp; 欣亞數位</div>
            <h1>比價格，<em>也比真效能。</em></h1>
            <form className="search" onSubmit={(e) => e.preventDefault()}>
              <Icon n="search" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋型號、品牌或規格…" aria-label="搜尋硬體" />
            </form>
            <div className="quick">
              <span>熱門搜尋</span>
              {["RTX 5070", "RX 9070", "9800X3D", "DDR5"].map((h) => (
                <button key={h} onClick={() => { setQuery(h); if (SEARCH_CAT[h]) setCat(SEARCH_CAT[h]); }}>{h}</button>
              ))}
            </div>
          </div>
        </section>

        <div className="split bar">
          <div className="tabs" aria-label="零件分類">
            <button className={cat === "all" ? "active" : ""} aria-pressed={cat === "all"} onClick={() => setCat("all")}>全站搜尋</button>
            {Object.keys(CATS).map((k) => (
              <button key={k} className={cat === k ? "active" : ""} aria-pressed={cat === k} onClick={() => setCat(k)}>
                {["gpu", "cpu", "ram", "ssd"].includes(k) ? <Icon n={k} /> : null}{CATS[k]}
              </button>
            ))}
          </div>
          <div className="controls">
            <button className="btn" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><Icon n="filter" />篩選</button>
            <select value={order} onChange={(e) => setOrder(e.target.value)} aria-label="排序方式">
              <option value="pop">熱門排序</option>
              <option value="low">價格由低至高</option>
              <option value="high">價格由高至低</option>
            </select>
          </div>
        </div>

        {/* 子分類 chips（有子分類的分類才顯示） */}
        {cat !== "all" && SUBCATS[cat] && (
          <div className="subtabs" aria-label="子分類">
            <button className={"subchip" + (sub === "" ? " active" : "")} onClick={() => setSub("")}>全部</button>
            {SUBCATS[cat].map((s) => (
              <button key={s.key} className={"subchip" + (sub === s.key ? " active" : "")} onClick={() => setSub(s.key)}>{s.label}</button>
            ))}
          </div>
        )}

        {filtersOpen && (
          <section className="panel" id="filters">
            <label>品牌<select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">全部品牌</option>{brands.map((b) => <option key={b}>{b}</option>)}</select></label>
            <label>單件預算上限（NT$）<input value={budget} onChange={(e) => setBudget(e.target.value)} type="number" min="0" placeholder="不限" style={{ width: 145, minHeight: 38, border: "1px solid var(--border)", borderRadius: 9, background: "var(--card)", padding: "7px 13px" }} /></label>
            <label>供貨狀態<select value={stock} onChange={(e) => setStock(e.target.value)}><option value="all">全部</option><option value="one">可單買</option><option value="both">兩家皆有貨</option></select></label>
            <button className="btn" onClick={() => { setBrand(""); setBudget(""); setStock("all"); }}>清除條件</button>
          </section>
        )}

        <div className="grid">
          <section className="panel">
            <div className="split head">
              <div className="flex">
                <h2>{query.trim() ? `搜尋「${query.trim()}」` : (cat === "all" ? "全站比價" : CATS[cat] + (mode === "rank" ? "排行" : "比價"))}</h2>
                <span className="muted" aria-live="polite">共 {rows.length} 款</span>
              </div>
              <button className="link" onClick={() => setModal({ t: "about" })}><Icon n="info" />比價規則</button>
            </div>
            <table id="catalog" aria-label="硬體價格及效能">
              <thead>
                <tr>
                  <th>商品型號</th>
                  <th className="money">{mode === "rank" ? "單買最低價" : "原價屋"}</th>
                  <th className="money">{mode === "rank" ? "效能指數" : "欣亞數位"}</th>
                  <th className="tick">{mode === "rank" ? "每千元效能" : "30 天走勢"}</th>
                  <th className="actions">比較 / 收藏</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="empty">載入中…</td></tr>
                ) : loadFailed ? (
                  <tr><td colSpan={5} className="empty">價格資料載入失敗 <button className="btn" onClick={() => location.reload()}>重新載入</button></td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={5} className="empty">沒有符合的商品<br /><button className="btn" onClick={() => { setQuery(""); setBrand(""); setBudget(""); setStock("all"); }}>清除搜尋與篩選</button></td></tr>
                ) : (
                  <>
                    {displayRows.slice(0, visibleCount).map((p, idx) => (
                      <tr key={p.id}>
                        <td>{productCell(p, idx)}</td>
                        {mode === "rank" ? (
                          <>
                            <td className="money" data-label="單買最低價">{bestOf(p) != null ? money(bestOf(p)) : "缺貨"}</td>
                            <td className="money" data-label="效能指數">{scoreOf(p) != null ? scoreOf(p)!.toLocaleString("en-US") : "—"}</td>
                            <td className="tick win" data-label="每千元效能">{cpOf(p) != null ? cpOf(p) : "—"}</td>
                          </>
                        ) : (
                          <>
                            <td className="money" data-label="原價屋">{quoteBtn(p, p.a)}</td>
                            <td className="money" data-label="欣亞數位">{quoteBtn(p, p.b)}</td>
                            <td className="tick" data-label="30 天走勢"><Spark series={seriesOf(p)} /></td>
                          </>
                        )}
                        <td className="actions">
                          <button className={"sq " + (compare.includes(p.id) ? "marked" : "")} title={compare.includes(p.id) ? "移出比較" : "加入比較"} onClick={() => toggleCompare(p.id)}><Icon n={compare.includes(p.id) ? "check" : "compare"} /></button>
                          <button className={"sq " + (fav.includes(p.id) ? "heart" : "")} title={fav.includes(p.id) ? "取消收藏" : "加入收藏"} onClick={() => toggleFav(p.id)}><Icon n="heart" /></button>
                        </td>
                      </tr>
                    ))}
                    {displayRows.length > visibleCount && (
                      <tr><td colSpan={5} style={{ textAlign: "center", padding: 20 }}>
                        <button className="btn" onClick={() => setVisibleCount(v => v + 60)}>載入更多（還有 {displayRows.length - visibleCount} 筆）</button>
                      </td></tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </section>

          <aside>
            <section className="panel side">
              <h3><Icon n="trophy" />CP 值排行</h3>
              {loading ? (
                <div className="callout">載入中…</div>
              ) : cpRank.length === 0 ? (
                <div className="callout">尚無具評測指數的商品。</div>
              ) : (
                <ol className="ranklist">
                  {cpRank.map(({ p, cp }, i) => (
                    <li key={p.id}>
                      <button className="rankitem" onClick={() => setModal({ t: "detail", id: p.id })}>
                        <span className={"rankno" + (i === 0 ? " first" : "")}>{i + 1}</span>
                        <span className="rankname"><strong>{p.brand} {p.name}</strong><small>{CATS[p.cat]}｜最低 {money(bestOf(p))}</small></span>
                        <b className="rankcp">{cp}</b>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              <div className="note">每 NT$1,000 可買到的效能分數，越高越好。指數來自公開評測數據（3DMark／Cinebench）。</div>
            </section>
            <section className="panel side">
              <h3><Icon n="up" />裝機清單</h3>
              <div className="callout">已選 {Object.keys(build).length} 類零件。</div>
              <button className="btn" style={{ marginTop: 12 }} onClick={() => setModal({ t: "build" })}>開啟清單</button>
              <div className="note">每類保留一件，僅計算已選零件。</div>
            </section>
          </aside>
        </div>

        <footer className="split">
          <span>RigScope ／ 資料來源：原價屋估價單、欣亞 gateway API<br />價格、庫存與走勢以通路結帳為準。{updatedAt ? `｜最後更新 ${updatedAt.replace("T", " ").replace("+08:00", "")} (TW)` : ""}</span>
          <button className="link" onClick={() => setModal({ t: "about" })}>資料與評分說明</button>
        </footer>
      </main>

      {compare.length > 0 && (
        <div id="tray" className="split">
          <div className="flex">
            <button className="sq" onClick={() => setCompare([])} aria-label="清除比較"><Icon n="close" /></button>
            <b>已選 {compare.length} / 4 款</b><small>同品類比較</small>
          </div>
          <button className="primary" disabled={compare.length < 2} onClick={() => setModal({ t: "compare" })}>{compare.length < 2 ? "再選一款" : "開始比較"}</button>
        </div>
      )}

      {modal && (
        <div id="overlay" onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <section role="dialog" aria-modal="true" className="panel" id="modal">
            <div className="split head">
              <h2>{modal.t === "detail" ? "商品詳情" : modal.t === "compare" ? `比較 ${compare.length} 款` : modal.t === "build" ? "裝機清單" : modal.t === "fav" ? "我的收藏" : "比價規則與資料說明"}</h2>
              <button className="sq" onClick={() => setModal(null)} aria-label="關閉"><Icon n="close" /></button>
            </div>
            <div id="inside">
              {modal.t === "detail" && (() => {
                const p = byId.get(modal.id!);
                if (!p) return null;
                const cards = ([["原價屋", p.a], ["欣亞數位", p.b]] as [string, number | null][]).map(([m, cost], i) => {
                  const low = cost != null && cost === bestOf(p);
                  return (
                    <div key={m} className={"offer " + (low ? "best" : "")}>
                      <div className="split"><b>{m}</b>{low ? <span className="tag">{p.a === p.b ? "同價" : p.a && p.b ? "最低價" : "可單買"}</span> : null}</div>
                      <strong>{money(cost)}</strong>
                      <small>{cost != null ? "含稅單買 · 現貨" : "暫無有效報價"}</small>
                      {i === 1 && p.promo ? <p style={{ color: "var(--amber)", fontSize: 12 }}>任搭參考 {money(p.promo)}，不計入最低價。</p> : null}
                    </div>
                  );
                });
                return (
                  <>
                    <div className="split">{productCell(p, 0)}<button className={"sq " + (fav.includes(p.id) ? "heart" : "")} onClick={() => toggleFav(p.id)}><Icon n="heart" /></button></div>
                    <div className="offers">{cards}</div>
                    <div className="flex">
                      <button className="primary" disabled={!bestOf(p)} onClick={() => { setBuild({ ...build, [p.cat]: p.id }); setModal({ t: "build" }); }}><Icon n="plus" />{build[p.cat] === p.id ? "已在裝機清單" : "加入裝機清單"}</button>
                      <button className="btn" onClick={() => { toggleCompare(p.id); setModal(null); }}><Icon n="compare" />{compare.includes(p.id) ? "移出比較" : "加入比較"}</button>
                    </div>
                    <h3>近 30 天單買走勢 <small>NT$</small></h3>
                    <Chart trend={p.trend} />
                  </>
                );
              })()}

              {modal.t === "compare" && compareRows.length > 0 && (() => {
                const a = compareRows[0];
                const rowsDef: [string, (p: Prod) => string][] = [
                  ["規格", (p) => p.spec],
                  ["原價屋", (p) => money(p.a)],
                  ["欣亞數位", (p) => money(p.b)],
                  ["最低價", (p) => money(bestOf(p))],
                  ["價差", (p) => (bestOf(p) == null || bestOf(a) == null ? "—" : (bestOf(p) > bestOf(a) ? "+" : "") + (bestOf(p) - bestOf(a)).toLocaleString("en-US") + " 元")],
                ];
                return (
                  <div className="scroll">
                    <table>
                      <thead><tr><th>比較項目</th>{compareRows.map((p, i) => <th key={p.id}>{i === 0 ? p.brand + " " + p.name : <button className="link" onClick={() => setCompare([p.id, ...compare.filter((c) => c !== p.id)])}>{p.brand} {p.name}</button>}</th>)}</tr></thead>
                      <tbody>
                        {rowsDef.map(([label, f]) => (
                          <tr key={label}><td>{label}</td>{compareRows.map((p) => <td key={p.id}>{f(p)}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {modal.t === "build" && (
                buildParts.length ? (
                  <>
                    {buildParts.map((p) => (
                      <div className="block" key={p.cat}>
                        <span>{productCell(p, 0)}</span>
                        <b>{money(bestOf(p))}</b>
                        <button className="sq" onClick={() => { const nb = { ...build }; delete nb[p.cat]; setBuild(nb); }} aria-label="移除零件"><Icon n="close" /></button>
                      </div>
                    ))}
                    <div className="callout">
                      <div className="split">原價屋小計<b>{money(sum((p) => p.a))}</b></div>
                      <div className="split">欣亞小計<b>{money(sum((p) => p.b))}</b></div>
                      <div className="split">跨店最低小計<b>{money(sum(bestOf))}</b></div>
                    </div>
                    <p className="muted" style={{ marginTop: 12 }}>未含運費，尚未檢查相容性。</p>
                  </>
                ) : (
                  <div className="empty">尚未加入零件。點選商品名稱後即可加入。</div>
                )
              )}

              {modal.t === "fav" && (
                fav.length ? fav.map((id) => { const p = byId.get(id); return p ? <div className="block" key={id}><span>{productCell(p, 0)}</span><button className={"sq heart"} onClick={() => toggleFav(id)}><Icon n="heart" /></button></div> : null }) : <div className="empty">點選愛心即可收藏商品。</div>
              )}

              {modal.t === "about" && (
                <>
                  <h3>最低價</h3>
                  <p>只比較原價屋與欣亞的單買現貨含稅價，任搭或缺貨不納入。走勢為每日最低價紀錄。</p>
                  <h3>效能與 CP 值</h3>
                  <p>顯示卡／處理器依公開評測數據換算評測指數（GPU＝3DMark Time Spy 圖形分、CPU＝Cinebench R23 多核心分）；每千元效能＝效能指數 × 1,000 ÷ 單買最低價。無對應型號者顯示「—」。</p>
                  <h3>資料來源</h3>
                  <p>原價屋估價單、欣亞 gateway API，每 6 小時更新。</p>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {toast && <div id="toast" role="status">{toast}</div>}
    </>
  );
}
