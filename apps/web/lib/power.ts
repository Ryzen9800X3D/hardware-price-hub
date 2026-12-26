import data from "./spl.json";

export const spl = "https://psutierlist.org/";
export const checkedPower = "2026-12-26";
export const tiers = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D+",
  "D",
  "D-",
  "E",
  "F",
  "未確認",
];
const rules = data.map((row) => ({
  ...row,
  pattern: new RegExp("^" + row.match),
}));
const sinya = "https://www.sinya.com.tw/prod/";
const extra: [RegExp, string, string, string?][] = [
  [
    /^振華BRONZEKINGII(?:400|500)W/,
    "直出線",
    "https://www.super-flower.com.tw/tw/products-detail/BKII/",
  ],
  [/^振華BRONZEKINGIIPLUS650W/, "直出線", sinya + "201667"],
  [/^海韻COREBC(?:650|750)/, "直出線", "https://seasonic.com/core-bc/"],
  [/^MONTECHGAMMA3650W/, "直出線", sinya + "224019"],
  [/^MONTECHGAMMA3750W/, "直出線", sinya + "224020"],
  [/^MONTECHGAMMA3850W/, "直出線", sinya + "224021"],
  [/^微星MAGA650BNLWHITE/, "直出線", sinya + "205402"],
  [/^技嘉P650GPG5/, "直出線", sinya + "226226"],
  [
    /^全漢CANNONPRO2500W/,
    "全模組",
    "https://www.fsplifestyle.com/en/product/CANNONPRO2500W_12V2X6.html",
  ],
  [
    /^酷碼VPLATINUM3000WWORKSTATION/,
    "全模組",
    "https://sfcc.coolermaster.com/en-us/products/v-platinum-3000-workstation.html",
  ],
  [
    /^振華LEADEXTITANIUM2800W/,
    "全模組",
    "https://www.cybenetics.com/ISO17025/psus/2778/",
    "Super Flower",
  ],
];
export function powerInfo(name: string, watts: number) {
  const text = name
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[{}\s-]/g, "");
  const moduleLabel = /非模組|直出|NONMODULAR|固定線/.test(text)
    ? "直出線"
    : /半模|SEMIMODULAR/.test(text)
      ? "半模組"
      : /全模|FULLYMODULAR/.test(text)
        ? "全模組"
        : "";
  const atx = text.match(/ATX([23])\./)?.[1];
  const matches = rules.filter(
    (r) =>
      r.watts.includes(watts) &&
      r.pattern.test(text) &&
      (!atx || r.atx === atx) &&
      (!moduleLabel || r.module === moduleLabel),
  );
  const match = matches.length === 1 ? matches[0] : null;
  const other = extra.find(([regex]) => regex.test(text));
  const modular = moduleLabel || match?.module || other?.[1] || "未確認";
  const tier = match?.tier || "未確認";
  const oem = match?.oem || other?.[3] || "未確認";
  const order = tiers.indexOf(tier);
  return {
    source: other?.[2],
    tier,
    oem,
    modular,
    order,
    match,
    moduleLabel,
    summary:
      (match ? "Tier " + tier : "Tier 未確認") +
      " · " +
      modular +
      " · 代工 " +
      oem,
  };
}
