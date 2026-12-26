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
const reports: [RegExp, number, string, string, string?][] = [
  [
    /^微星PROA850PLPCIE5/,
    850,
    "Huntkey",
    "https://www.cybenetics.com/evaluations/psus/3060/cert/",
  ],
  [
    /^微星PROA1000PLPCIE5/,
    1000,
    "Huntkey",
    "https://www.cybenetics.com/ISO17025/psus/3058/",
  ],
  [
    /^微星MPGAI1300TSPCIE5/,
    1300,
    "CWT",
    "https://www.cybenetics.com/evaluations/psus/3119/cert/en/",
  ],
  [
    /^微星MPGAI1600TSPCIE5/,
    1600,
    "CWT",
    "https://www.cybenetics.com/evaluations/psus/3107/en/",
  ],
  [
    /^技嘉UD1600PMPG5/,
    1600,
    "Guangzhou Pansheng",
    "https://www.cybenetics.com/evaluations/psus/3305/cn/",
  ],
  [
    /^COUGARGEXPRO850W/,
    850,
    "XHY",
    "https://www.cybenetics.com/ISO17025/psus/2581/",
  ],
  [
    /^酷碼ELITEPLATINUM1300W/,
    1300,
    "XHY",
    "https://www.cybenetics.com/evaluations/psus/3405/en/",
  ],
  [
    /^保銳PLATIMAXII1200DF/,
    1200,
    "RSY",
    "https://www.cybenetics.com/evaluations/psus/2985/cert/ch/",
  ],
  [
    /^XPG(?:威剛)?COREREACTORIII750W.*金牌/,
    750,
    "CWT",
    "https://www.cybenetics.com/evaluations/psus/3475/cert/",
  ],
  [
    /^XPG(?:威剛)?COREREACTORIII850W.*金牌/,
    850,
    "CWT",
    "https://www.cybenetics.com/ISO17025/psus/3476/",
  ],
  [
    /^XPG(?:威剛)?COREREACTORIII1000W.*金牌/,
    1000,
    "CWT",
    "https://www.cybenetics.com/evaluations/psus/3477/en/",
  ],
  [
    /^曜越TOUGHPOWERGFA3650W.*ATX3\.0/,
    650,
    "HKC",
    "https://www.cybenetics.com/evaluations/psus/2261/",
  ],
  [
    /^曜越TOUGHPOWERGFA3750W.*ATX3\.0/,
    750,
    "HKC / CE-Link",
    "https://www.cybenetics.com/evaluations/psus/2256/cert/",
    "https://www.cybenetics.com/evaluations/psus/2527/cert/",
  ],
  [
    /^曜越TOUGHPOWERGFA3850W(?!雪白).*ATX3\.0/,
    850,
    "HKC / CE-Link",
    "https://www.cybenetics.com/ISO17025/psus/2252/",
    "https://www.cybenetics.com/evaluations/psus/3394/",
  ],
];
const extra: [RegExp, string, string, string?][] = [
  [
    /^COUGARATLAS550W銅牌/,
    "直出線",
    "https://www.autobuy.tw/3c/prod_402263_2120",
  ],
  [
    /^COUGARATLAS750W.*ATX3\.1/,
    "直出線",
    "https://www.pchot.com.tw/products/cougar-%E7%BE%8E%E6%B4%B2%E7%8D%85-atlas-atx31-750w-%E9%9B%BB%E6%BA%90%E4%BE%9B%E6%87%89%E5%99%A8-80plus-%E9%8A%85%E7%89%8C-pcie-51-%E5%85%A8%E6%A8%A1%E7%B5%84-%E9%8A%85%E7%89%8C%E9%9B%BB%E6%BA%90%E4%BE%9B%E6%87%89%E5%99%A8-%E9%9B%BB%E4%BE%9B",
  ],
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
  // SPL lists this platform as 2.x in its ATX column but explicitly names
  // the ATX 3.1 non-modular update in the model and platform fields.
  const mweUpdate =
    /^酷碼MWEGOLDV3(?:550|650)W/.test(text) &&
    atx === "3" &&
    text.includes("ATX3.1") &&
    moduleLabel === "直出線";
  const matches = rules.filter(
    (r) =>
      r.watts.includes(watts) &&
      r.pattern.test(text) &&
      (!atx ||
        r.atx === atx ||
        (mweUpdate && r.id === "3eb335137ced4878bf93a5c0b083986a")) &&
      (!moduleLabel || r.module === moduleLabel),
  );
  const match = matches.length === 1 ? matches[0] : null;
  const other = extra.find(([regex]) => regex.test(text));
  const modular = moduleLabel || match?.module || other?.[1] || "未確認";
  const tier = match?.tier || "未確認";
  const report =
    !match && (!moduleLabel || moduleLabel === "全模組")
      ? reports.find(([pattern, w]) => watts === w && pattern.test(text))
      : undefined;
  const oem = match?.oem || report?.[2] || other?.[3] || "未確認";
  const order = tiers.indexOf(tier);
  return {
    source: other?.[2],
    oemSource: report?.[3] || (other?.[3] ? other[2] : undefined),
    variantSource: report?.[4],
    manufacturerSource: mweUpdate
      ? text.includes("白")
        ? "https://www.coolermaster.com/en-global/products/mwe-gold-v3-atx-3-1-white-edition-non-modular-series.html"
        : "https://sfcc.coolermaster.com/en-global/products/mwe-gold-v3-atx-3-1-non-modular-series.html"
      : undefined,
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
