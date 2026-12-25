// Match reviewed configurations only. Parts can change across production lots.
const tom = "https://www.tomshardware.com/pc-components/ssds/";
const samples = [
  {
    cat: "ram",
    match: /KLEVV.*32GB.*16GB[*X×]2.*DDR56400.*CL32.*CRASVRGB/,
    maker: "SK hynix 海力士",
    type: "M-die",
    url: "https://www.tomshardware.com/pc-components/ram/klevv-cras-v-rgb-ddr5-6400-c32-2x16gb-review",
  },
  {
    cat: "ssd",
    match: /NV3SM(?:500G[B]?|[12]TB).*2230/,
    maker: "Kioxia 鎧俠",
    type: "QLC",
    cache: "HMB",
    url: tom + "kingston-nv3-2230-2tb-ssd-review",
  },
  {
    cat: "ssd",
    match: /MP600MINI[12]TB.*讀7000.*2230/,
    maker: "Kioxia 鎧俠",
    type: "TLC",
    cache: "HMB",
    url: tom + "corsair-mp600-mini-1tb-e27t-ssd-review",
  },
  {
    cat: "ssd",
    match: /MP700ELITE[12]TB/,
    maker: "Kioxia 鎧俠",
    type: "TLC",
    cache: "HMB",
    url: tom + "corsair-mp700-elite-ssd-review",
  },
  {
    cat: "ssd",
    match: /SN850X[124]TB/,
    maker: "WD / SanDisk",
    type: "TLC",
    cache: "有",
    url: "https://www.tomshardware.com/reviews/wd-black-sn850x-ssd-review-back-in-black",
  },
  {
    cat: "ram",
    match: /CRUCIALPRO超頻64GB.*32GB[*X×]2.*DDR56400.*CL40/,
    maker: "Micron 美光",
    type: "D-die",
    url: "https://hardware-helden.de/crucial-ddr5-pro-overclocking-64gb-6400mhz-im-test/",
  },
  {
    cat: "ram",
    match: /KLEVV.*32GB.*16GB[*X×]2.*DDR56000.*CL30.*CRASVRGB/,
    maker: "SK hynix 海力士",
    type: "A-die（推估）",
    url: "https://www.tech-critter.com/klevv-cras-v-rgb-ddr5-6000-32gb-cl30-overview/",
  },
];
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
export function memoryInfo(cat: string, s: string) {
  if (cat !== "ssd" && cat !== "ram") return null;
  const ssd = cat === "ssd";
  const key = s.toUpperCase().replace(/[\s-]/g, "");
  const ref = samples.find((r) => r.cat === cat && r.match.test(key));
  const maker = makers.find(([, m]) =>
    new RegExp(
      "(?:" +
        m.source +
        ")\\s*(?:(?:3D|TLC|QLC|[AMD]-?die)\\s*)?(?:顆粒|NAND|晶粒|[AMD]-?die)",
      "i",
    ).test(s),
  )?.[0];
  const kind = ssd
    ? s.match(/(?:TLC|QLC|MLC|SLC)(?!\s*(?:快取|cache))/i)?.[0]?.toUpperCase()
    : s.match(/[AMD]-die\b/i)?.[0];
  const stated = /DRAM[- ]?less|(?:無|不含|沒有)\s*(?:獨立)?\s*DRAM/i.test(s)
    ? "無"
    : /(?:有|含|配備|內建|搭載)\s*(?:獨立)?\s*DRAM|\d+\s*(?:GB|MB)\s*DRAM/i.test(
          s,
        )
      ? "有"
      : undefined;
  const sample =
    ref &&
    (!maker || ref.maker === maker) &&
    (!kind || ref.type.toLowerCase().startsWith(kind.toLowerCase())) &&
    (!stated || stated === (ref.cache === "HMB" ? "無" : ref.cache))
      ? ref
      : undefined;
  const hmb =
    ssd &&
    (sample?.cache === "HMB" || (stated === "無" && /支援\s*HMB/i.test(s)));
  const cache = ssd ? stated || (hmb ? "無" : sample?.cache) || unknown : "";
  const vendor = maker || sample?.maker || unknown;
  const type = kind || sample?.type || unknown;
  const summary = [
    (ssd ? "NAND " : "顆粒 ") + vendor,
    type !== unknown ? type : "",
    ssd ? "DRAM " + cache + (hmb ? "（HMB）" : "") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return { vendor, type, cache, summary, url: sample?.url };
}
