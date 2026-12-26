import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryInfo, unknown } from "./lib/memory";
const ssd = (name: string) => memoryInfo("ssd", name)!;
const ram = (name: string) => memoryInfo("ram", name)!;
test("獨立快取與 HMB 分開，容量對應型號", () => {
  assert.equal(ssd("三星｛990 PRO 2TB｝").dramSize, "2GB LPDDR4");
  assert.equal(ssd("9100 PRO 8TB").dramSize, "8GB LPDDR4X");
  assert.equal(ssd("990 EVO Plus 1TB").hmb, "支援");
  assert.equal(ssd("990 EVO 1TB").cache, unknown);
  assert.equal(ssd("DRAM-less").cache, "無");
  assert.equal(ssd("不含 DRAM 快取").cache, "無");
  assert.equal(ssd("SLC Cache").type, unknown);
  assert.equal(ssd("NV3500 512G").vendor, unknown);
  assert.equal(ssd("NV3SM 500G 2230").vendor, "Kioxia 鎧俠");
  assert.equal(ssd("NV3SM 500G 2280").vendor, unknown);
  assert.equal(ssd("致態小翼 S001 1TB").hmb, "");
});
test("衝突只影響該欄位", () => {
  const s = ssd("EXCERIA PRO G2 2TB QLC");
  assert.equal(s.type, "資料衝突");
  assert.match(s.note, /QLC.*TLC/);
  assert.equal(s.cache, "有");
  assert.equal(ssd("990 PRO 2TB DRAM-less").dramSize, undefined);
  assert.equal(ssd("致態小翼e7 1TB TLC").type, "資料衝突");
});
test("記憶體不可跨容量、時序、外型或由品牌推論", () => {
  const kit = "KLEVV 32GB(雙通道16GB*2) DDR5-6400/CL32 CRAS V RGB";
  assert.equal(ram(kit).type, "M-die");
  for (const other of [
    kit.replace("32GB", "64GB"),
    kit.replace("CL32", "CL30"),
    kit.replace("16GB*2", "32GB"),
    "NB " + kit,
    "Micron Crucial 16GB DDR5",
  ])
    assert.equal(ram(other).vendor, unknown);
  assert.equal(ram("Micron 顆粒").vendor, "Micron 美光");
  assert.equal(memoryInfo("gpu", "Samsung 顆粒"), null);
});
test("RAM 相容性清單保留批次與料號差異", () => {
  assert.equal(
    ram("金士頓 NB 32GB DDR4-3200｛KVR32S22D8/32｝").vendor,
    "多種用料",
  );
  assert.equal(ram("KVR56S46BS8-16").vendor, "多種用料");
  assert.equal(ram("AD5U560016G-S").type, "A-die");
  assert.equal(ram("AD5U560016G-S2").vendor, unknown);
  assert.equal(ram("AD5S560016G-S").vendor, "Micron 美光");
  assert.equal(ram("CMH32GX5M2E6000Z36 ver. 3.43.04").type, "D-die");
  assert.equal(ram("CMH32GX5M2E6000Z36 ver. 5.43.01").vendor, unknown);
  const kit = ram("金士頓 32GB(雙通16GB*2) DDR5-6000/CL30 FURY Beast 黑");
  assert.equal(kit.level, "同規格參考");
  assert.equal(kit.vendor, unknown);
  assert.equal(ram("UMAX 16GB DDR4-3200 (1024*8)").density, "8 Gb ×8");
  assert.equal(ram("UMAX 16GB DDR4-3200 (1024*8)").vendor, unknown);
});
test("限定 SSD 容量及 RAM 版本的額外查證", () => {
  assert.equal(ssd("Biwin NV7400 4TB").vendor, "Micron 美光");
  assert.equal(ssd("Biwin NV7400 1TB").vendor, unknown);
  assert.equal(ssd("Biwin M350 1TB").type, "QLC");
  assert.equal(ssd("Biwin M350 4TB").type, unknown);
  assert.equal(ssd("ADATA LEGEND 860 2TB").type, "QLC");
  assert.equal(ssd("ADATA LEGEND 860 500GB").type, unknown);
  const white = ram("KLEVV 64GB(32GB*2) DDR5 6000 CL30 CRAS V RGB 晶燦白");
  assert.equal(white.vendor, "SK hynix 海力士");
  assert.equal(white.type, unknown);
  assert.equal(ram("Crucial NB 64GB DDR5 5600/CL46").level, "同規格參考");
});
