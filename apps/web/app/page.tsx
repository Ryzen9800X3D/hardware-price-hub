"use client";

import { gameScore, modes, cpuModes } from "../lib/gaming";
import { GameLine, GameResults, GameSource } from "./games";
import { spl, tiers, checkedPower } from "../lib/power";
import { diskList } from "../lib/disk";
import { checked, lists } from "../lib/bench";
import { useState, useMemo, useEffect, useRef } from "react";
import {
  Cpu,
  Gpu,
  HardDrive,
  MemoryStick,
  Zap,
  Heart,
  Search,
  Layers,
  Clock3,
  ArrowUpRight,
  Info,
  Trophy,
  Gamepad2,
  Rocket,
  Wallet,
  SlidersHorizontal,
  X,
  ChevronRight,
  ChartNoAxesColumn,
  ArrowDownWideNarrow,
  Bookmark,
  Check,
  Scale,
  Moon,
  Sun,
} from "lucide-react";
import {
  categories,
  Cat,
  Part,
  describe,
  withArcReferences,
  money,
  fmt,
  norm,
  picks,
} from "../lib/guide";
import "./style.css";

const icons = {
  cpu: Cpu,
  gpu: Gpu,
  ssd: HardDrive,
  ram: MemoryStick,
  psu: Zap,
};
const tabs = Object.keys(categories) as Cat[];
const metric = (p: Part) =>
  p.metric ? fmt(p.metric) + p.unit + (p.disk?.reference ? " 參考" : "") : "—";
