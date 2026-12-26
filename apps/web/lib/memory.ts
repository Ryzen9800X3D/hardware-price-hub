import { ramParts, ssdParts } from "./component-db";
const makers = [
  ["SK hynix 海力士", /(?:SK\s*)?Hynix|海力士/],
  ["Micron 美光", /Micron|美光/],
  ["Samsung 三星", /Samsung|三星/],
  ["Kioxia 鎧俠", /Kioxia|鎧俠/],
  ["長江存儲 YMTC", /YMTC|長江存儲/],
  ["南亞 Nanya", /南亞|Nanya/],
  ["長鑫 CXMT", /長鑫|CXMT/],
] as const;
export const unknown = "未確認";

export function memoryInfo(cat: string, name: string) {
  if (cat !== "ssd" && cat !== "ram") return null;
  const ssd = cat === "ssd";
  const s = name.normalize("NFKC").replace(/[{}]/g, " ");
  const key = s.toUpperCase().replace(/[\s-]/g, "");
  const notebook = /NB|SODIMM|筆電|AD[45]S\d|KVR\d+S/.test(key);
  const matched = (ssd ? ssdParts : ramParts).find(
    (p) => (ssd || !!p.notebook === notebook) && p.match.test(key),
  );
  const version = s.match(/ver\.?\s*(\d+\.\d+\.\d+)/i)?.[1];
  const ref =
    !ssd &&
    version &&
    matched?.note?.includes("ver.") &&
    !matched.note.includes("ver. " + version)
      ? undefined
      : matched;
  const maker = makers.find(([, m]) =>
    new RegExp(
      `(?:${m.source})\\s*(?:3D\\s*)?(?:[TQ]LC\\s*)?(?:顆粒|NAND|晶粒|[AMD]-?die)`,
      "i",
    ).test(s),
  )?.[0];
  const kind = ssd
    ? s.match(/(?:TLC|QLC|MLC|SLC)(?!\s*(?:快取|cache))/i)?.[0]?.toUpperCase()
    : s.match(/[AMD]-die\b/i)?.[0];
  const stated = /DRAM[- ]?less|(?:無|不含|沒有)\s*(?:獨立)?\s*DRAM/i.test(s)
    ? "無"
    : /(?:有|含|配備|內建|搭載)\s*(?:獨立)?\s*DRAM|\d+\s*(?:GB|MB)\s*DRAM|DRAM快取/i.test(
          s,
        )
      ? "有"
      : undefined;
  const notes: string[] = [];
  function resolve(label: string, listing?: string, source?: string) {
    if (
      listing &&
      source &&
      !source.toUpperCase().startsWith(listing.toUpperCase())
    ) {
      notes.push(`${label}在通路標為「${listing}」，參考資料為「${source}」。`);
      return "資料衝突";
    }
    return listing || source || unknown;
  }
  const vendor = resolve(
    "顆粒廠牌",
    maker,
    makers.find(([, pattern]) =>
      new RegExp(pattern, "i").test(ref?.vendor || ""),
    )?.[0] || ref?.vendor,
  );
  const type = resolve(ssd ? "NAND" : "顆粒版本", kind, ref?.type);
  const cache = ssd ? resolve("DRAM", stated, ref?.cache) : "";
  const hmb =
    cache === "無" && (ref?.hmb || /支援\s*HMB/i.test(s)) ? "支援" : "";
  const dramSize =
    cache === "有" ? ref?.sizes?.[key.match(/(\d+)TB/)?.[1] || ""] : undefined;
  if (ssd && (vendor === unknown || type === unknown))
    notes.push("缺少可核對的 NAND 廠牌或類型，請確認實際批次。");
  if (ref?.note) notes.push(ref.note);
  if (!ref)
    notes.push(
      ssd
        ? "依通路品名標示，缺少相符版本的規格證據。"
        : "缺少同規格顆粒證據，請核對實際料號與批次。",
    );
  else if (ref.level === "相容性驗證")
    notes.push("相容性清單只代表送測樣品，實際批次可能換料。");
  else if (ref.level !== "原廠規格")
    notes.push("實際用料可能隨批次或容量變更。");
  if (hmb) notes.push("HMB 使用主機記憶體，需主機支援。");
  const geometry = !ssd && key.match(/\((1024|2048)[*X×]8\)/)?.[1];
  const density = geometry
    ? (geometry === "1024" ? "8 Gb" : "16 Gb") + " ×8"
    : "";
  if (density) notes.push("顆粒密度與位寬依通路標示換算，非整條記憶體容量。");
  const summary = [
    density,
    !ssd && ref ? ref.level : "",
    (ssd ? "NAND " : "顆粒 ") + vendor,
    ssd && type === unknown ? "類型未確認" : type !== unknown ? type : "",
    ssd ? "DRAM " + (dramSize || cache) + (hmb ? "（HMB）" : "") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    vendor,
    density,
    type,
    cache,
    hmb,
    dramSize,
    summary,
    url: ref?.url,
    extra: ref?.extra,
    level: ref?.level,
    note: notes.join(""),
  };
}
