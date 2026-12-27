import steelNomad from "./steel-nomad.json";
import snapshot from "./passmark.json";

export const checked = "2026-12-26";
export const lists = {
  amd: "https://www.cpubenchmark.net/cpu-list/amd",
  intel: "https://www.cpubenchmark.net/cpu-list/",
  gpu: "https://benchmarks.ul.com/compare/best-gpus",
};
const key = (name: string) =>
  name
    .toLowerCase()
    .replace(/^(amd|intel) /, "")
    .replace(/[^a-z0-9]/g, "");
const scores = new Map(
  Object.entries(snapshot).map(([name, score]) => [key(name), { name, score }]),
);

export const arcModels = steelNomad.filter((row) =>
  row.name.startsWith("Intel Arc "),
);
const graphics = new Map(
  steelNomad.map((row) => {
    const model = row.name
      .replace(/^(NVIDIA GeForce |AMD Radeon |Intel )/, "")
      .replace(/ [0-9]+ GB$/, "");
    return [
      key(model) + ":" + row.gb,
      {
        name: row.gb
          ? model + " " + row.gb + " GB"
          : model + "（UL 未分顯存版本）",
        score: row.score,
        url:
          "https://benchmarks.ul.com/hardware/gpu/" +
          row.name.replace(/ /g, "+") +
          "/review",
      },
    ];
  }),
);

export function lookup(cat: string, title: string, gb: number) {
  const k = key(title);
  if (cat === "gpu")
    return (
      graphics.get(
        k + ":" + (k === "arca770" && [8, 16].includes(gb) ? 0 : gb),
      ) ?? null
    );
  if (cat !== "cpu" || !/^(ryzen|core)/.test(k)) return null;
  const hit = scores.get(k);
  if (!hit) return null;
  const url = k.startsWith("ryzen") ? lists.amd : lists.intel;
  return { ...hit, url: url + "#:~:text=" + encodeURIComponent(hit.name) };
}

// Retail titles sometimes omit VRAM. Only fill exact identified board variants.
export function boardMemory(s: string) {
  if (/RTX\s*3050/i.test(s) && /1777MHz/i.test(s)) {
    if (/INNO3D.*TWIN X2/i.test(s))
      return {
        gb: 8,
        url: "https://www.inno3d.com/product/inno3d-geforce-rtx-3050-twin-x2",
      };
    if (/ZOTAC.*ECO SOLO/i.test(s))
      return {
        gb: 8,
        url: "https://www.zotac.com/download/mediadrivers/External/GraphicsCard/3050/Brochure/ZT-A30500R-10L-brochure.pdf",
      };
  }
  if (/AORUS RTX5060Ti AI BOX/i.test(s))
    return {
      gb: 16,
      url: "https://www.gigabyte.com/Graphics-Card/GV-N506TIXEB-16GD/sp?lan=en",
    };
  const model = s.match(
    /^(?:ZOTAC|INNO3D)\s+RTX\s*(5050|5060|5070)(?!\s*TI|\d)/i,
  )?.[1];
  if (model)
    return {
      gb: model === "5070" ? 12 : 8,
      url:
        "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-" +
        model +
        (model === "5050" ? "/" : "-family/"),
    };
  return null;
}

// 每千元效能＝效能指數 × 1,000 ÷ 最低價（無指數或無價格回傳 null）
export function cpValue(
  score: number | null,
  price: number | null,
): number | null {
  if (score == null || price == null || price <= 0) return null;
  return Math.round((score / price) * 1000);
}