const value = (p: Part) =>
  p.value ? (p.bench ? "" : "$") + fmt(p.value) : "—";
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
function Art({ p }: { p: Part }) {
  return (
    <span
      aria-hidden
      className="art"
      style={{
        backgroundImage: "url(" + base + "/parts.webp)",
        backgroundPosition:
          (p.image % 3) * 50 + "% " + Math.floor(p.image / 3) * 100 + "%",
      }}
    />
  );
}
function read(key: string) {
  try {
    const a = JSON.parse(localStorage.getItem("rig.v1." + key) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export default function Home() {
  const [all, setAll] = useState<Part[]>([]),
    [stamp, setStamp] = useState(""),
    [failure, fail] = useState(false);
  const [cat, setCat] = useState<Cat>("cpu"),
    [maker, setMaker] = useState(""),
    [sourceLevel, setSourceLevel] = useState(""),
    [hmb, setHmb] = useState(""),
    [cache, setCache] = useState(""),
    [kind, setKind] = useState(""),
    [group, setGroup] = useState(""),
    [budget, setBudget] = useState(""),
    [query, setQuery] = useState(""),
    [powerFilters, setPowerFilters] = useState({
      oem: "",
      modular: "",
      tier: "",
    }),
    [capacity, setCapacity] = useState(""),
    [order, sort] = useState("rank"),
    [limit, show] = useState(12);
  const [fav, save] = useState<string[]>([]),
    [compare, select] = useState<string[]>([]),
    [dark, theme] = useState(false);
  const [panel, open] = useState<"method" | "saved" | "compare" | Part | null>(
    null,
  );
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    fetch(base + "/data/products.json")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        const parts: Part[] = data.products
          .filter(
            (p: Part) =>
              tabs.includes(p.cat) &&
              (p.a || p.b || p.bundle?.a || p.bundle?.b),
          )
          .map(describe);
        if (!parts.length) throw Error();
        const catalog = withArcReferences(parts);
        setAll(catalog);
        setStamp(data.updatedAt.slice(0, 16).replace("T", " "));
        const existing = read("fav");
        save(
          catalog
            .filter(
              (p) =>
                existing.includes(p.id) ||
                p.aliases?.some((id) => existing.includes(id)),
            )
            .map((p) => p.id),
        );
      })
      .catch(() => fail(true));
    try {
      theme(localStorage.getItem("rig.v1.dark") === "true");
    } catch {}
  }, []);
  useEffect(() => {
    if (panel) modal.current?.showModal();
    else modal.current?.close();
  }, [panel]);
  const items = useMemo(() => all.filter((p) => p.cat === cat), [all, cat]);
  const groups = Array.from(new Set(items.map((p) => p.group))).sort((a, b) =>
    a.localeCompare(b, "zh-Hant", { numeric: true }),
  );
  const rows = useMemo(() => {
    const qs = query.split(/\s+/).map(norm);
    return items
      .filter(
        (p) =>
          (cat !== "psu" ||
            Object.entries(powerFilters).every(
              ([k, v]) => !v || p.power?.[k as keyof typeof powerFilters] === v,
            )) &&
          (!capacity || p.amount === Number(capacity)) &&
          (!maker || p.memory?.vendor === maker) &&
          (!sourceLevel || p.memory?.level === sourceLevel) &&
          (!hmb || p.memory?.hmb === hmb) &&
          (!cache || p.memory?.cache === cache) &&
          (!kind || p.memory?.type === kind) &&
          (!group || p.group === group) &&
          (!+budget || p.price <= +budget) &&
          qs.every((q) => p.search.includes(q)),
      )
      .sort(
        (a, b) =>
          (order === "tpu" || order === "cb"
            ? (b.reviews?.[order] || 0) - (a.reviews?.[order] || 0)
            : Object.hasOwn(cpuModes, order)
              ? (b.cpuScores?.[order as keyof typeof cpuModes] || 0) -
                (a.cpuScores?.[order as keyof typeof cpuModes] || 0)
              : Object.hasOwn(modes, order)
                ? gameScore(b.game, order) - gameScore(a.game, order)
                : order === "tier"
                  ? a.power.order - b.power.order
                  : order === "rank"
                    ? b.rank - a.rank
                    : order === "diskValue"
                      ? b.diskValue - a.diskValue
                      : order === "metric"
                        ? b.metric - a.metric
                        : 0) || a.price - b.price,
      );
  }, [
    items,
    powerFilters,
    group,
    budget,
    query,
    order,
    maker,
    sourceLevel,
    hmb,
    cache,
    kind,
    capacity,
  ]);
  const cards = useMemo(() => picks(cat, rows), [cat, rows]);
  const max = Math.max(...rows.map((p) => p.metric), 1);
  const [label, name, m, v, tip] = categories[cat];
  const reset = () => {
    setBudget("");
    setGroup("");
    setMaker("");
    setCapacity("");
    setPowerFilters({ oem: "", modular: "", tier: "" });
    setCache("");
    setSourceLevel("");
    setHmb("");
    setKind("");
    setQuery("");
    sort(cat === "psu" ? "tier" : "rank");
    show(12);
  };
  function heart(p: Part) {
    const on = fav.includes(p.id);
    return (
      <button
        className={"heart " + (on ? "on" : "")}
        aria-label={(on ? "取消收藏 " : "收藏 ") + p.title}
        aria-pressed={on}
        onClick={() => {
          const next = on ? fav.filter((i) => i !== p.id) : [...fav, p.id];
          save(next);
          try {
            localStorage.setItem("rig.v1.fav", JSON.stringify(next));
          } catch {}
        }}
      >
        <Heart fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  function toggle(p: Part) {
    const on = compare.includes(p.id);
    return (
      <button
        className={"tick " + (on ? "checked" : "")}
        aria-pressed={on}
        disabled={!on && compare.length >= 3}
        aria-label={"比較 " + p.title}
        onClick={() =>
          select(on ? compare.filter((id) => id !== p.id) : [...compare, p.id])
        }
      >
        {on && <Check />}
      </button>
    );
  }
  const selected = all.filter((p) => compare.includes(p.id));
  const saved = all.filter((p) => fav.includes(p.id));
  return (
    <div className={dark ? "site dark" : "site"}>
      <header>
        <div className="wrap bar">
          <div className="logo">
            <Layers />
            Rig<span>Scope</span>
          </div>
          <nav>
            {tabs.map((c) => {
              const Icon = icons[c];
              return (
                <button
                  key={c}
                  aria-pressed={cat === c}
                  onClick={() => {
                    if (cat !== c) {
                      setCat(c);
                      reset();
                      sort(c === "psu" ? "tier" : "rank");
                      select([]);
                    }
                  }}
                >
                  <Icon />
                  {categories[c][0]}
                </button>
              );
            })}
          </nav>
          <div className="actions">
            <button
              aria-label="切換深淺色"
              onClick={() => {
                theme(!dark);
                try {
                  localStorage.setItem("rig.v1.dark", String(!dark));
                } catch {}
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button onClick={() => open("saved")}>
              <Heart />
              收藏 <b>{fav.length}</b>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>
              {label} {name}
              <span>選購指南</span>
            </h1>
            <p>{tip}</p>
            {(cat === "cpu" || cat === "gpu" || cat === "ssd") && (
              <small className="benchsource">
                {cat === "gpu" ? "3DMark Steel Nomad DX12" : "PassMark " + m} ·{" "}
                {cat === "gpu" ? "2026-12-26～27" : checked} 查核 ·{" "}
                {rows.filter((p) => p.benchmark).length}/{rows.length}{" "}
                筆有分數　
                {cat === "ssd" && (
                  <>
                    含 {rows.filter((p) => p.disk?.reference).length}{" "}
                    筆版本或少量樣本參考　
                  </>
                )}
                {cat === "ssd" ? (
                  <a
                    href={diskList + "hdd-list/"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    SSD 來源 ↗
                  </a>
                ) : cat === "gpu" ? (
                  <a href={lists.gpu} target="_blank" rel="noreferrer">
                    UL 顯卡排行 ↗
                  </a>
                ) : (
                  <>
                    <a href={lists.amd} target="_blank" rel="noreferrer">
                      AMD ↗
                    </a>
                    　
                    <a href={lists.intel} target="_blank" rel="noreferrer">
                      Intel ↗
                    </a>
                  </>
                )}
              </small>
            )}
            {(cat === "cpu" || cat === "gpu") && (
              <GameSource cat={cat} rows={rows} />
            )}
          </div>
          <div className="stamp">
            <Clock3 />
            {failure ? "報價未載入" : stamp ? stamp + " 更新" : "讀取價格中"}
          </div>
        </div>
        <section className="filters">
          <label>
            <Search />
            <input
              type="search"
              aria-label="搜尋型號"
              placeholder={"搜尋 " + label + " 型號或規格"}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                show(12);
              }}
            />
          </label>
          <label>
            <SlidersHorizontal />
            <select
              aria-label="規格篩選"
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                show(12);
              }}
            >
              <option value="">
                全部
                {cat === "psu"
                  ? "瓦數"
                  : cat === "ssd"
                    ? "介面"
                    : cat === "ram"
                      ? "規格"
                      : "品牌"}
              </option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            <Wallet />
            <input
              type="number"
              min="1"
              inputMode="numeric"
              aria-label="預算上限"
              placeholder="預算上限 NT$"
              value={budget}
              onChange={(e) => {
                setBudget(+e.target.value < 0 ? "" : e.target.value);
                show(12);
              }}
            />
          </label>
          <button onClick={reset}>重設</button>
        </section>
        {cat === "psu" && (
          <section className="chips powerFilters">
            <div>
              {(["modular", "oem", "tier"] as const).map((k) => {
                const options = Array.from(
                  new Set(items.map((p) => p.power[k])),
                ).sort((a, b) =>
                  k === "tier"
                    ? tiers.indexOf(a) - tiers.indexOf(b)
                    : a === "未確認"
                      ? 1
                      : b === "未確認"
                        ? -1
                        : a.localeCompare(b),
                );
                const label = {
                  oem: "代工廠（OEM / ODM）",
                  modular: "線材模組",
                  tier: "SPL Tier 分級",
                }[k];
                return (
                  <label key={k}>
                    {label}
                    <select
                      aria-label={label}
                      value={powerFilters[k]}
                      onChange={(e) => {
                        setPowerFilters({
                          ...powerFilters,
                          [k]: e.target.value,
                        });
                        show(12);
                      }}
                    >
                      <option value="">全部</option>
                      {options.map((v) => (
                        <option key={v} value={v}>
                          {v}（{items.filter((p) => p.power[k] === v).length}）
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            <small>
              依{" "}
              <a href={spl} target="_blank" rel="noreferrer">
                SPL’s PSU Tier List ↗
              </a>{" "}
              · {checkedPower} 查核 · 篩選結果中{" "}
              {rows.filter((p) => p.power.match).length}/{rows.length}{" "}
              筆有分級，{rows.filter((p) => p.power.oem !== "未確認").length}{" "}
              筆有代工資料。未確認不代表低階。
              <a
                href={spl + "tiering-criteria"}
                target="_blank"
                rel="noreferrer"
              >
                分級標準 ↗
              </a>
            </small>
          </section>
        )}
        {(cat === "ssd" || cat === "ram") && (
          <section className="chips">
            <div>
              {cat === "ssd" && (
                <label>
                  容量
                  <select
                    value={capacity}
                    onChange={(e) => {
                      setCapacity(e.target.value);
                      show(12);
                    }}
                  >
                    <option value="">全部容量</option>
                    {Array.from(new Set(items.map((p) => p.amount)))
                      .filter(Boolean)
                      .sort((a, b) => a - b)
                      .map((gb) => (
                        <option key={gb} value={gb}>
                          {gb % 1000 === 0 ? gb / 1000 + " TB" : gb + " GB"}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {(
                [
                  {
                    field: "vendor",
                    label: cat === "ssd" ? "NAND 顆粒廠牌" : "記憶體顆粒廠牌",
                    val: maker,
                    set: setMaker,
                  },
                  {
                    field: "type",
                    label: cat === "ssd" ? "NAND 類型" : "顆粒版本",
                    val: kind,
                    set: setKind,
                  },
                  {
                    field: "level",
                    label: "顆粒資料來源",
                    val: sourceLevel,
                    set: setSourceLevel,
                  },
                  {
                    field: "cache",
                    label: "獨立 DRAM",
                    val: cache,
                    set: setCache,
                  },
                  {
                    field: "hmb",
                    label: "HMB 借用主記憶體",
                    val: hmb,
                    set: setHmb,
                  },
                ] as const
              ).map(({ field, label, val, set }) => {
                if (field === "level" && cat !== "ram") return null;
                if ((field === "cache" || field === "hmb") && cat === "ram")
                  return null;
                const values = Array.from(
                  new Set(items.map((p) => p.memory?.[field]).filter(Boolean)),
                ).sort((a, b) =>
                  a === "未確認" ? 1 : b === "未確認" ? -1 : a.localeCompare(b),
                );

                return (
                  <label key={field}>
                    {label}
                    <select
                      aria-label={label}
                      value={val}
                      onChange={(e) => {
                        set(e.target.value);
                        if (field === "cache" && e.target.value !== "無")
                          setHmb("");
                        if (field === "hmb" && e.target.value) setCache("");
                        show(12);
                      }}
                    >
                      <option value="">全部</option>
                      {values.map((v) => (
                        <option key={v} value={v}>
                          {v}（
                          {items.filter((p) => p.memory?.[field] === v).length}
                          ）
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            <small>
              目前 {rows.length} 筆中，
              {rows.filter((p) => p.memory?.url).length}{" "}
              筆附參考來源。顆粒可能隨批次變更。
              {cat === "ssd" && "HMB 借用系統記憶體，不算獨立 DRAM。"}
              {cat === "ram" && "同規格參考僅供核對料號，多種用料請確認批次。"}
              點選型號查看來源。
            </small>
          </section>
        )}
        {!stamp ? (
          <div className="empty">
            {failure ? (
              <button onClick={() => location.reload()}>
                無法載入價格，點此重試
              </button>
            ) : (
              "正在整理通路報價…"
            )}
          </div>
        ) : !rows.length ? (
          <div className="empty">
            目前沒有符合條件的商品。
            <button onClick={reset}>清除篩選</button>
          </div>
        ) : (
          <>
            {cards.length > 0 && (
              <>
                {" "}
                <div className="heading">
                  <h2>
                    <Zap fill="currentColor" />
                    精選推薦
                  </h2>
                  <button onClick={() => open("method")}>
                    <Info />
                    推薦依據
                  </button>
                </div>
                <div className="cards">
                  {cards.map(({ p, label, reason }, i) => {
                    const Icon = [
                      Trophy,
                      cat === "cpu" ? Gamepad2 : Zap,
                      Rocket,
                    ][i];
                    return (
                      <article key={p.id} className={"card tone" + i}>
                        <button className="view" onClick={() => open(p)}>
                          <Art p={p} />
                          <strong>
                            <Icon />
                            {label}
                          </strong>
                          <h3>{p.title}</h3>
                          <small>{p.spec}</small>
                          <GameLine p={p} order={order} />
                          {p.power && (
                            <small className="powerLine">
                              <b data-tier={p.power.tier[0]}>
                                Tier {p.power.tier}
                              </b>{" "}
                              {p.power.modular} · {p.power.oem}
                            </small>
                          )}
                          {p.memory && (
                            <small className="chipline">
                              {p.memory.summary}
                            </small>
                          )}
                          <p>{reason}</p>
                          <div className="cost">
                            {p.unavailable ? "暫無報價" : money(p.price)}{" "}
                            <span>
                              {p.unavailable
                                ? "未見現貨"
                                : p.bundleOnly
                                  ? "任搭價"
                                  : p.a === p.b
                                    ? "兩家同價"
                                    : p.price === p.a
                                      ? "原價屋"
                                      : "欣亞數位"}
                            </span>
                            <ArrowUpRight />
                          </div>
                        </button>
                        {heart(p)}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
            {rows.some((p) => p.unavailable) && (
              <p className="benchsource">
                未見現貨的 Intel Arc 仍可比較效能，無報價時不計性價比。
              </p>
            )}
            {rows.some((p) => p.bundleOnly) && (
              <p className="benchsource">
                標示「任搭」的 CPU
                須搭購，未計入單買推薦與每千元分數。點選型號查看通路報價。
              </p>
            )}
            <div className="heading">
              <h2>
                <ChartNoAxesColumn />
                {label} 排行榜 <small>{rows.length} 款</small>
              </h2>
              <label>
                <ArrowDownWideNarrow />
                <select
                  aria-label="排序"
                  value={order}
                  onChange={(e) => {
                    sort(e.target.value);
                    show(12);
                  }}
                >
                  {cat === "psu" && <option value="tier">Tier 高至低</option>}
                  <option value="rank">
                    {rows[0].bench ? "性價比優先" : v + "最低"}
                  </option>
                  {cat === "ssd" && (
                    <option value="diskValue">每千元跑分最高</option>
                  )}
                  {cat === "cpu" && (
                    <>
                      <option value="game">Tom’s 1080p 遊戲</option>
                      <option value="tpu">TechPowerUp 1080p</option>
                      <option value="cb">ComputerBase 720p</option>
                      {Object.entries(cpuModes).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}最高
                        </option>
                      ))}
                    </>
                  )}
                  {cat === "gpu" &&
                    Object.entries(modes).map(([key, mode]) => (
                      <option key={key} value={key}>
                        {mode.name}最高
                      </option>
                    ))}
                  <option value="metric">{m}最高</option>
                  <option value="price">價格最低</option>
                </select>
              </label>
            </div>
            <section className="list">
              <div className="row head">
                <span>比較</span>
                <span>產品型號</span>
                <span>{m}</span>
                <span>{v}</span>
                <span>原價屋</span>
                <span>欣亞數位</span>
                <span>最低價</span>
                <span />
              </div>
              {rows
                .slice(0, cat === "cpu" ? rows.length : limit)
                .map((p, i) => (
                  <div className="row" key={p.id}>
                    {toggle(p)}
                    <button className="product" onClick={() => open(p)}>
                      <span className="index">{i + 1}</span>
                      <Art p={p} />
                      <span>
                        {p.title}{" "}
                        {p.bundleOnly && <b className="chipline">僅任搭</b>}
                        <small>{p.spec}</small>
                        <GameLine p={p} order={order} />
                        {p.power && (
                          <small className="powerLine">
                            <b data-tier={p.power.tier[0]}>
                              Tier {p.power.tier}
                            </b>{" "}
                            {p.power.modular} · {p.power.oem}
                          </small>
                        )}
                        {p.memory && (
                          <small className="chipline">{p.memory.summary}</small>
                        )}
                      </span>
                    </button>
                    <div className="metric">
                      <small>{m} </small>
                      {metric(p)}
                      {p.disk && (
                        <small style={{ display: "block" }}>
                          每千元 {fmt(p.diskValue)} 分
                        </small>
                      )}
                      {p.metric > 0 && (
                        <div>
                          <i style={{ width: (p.metric / max) * 100 + "%" }} />
                        </div>
                      )}
                    </div>
                    <div className="unit">
                      <small>{v} </small>
                      {value(p)}
                    </div>
                    <span className="shop">
                      {p.bundleOnly && p.bundle.a
                        ? "任搭 " + money(p.bundle.a)
                        : money(p.a)}
                    </span>
                    <span className="shop">
                      {p.bundleOnly && p.bundle.b
                        ? "任搭 " + money(p.bundle.b)
                        : money(p.b)}
                    </span>
                    <button className="price" onClick={() => open(p)}>
                      {p.unavailable ? "暫無報價" : money(p.price)}
                      <small>
                        {p.unavailable
                          ? "未見現貨"
                          : p.bundleOnly
                            ? "任搭價"
                            : p.a === p.b
                              ? "兩家同價"
                              : p.price === p.a
                                ? "原價屋"
                                : "欣亞數位"}
                      </small>
                    </button>
                    {heart(p)}
                  </div>
                ))}
              {cat !== "cpu" && rows.length > limit && (
                <button className="more" onClick={() => show(limit + 24)}>
                  顯示更多商品（尚有 {rows.length - limit} 款）
                </button>
              )}
            </section>
          </>
        )}
        <footer>
          RigScope　·　商品圖為類別示意，價格以通路結帳為準。分數缺漏以「—」表示。
        </footer>
      </main>
      {compare.length > 0 && (
        <div className="dock">
          <Scale />
          已選 {compare.length} / 3{" "}
          <button onClick={() => select([])}>清空</button>
          <button disabled={compare.length < 2} onClick={() => open("compare")}>
            {compare.length < 2 ? "再選一款" : "開始比較"}
          </button>
        </div>
      )}
      <dialog
        ref={modal}
        onCancel={() => open(null)}
        onClick={(e) => {
          if (e.target === modal.current) open(null);
        }}
      >
        <section>
          <button
            className="close"
            aria-label="關閉"
            onClick={() => open(null)}
          >
            <X />
          </button>
          {panel === "method" ? (
            <>
              <h2>推薦依據</h2>
              <p>
                只從目前條件內有單買報價的商品挑選。依卡片順序排除已推薦的同名型號，同分時優先選低價。兩通路分開刊登的同款商品可能各列一筆。
              </p>
              <p>
                {cat === "cpu" || cat === "gpu"
                  ? "主流性價比限至少 6 核 CPU 或 8 GB 顯存 GPU，無符合跑分的選項時放寬門檻。排行榜則列出全部符合篩選的商品。CPU 採 PassMark CPU Mark，GPU 採 UL 3DMark Steel Nomad DX12 圖形分數中位數，兩者分開排名。每千元分數以跑分除以單買最低價，再乘 1,000。無對應分數者不參與跑分與性價比首選。樣本、驅動與測試平台會影響分數，無法直接換算遊戲幀率。"
                  : cat === "ssd"
                    ? "PassMark Disk Rating 是綜合儲存效能分數，越高越好。每千元跑分以分數乘 1,000 再除以單買價。標示參考的是同容量的其他或合併版本，或樣本較少的結果，僅供排序對照，不列入跑分首選。缺分仍可比較每 GB 價格。"
                    : cat === "psu"
                      ? "全模組、千瓦級與省預算推薦限 SPL A+ 至 B-。前兩項優先看分級，同級選低價，省預算選最低價。沒有符合的型號時僅顯示最低報價。Tier 為第三方評級，80 PLUS 是效率標示。"
                      : "每 GB 價格以最低單買價除以標示容量，1 TB 計 1,000 GB。高速款依商家標示的讀取速度或記憶體傳輸速率排序，未計入耐用度與延遲。"}
              </p>
              <p>
                {cat === "cpu"
                  ? "遊戲取向依 1080p 遊戲實測指數挑選，略過已推薦的型號與僅任搭商品。"
                  : cat === "gpu"
                    ? "大顯存款挑選標示至少 16 GB 的低價型號。"
                    : tip}
              </p>
            </>
          ) : panel === "saved" ? (
            <>
              <h2>
                <Bookmark />
                我的收藏
              </h2>
              {!saved.length && <p>點選商品旁的愛心，將喜歡的型號存到這裡。</p>}
              {saved.map((p) => (
                <div className="saved" key={p.id}>
                  <button onClick={() => open(p)}>
                    <Art p={p} />
                    {p.title}{" "}
                    <b>
                      {p.bundleOnly ? "任搭 " : ""}
                      {p.unavailable ? "暫無報價" : money(p.price)}
                    </b>
                    <ChevronRight />
                  </button>
                  {heart(p)}
                </div>
              ))}
            </>
          ) : panel === "compare" ? (
            <>
              <h2>規格比較</h2>
              <p>{tip}</p>
              {selected.map((p) => (
                <div className="comparison" key={p.id}>
                  <b>{p.title}</b>
                  <small>{p.name}</small>
                  {p.power && <p className="chipline">{p.power.summary}</p>}
                  {p.memory && <p className="chipline">{p.memory.summary}</p>}
                  <p>
                    {m} {metric(p)}　{v} {value(p)}
                  </p>
                  <GameResults p={p} />
                  <strong>{p.unavailable ? "暫無報價" : money(p.price)}</strong>
                  　
                  {p.unavailable
                    ? "未見現貨"
                    : p.bundleOnly
                      ? "任搭價"
                      : p.a === p.b
                        ? "兩家同價"
                        : p.price === p.a
                          ? "原價屋"
                          : "欣亞數位"}
                  　
                  {selected.some((x) => x.bundleOnly || x.unavailable)
                    ? null
                    : p.price === Math.min(...selected.map((x) => x.price))
                      ? "最低價"
                      : "多 " +
                        money(
                          p.price - Math.min(...selected.map((x) => x.price)),
                        )}
                </div>
              ))}
            </>
          ) : (
            panel && (
              <>
                <Art p={panel} />
                <h2>{panel.title}</h2>
                {panel.unavailable && (
                  <p>
                    原價屋、欣亞均未見現貨報價。此型號僅供效能比較，不列入購買推薦。
                  </p>
                )}
                {panel.listings ? (
                  <details>
                    <summary>
                      查看通路原始品名與報價（{panel.listings.length} 筆）
                    </summary>
                    {panel.listings.map((r) => (
                      <p key={r.id}>
                        {r.a && "原價屋 " + money(r.a)}{" "}
                        {r.b && "欣亞 " + money(r.b)}
                        {r.bundle?.a && "原價屋任搭 " + money(r.bundle.a)}
                        {r.bundle?.b && "欣亞任搭 " + money(r.bundle.b)}　
                        {r.name}
                      </p>
                    ))}
                  </details>
                ) : (
                  <p>{panel.name}</p>
                )}
                {(panel.bench || panel.cat === "ssd") && (
                  <p className="benchsource">
                    {panel.benchmark ? (
                      <>
                        <a
                          href={panel.benchmark.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {panel.cat === "gpu"
                            ? "3DMark Steel Nomad DX12"
                            : "PassMark"}{" "}
                          · {panel.benchmark.name} ↗
                        </a>
                        　
                        {panel.group === "Intel" && panel.cat === "gpu"
                          ? "2026-12-27"
                          : checked}{" "}
                        查核。
                        {panel.disk ? (
                          <>
                            {panel.disk.reference
                              ? "同容量參考值，可能合併版本或樣本數偏少。"
                              : "依型號與容量對照。"}
                            每千元 {fmt(panel.diskValue)} 分。{panel.spec}
                          </>
                        ) : panel.cat === "gpu" ? (
                          "UL 使用者提交的圖形分數中位數，依晶片與顯存版本對照。各廠板卡、散熱及外接頻寬會影響實際表現。"
                        ) : (
                          "處理器型號平均值。"
                        )}
                        {panel.board && (
                          <a
                            href={panel.board.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            顯存規格 ↗
                          </a>
                        )}
                      </>
                    ) : (
                      "尚無可核對的同型號跑分。"
                    )}
                  </p>
                )}
                {panel.power && (
                  <div className="memoryDetail">
                    <b>{panel.power.summary}</b>
                    <p>
                      線材依
                      {panel.power.moduleLabel ? (
                        "通路品名"
                      ) : panel.power.match ? (
                        " SPL 規格"
                      ) : panel.power.source ? (
                        <a
                          href={panel.power.source}
                          target="_blank"
                          rel="noreferrer"
                        >
                          型號規格 ↗
                        </a>
                      ) : (
                        "現有資料無法判定"
                      )}
                      。全模組可拆下全部電源線，半模組有部分固定線，直出線為固定式。
                    </p>
                    {panel.power.oemSource && (
                      <p>
                        <a
                          href={panel.power.oemSource}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Cybenetics 代工查證 ↗
                        </a>
                        {panel.power.variantSource && (
                          <>
                            {" "}
                            ·{" "}
                            <a
                              href={panel.power.variantSource}
                              target="_blank"
                              rel="noreferrer"
                            >
                              另一版本 ↗
                            </a>
                            　同型號有不同代工版本。
                          </>
                        )}
                        認證結果僅代表送測樣品，請核對實際料號與地區。
                      </p>
                    )}
                    {panel.power.manufacturerSource && (
                      <p>
                        SPL 的 ATX 欄位列為 2.x，型號與平台說明則標明更新至
                        3.1。此處依{" "}
                        <a
                          href={panel.power.manufacturerSource}
                          target="_blank"
                          rel="noreferrer"
                        >
                          原廠 ATX 3.1 規格 ↗
                        </a>{" "}
                        比對直出版本。
                      </p>
                    )}
                    {panel.power.match ? (
                      <p>
                        <a href={spl} target="_blank" rel="noreferrer">
                          SPL’s PSU Tier List ↗
                        </a>{" "}
                        · {checkedPower}
                        <br />
                        {panel.power.match.model} · {panel.metric}W<br />
                        代工廠依 SPL 的 ODM 欄位。購買前請核對實際版本。
                      </p>
                    ) : (
                      <p>無法核對此版本與瓦數的 SPL 紀錄，未採用相近款分級。</p>
                    )}
                  </div>
                )}
                {panel.memory && (
                  <div className="memoryDetail">
                    <b>{panel.memory.summary}</b>
                    <p>
                      {panel.memory.note}{" "}
                      {panel.memory.url && (
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          href={panel.memory.url}
                        >
                          {panel.memory.level} ↗
                        </a>
                      )}{" "}
                      {panel.memory.extra && (
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          href={panel.memory.extra}
                        >
                          補充來源 ↗
                        </a>
                      )}
                    </p>
                  </div>
                )}
                {panel.bundle && (
                  <>
                    <p>
                      <b>任搭價</b>　須搭配其他商品購買，條件以通路結帳為準。
                    </p>
                    <div className="detail">
                      <span>
                        原價屋 <b>{money(panel.bundle.a)}</b>
                      </span>
                      <span>
                        欣亞數位 <b>{money(panel.bundle.b)}</b>
                      </span>
                    </div>
                  </>
                )}
                {!panel.unavailable && !panel.bundleOnly && (
                  <div className="detail">
                    <span>
                      原價屋 <b>{money(panel.a)}</b>
                    </span>
                    <span>
                      欣亞數位 <b>{money(panel.b)}</b>
                    </span>
                  </div>
                )}
                <p>
                  {categories[panel.cat][2]}　{metric(panel)}　 ·　{" "}
                  {categories[panel.cat][3]}　{value(panel)}
                </p>
                <GameResults p={panel} />
                <p>{categories[panel.cat][4]}</p>
                {!panel.unavailable && !panel.bundleOnly && (
                  <details>
                    <summary>查看每日最低價紀錄</summary>
                    {Array.from(
                      new Set(
                        [...panel.trend.a, ...panel.trend.b].map((t) => t[0]),
                      ),
                    )
                      .sort()
                      .reverse()
                      .map((date) => (
                        <p key={date}>
                          {date}　原價屋{" "}
                          {money(panel.trend.a.find((t) => t[0] === date)?.[1])}
                          　欣亞{" "}
                          {money(panel.trend.b.find((t) => t[0] === date)?.[1])}
                        </p>
                      ))}
                  </details>
                )}
                <div className="saved">
                  {heart(panel)}
                  {fav.includes(panel.id) ? "已收藏" : "加入收藏"}
                </div>
              </>
            )
          )}
        </section>
      </dialog>
    </div>
  );
}
