import { powerInfo } from "./power";
import { diskMark } from "./disk";
import { memoryInfo } from "./memory";
import { lookup, boardMemory, cpValue } from "./bench";

export const categories = {
  cpu: [
    "CPU",
    "處理器",
    "CPU Mark",
    "每千元分數",
    "CPU Mark 衡量綜合運算效能，遊戲另列 X3D 選項。請先確認主機板腳位。",
  ],
  gpu: [
    "GPU",
    "顯示卡",
    "G3D Mark",
    "每千元分數",
    "比較相同預算下的圖形效能，再確認顯存、卡長與供電需求。",
  ],
  ssd: [
    "SSD",
    "固態硬碟",
    "Disk Rating",
    "每 GB 價格",
    "比較同容量的綜合跑分與每 GB 價格。讀寫速度採商家標示，購買前請確認插槽與尺寸。",
  ],
  ram: [
    "RAM",
    "記憶體",
    "傳輸速率",
    "每 GB 價格",
    "先選相容的 DDR 世代與尺寸，再比較總容量、傳輸速率與單價。",
  ],
  psu: [
    "POWER",
    "電源供應器",
    "額定功率",
    "每瓦價格",
    "先依顯卡與整機需求選瓦數，再確認接頭與尺寸。效率標示無法代表整體品質。",
  ],
};
export type Cat = keyof typeof categories;
type Raw = {
  id: string;
  cat: Cat;
  name: string;
  brand: string;
  a: number | null;
  b: number | null;
  trend: Record<"a" | "b", [string, number][]>;
};
export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const money = (n: number | null) => (n ? "NT$" + fmt(n) : "—");
export const norm = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
export function describe(p: Raw) {
  const s = p.name.normalize("NFKC").replace(/[{}]/g, " ").trim();
  const price = Math.min(p.a || Infinity, p.b || Infinity);
  const cap = s.match(/(\d+)\s*(T|G)B?(?![a-z])/i);
  const gb = cap ? +cap[1] * (cap[2].toUpperCase() === "T" ? 1000 : 1) : 0;
  let title = s.split(/[【/(]/)[0].trim(),
    group = "",
    spec = "",
    metric = 0,
    unit = "",
    amount = gb,
    image = 0;
  const { cat } = p;
  let board: ReturnType<typeof boardMemory> = null;
  if (cat === "cpu") {
    title =
      s.match(
        /(?:AMD\s*)?Ryzen\s*[3579]\s*\d{4}\w*|(?:Intel\s*)?Core\s*(?:Ultra\s*\d\s*\d+\w*(?: Plus)?|i\d-?\s*\d+\w*)/i,
      )?.[0] || title;
    title = title.replace(/Ryzen(\d)/i, "Ryzen $1");
    image = /Intel|Core/i.test(title) ? 1 : 0;
    group = image ? "Intel" : "AMD";
    spec = [
      s.match(/\d+核(?:\d+緒)?/)?.[0],
      s.match(/\d\.\d+GHz/i)?.[0],
      s.includes("無內顯") ? "無內顯" : s.includes("Tray") ? "散片" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (cat === "gpu") {
    image = 2;
    const chip =
      s.match(
        /(?:RTX|GTX|RX)\s*\d{4}(?:\s*(?:Ti Super|Ti|Super|XTX|XT LP|XT|GRE|D v2|D\b))?|Arc\s*[AB]\d{3}/i,
      )?.[0] || "";
    title = chip
      .replace(/([A-Z])(\d{4})/, "$1 $2")
      .replace(/(\d)([A-Z])/, "$1 $2");
    group = /^RX/i.test(chip) ? "AMD" : /^Arc/i.test(chip) ? "Intel" : "NVIDIA";
    amount = Number(s.match(/(\d{1,2})G(?:B|\b)/i)?.[1] || 0);
    if (!amount) {
      board = boardMemory(s);
      amount = board?.gb || 0;
    }
    spec = [
      s.split(/\s|RTX|RX|GTX/i)[0],
      amount ? amount + " GB" : "",
      s.match(/[\d.]+cm/i)?.[0],
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (cat === "ssd") {
    image = 3;
    group =
      s.match(/Gen\s*\d/i)?.[0] ||
      (/PCIe 4/i.test(s) ? "Gen4" : /SATA/i.test(s) ? "SATA" : "NVMe");
    metric = Number(s.match(/讀(?:取)?[: ]*(\d+)/)?.[1] || 0);
    const write = s.match(/寫(?:入)?[: ]*(\d+)/)?.[1];
    const speeds = metric
      ? "讀 " + fmt(metric) + (write ? " / 寫 " + fmt(+write) : "") + " MB/s"
      : "";
    title = title
      .replace("宏�痋aAcer", "Acer")
      .split(/Gen[345]|PCIe|讀/)[0]
      .trim();

    spec = [
      group,
      gb + " GB",
      speeds,
      s.match(/[QT]LC/i)?.[0],
      s.match(/22(?:30|42|80)/)?.[0],
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (cat === "ram") {
    image = 4;
    const speed = s.match(/(DDR[45])[- ]?(\d{4})/i);
    metric = Number(speed?.[2] || 0);
    unit = " MT/s";
    group =
      speed?.[1].toUpperCase() +
      (/\bNB\b|SO-?DIMM/i.test(s) ? " 筆電" : " 桌機");
    const pair = s.match(/(\d+)GB?\s*[*x×]\s*(\d)/i);
    if (pair) amount = +pair[1] * +pair[2];
    title =
      s.split(/\s|\d+G|DDR/i)[0] +
      " " +
      amount +
      "GB " +
      speed?.[1] +
      "-" +
      metric;
    spec = [
      group,
      pair ? pair[1] + "GB × " + pair[2] : "",
      s.match(/CL\d+/i)?.[0],
    ]
      .filter(Boolean)
      .join(" · ");
  } else {
    image = 5;
    amount = metric = Number(s.match(/(\d{3,4})\s*W/i)?.[1] || 0);
    unit = " W";
    group = metric + "W";
    spec = [
      s.match(/白金牌?|鈦金牌?|金牌|銀牌|銅牌|Gold|Bronze|Platinum/i)?.[0],
      s.match(/SFX-?L?|ATX\s*3\.\d/i)?.[0],
    ]
      .filter(Boolean)
      .join(" · ");
    title = title.split(/雙8|銅牌|金牌|全模/)[0].trim();
    if (!title.includes(group)) title += " " + group;
  }
  const power = cat === "psu" ? powerInfo(s, metric) : null;
  const memory = memoryInfo(cat, s);
  const bench = cat === "cpu" || cat === "gpu";
  const disk = cat === "ssd" ? diskMark(s, gb) : null;
  const benchmark = disk ?? (bench ? lookup(cat, title, amount) : null);
  if (bench || cat === "ssd") metric = benchmark?.score || 0;
  const value = bench
    ? cpValue(metric, price) || 0
    : amount
      ? price / amount
      : 0;
  const rank = value ? (bench ? value : 1 / value) : 0;
  return {
    ...p,
    price,
    title,
    group,
    spec,
    metric,
    unit,
    amount,
    image,
    bench,
    benchmark,
    disk,
    diskValue: disk ? cpValue(metric, price) : 0,
    board,
    rank,
    value,
    memory,
    power,
    search: norm(
      (power?.summary || "") +
        s +
        p.brand +
        title +
        spec +
        (memory?.summary || ""),
    ),
  };
}
export type Part = ReturnType<typeof describe>;
export function picks(cat: Cat, rows: Part[]) {
  const result: { p: Part; label: string; reason: string }[] = [];
  const used = new Set<string>();
  function pick(
    label: string,
    score: (p: Part) => number,
    reason: (p: Part) => string,
  ) {
    const p = rows
      .filter((p) => score(p) > 0 && !used.has(p.title))
      .sort((a, b) => score(b) - score(a) || a.price - b.price)[0];
    if (!p) return;
    used.add(p.title);
    result.push({ p, label, reason: reason(p) });
  }
  const low = (p: Part) => 1 / p.price;
  const fast = (p: Part) => p.metric;
  const value = (p: Part) => p.rank;
  const unit = (p: Part) => "每 GB 約 NT$" + fmt(p.value);
  if (cat === "cpu" || cat === "gpu") {
    const threshold = cat === "cpu" ? 6 : 8;
    const mainstream = (p: Part) =>
      cat === "cpu" ? Number(p.name.match(/(\d+)核/)?.[1]) : p.amount;
    pick(
      "主流性價比",
      (p) => (mainstream(p) >= threshold ? p.rank : 0),
      (p) =>
        threshold +
        (cat === "cpu" ? " 核" : " GB") +
        "以上，每千元 " +
        fmt(p.value) +
        " 分",
    );
    if (!result.length)
      pick("性價比首選", value, (p) => "每千元約 " + fmt(p.value) + " 分");
    if (cat === "cpu")
      pick(
        "遊戲取向",
        (p) => (/X3D/i.test(p.name) ? low(p) : 0),
        () => "優先挑選價格較低的 X3D",
      );
    else
      pick(
        "大顯存首選",
        (p) => (p.amount >= 16 ? low(p) : 0),
        (p) => p.amount + " GB 顯存，適合大型素材",
      );
    pick(
      cat === "cpu" ? "綜合效能首選" : "圖形效能首選",
      fast,
      (p) => categories[cat][2] + " " + fmt(p.metric),
    );
  } else if (cat === "psu") {
    const rated = (p: Part) =>
      p.power?.match && p.power.order < 6 ? 6 - p.power.order : 0;
    pick(
      "全模組首選",
      (p) => (p.power?.modular === "全模組" ? rated(p) : 0),
      (p) => "Tier " + p.power.tier + " · 可拆式線材",
    );
    pick(
      "千瓦級首選",
      (p) => (p.metric >= 1000 ? rated(p) : 0),
      (p) => p.metric + "W · Tier " + p.power.tier,
    );
    pick(
      "省預算",
      (p) => (rated(p) ? low(p) : 0),
      (p) => "Tier " + p.power.tier + " · " + p.power.modular,
    );
    if (!result.length)
      pick("最低報價", low, () => "僅比較價格，請確認完整規格");
    return result;
  } else {
    if (cat === "ssd") {
      pick(
        "綜合效能首選",
        (p) => (p.disk?.reference ? 0 : p.metric),
        (p) => "Disk Rating " + fmt(p.metric),
      );
      pick(
        "跑分性價比",
        (p) => (p.disk?.reference ? 0 : p.diskValue),
        (p) => "每千元 " + fmt(p.diskValue) + " 分",
      );
      pick("容量最划算", value, unit);
      if (result.length < 3)
        pick("1TB 入門", (p) => (p.amount === 1000 ? low(p) : 0), unit);
    } else {
      pick("容量最划算", value, unit);
      pick("高速記憶體", fast, (p) => fmt(p.metric) + p.unit + "，依商家標示");
      pick("32GB 入門", (p) => (p.amount === 32 ? low(p) : 0), unit);
    }
  }
  if (result.length < 3)
    pick("低價選擇", low, (p) => "單買價 " + money(p.price));
  return result;
}
