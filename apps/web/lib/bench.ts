// 評測指數對照表（依據公開評測數據之約值，供相對比較）
// GPU：3DMark Time Spy 圖形分數；CPU：Cinebench R23 多核心分數
// 型號 key 一律小寫、僅含 a-z0-9；比對時最長 key 優先（避免 rtx5070 誤匹配 rtx5070ti）

const GPU_SCORES: Record<string, number> = {
  // NVIDIA
  rtx5090: 36500,
  rtx4090: 28500,
  rtx5080: 25500,
  rtx4080super: 23500,
  rtx5070ti: 22000,
  rtx4070tisuper: 21000,
  rtx5070: 19000,
  rtx4070super: 18500,
  rtx4070: 17000,
  rtx3080: 16500,
  rtx4060ti: 13000,
  rtx5060ti: 14500,
  rtx3060ti: 11500,
  rtx4060: 11000,
  rtx5060: 11000,
  rtx3060: 9000,
  rtx5050: 9000,
  rtx3050: 7000,
  // AMD
  rx9070xt: 23000,
  rx9070: 20500,
  rx7900xtx: 21500,
  rx7900xt: 18000,
  rx7800xt: 17000,
  rx9060xt: 13500,
  rx7700xt: 15000,
  rx7650: 11000,
};

const CPU_SCORES: Record<string, number> = {
  // AMD Ryzen 9000/7000/5000 系列（Cinebench R23 多核心）
  "9950x3d": 33000,
  "9950x": 39000,
  "9900x": 24000,
  "9850x3d": 23500,
  "9800x3d": 23000,
  "9700x": 20000,
  "9600x": 16000,
  "7950x": 38000,
  "7900x": 29000,
  "7800x3d": 17000,
  "7700x": 19500,
  "7700": 19000,
  "7600x": 15000,
  "7600": 14500,
  "7500f": 14000,
  "5800x3d": 14500,
  "5700x3d": 13000,
  "5600": 11500,
  "3400g": 8000,
  "8600g": 13500,
  "8500g": 12000,
  // Intel Core Ultra（Arrow Lake）
  ultra9285k: 23500,
  ultra7265k: 20500,
  ultra7270k: 21000,
  ultra5245k: 16500,
  ultra5225: 14000,
  // Intel Core 14/13/12 代
  "14900k": 30000,
  "14700k": 26000,
  "14600k": 18000,
  "14400": 16000,
  "14100": 11000,
  "13900k": 29500,
  "13700k": 24500,
  "13600k": 18500,
  "13400": 15500,
  "12900k": 24000,
  "12700k": 21500,
  "12600k": 15000,
  "12400f": 12000,
  "12400": 12000,
};

const normModel = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// 依分類與品名回傳效能指數；無對應型號回傳 null
export function perfIndex(cat: string, name: string): number | null {
  const table = cat === "gpu" ? GPU_SCORES : cat === "cpu" ? CPU_SCORES : null;
  if (!table) return null;
  const n = normModel(name);
  if (!n) return null;
  const model =
    cat === "gpu"
      ? n
      : n.replace(/^(?:amd)?ryzen[3579]|^(?:intel)?core(?:i[3579])?/, "");
  return table[model] ?? null;
}

// 每千元效能＝效能指數 × 1,000 ÷ 最低價（無指數或無價格回傳 null）
export function cpValue(
  score: number | null,
  price: number | null,
): number | null {
  if (score == null || price == null || price <= 0) return null;
  return Math.round((score / price) * 1000);
}
