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
