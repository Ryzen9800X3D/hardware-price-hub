import snapshot from "./gaming.json";
export const cpuModes = {
  single: "單核",
  multi: "多核",
  igpu1080: "內顯 1080p",
  igpu720: "內顯 720p",
};
type CpuScores = Partial<Record<keyof typeof cpuModes | "gaming", number>>;
const cpu = new Map<string, CpuScores>(Object.entries(snapshot.cpu));
export function cpuScores(title: string) {
  return cpu.get(title.replace(/^(AMD|Intel) /, "")) ?? null;
}
export const reviewDates = snapshot.dates;
export function cpuLeader(key: keyof CpuScores) {
  return [...cpu].find(([, r]) => r[key] === 100)?.[0] ?? "榜首";
}
const gpu = new Map(Object.entries(snapshot.gpu));
type Game = {
  score: number;
  label: string;
  raster?: number[];
  rt?: number[];
  rasterPct?: number[];
  rtPct?: number[];
};
export function gaming(cat: string, title: string, gb: number): Game | null {
  if (cat === "cpu") {
    const score = cpuScores(title)?.gaming;
    return score ? { score, label: "1080p 遊戲指數 " + score + "%" } : null;
  }
  if (cat !== "gpu") return null;
  const hit = gpu.get(title.toUpperCase() + " " + gb + "GB");
  return hit
    ? {
        ...hit,
        score: hit.raster[1],
        label: "1440p 遊戲 " + hit.raster[1] + " FPS",
      }
    : null;
}
export const modes = {
  hd: { name: "1080p 遊戲", index: 0 },
  game: { name: "1440p 遊戲", index: 1 },
  "4k": { name: "4K 遊戲", index: 2 },
  rt: { name: "1440p 光追", index: 1 },
};
export function gameScore(game: Game | null, order: string) {
  if (!game) return 0;
  if (!game.raster) return game.score;
  if (order === "rt") return game.rt?.[1] || 0;
  return game.raster[modes[order as keyof typeof modes]?.index ?? 1];
}

import extra from "./cpu-reviews.json";
export const cpuReviews = { tpu: extra.tpu, cb: extra.cb };
export function otherReviews(title: string) {
  const name = title.replace(/^(AMD|Intel) /, "");
  const lookup = (table: Record<string, number>) => table[name];
  return {
    tpu: lookup(extra.tpu.scores),
    cb: lookup(extra.cb.scores),
    hub: extra.hub[name as keyof typeof extra.hub],
  };
}
