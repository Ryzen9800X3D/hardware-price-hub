import assert from "node:assert/strict";
import { lookup, cpValue } from "./lib/bench";
import { describe } from "./lib/guide";

assert.equal(lookup("gpu", "RTX 5060 Ti", 8)?.score, 3592);
assert.deepEqual(lookup("gpu", "RTX 5060 Ti", 16), {
  name: "RTX 5060 Ti 16 GB",
  score: 3622,
  url: "https://benchmarks.ul.com/hardware/gpu/NVIDIA+GeForce+RTX+5060+Ti+16+GB/review",
});
assert.equal(lookup("gpu", "RX 9070 XT", 12), null);
assert.equal(lookup("gpu", "RX 9070 XT", 16)?.score, 7273);
for (const model of ["RTX 3050", "RTX 5060 Ti", "RX 9060 XT"]) {
  assert.equal(lookup("gpu", model, 0), null);
  assert.notEqual(
    lookup("gpu", model, 8)?.score,
    lookup("gpu", model, model === "RTX 3050" ? 6 : 16)?.score,
  );
}
assert.equal(lookup("gpu", "RTX 5060 Ti", 12), null);
assert.equal(lookup("cpu", "AMD Ryzen 9 9950X3D3", 0), null);
assert.equal(
  lookup("cpu", "Intel Core Ultra 5 250KF Plus", 0)?.name,
  "Intel Core Ultra 5 250KF Plus",
);
assert.equal(cpValue(20000, 5000), 4000);
assert.equal(cpValue(null, 5000), null);
for (const file of process.argv.slice(2)) {
  const products = JSON.parse(
    require("node:fs").readFileSync(file, "utf8"),
  ).products;
  for (const p of products)
    if (["cpu", "gpu"].includes(p.cat))
      assert.ok(describe(p).benchmark, p.name);
}
import { diskMark } from "./lib/disk";
assert.equal(diskMark("NV3SM 1TB", 1000)?.name, "KINGSTON SNV3SM31T0");
assert.equal(diskMark("NV3 1TB", 1000)?.name, "KINGSTON NV3 1TB SSD");
assert.equal(diskMark("Ti600s 1024G", 1024), null);
assert.equal(diskMark("TiPlus 9100 4TB", 4000), null);
assert.equal(diskMark("LEGEND 900 PRO 1TB", 1000), null);
assert.equal(diskMark("M470PRO 1TB", 1000)?.name, "MSI M470 PRO 1TB");
assert.equal(diskMark("Ti600 4TB", 4000)?.reference, true);
assert.equal(diskMark("T710 1TB 含散熱片", 1000)?.reference, true);
assert.notEqual(
  diskMark("9100 PRO 2TB 含散熱片", 2000)?.score,
  diskMark("9100 PRO 2TB", 2000)?.score,
);

const sample = (cat: "gpu" | "ssd" | "ram" | "psu", name: string) =>
  describe({
    cat,
    name,
    brand: "",
    id: "test",
    a: 2000,
    b: null,
    trend: { a: [], b: [] },
  });
assert.equal(sample("gpu", "ZOTAC RTX5070 Twin Edge OC").amount, 12);
assert.equal(sample("gpu", "ZOTAC RTX5060 Ti OC").amount, 0);
assert.equal(sample("ssd", "三星｛9100 PRO 1TB｝/PCIe 5.0").group, "Gen5");
assert.match(
  sample("ssd", "三星｛990 PRO 2TB｝含散熱片/Gen4").title,
  /含散熱片/,
);
assert.notEqual(
  sample("psu", "｛SAMA P1000(1000W) 黑｝金牌").title,
  sample("psu", "｛SAMA P1000(1000W) 白｝金牌").title,
);
assert.notEqual(
  sample("ram", "KLEVV 32GB DDR5-6000 CL30 CRAS V").title,
  sample("ram", "KLEVV 32GB DDR5-6000 CL30 BOLT V").title,
);
import { picks } from "./lib/guide";
const conditional = describe({
  id: "bundle",
  name: "AMD Ryzen 7 9800X3D【8核/16緒】4.7G",
  brand: "AMD",
  cat: "cpu",
  a: null,
  b: null,
  bundle: { a: 14950, b: null },
  trend: { a: [], b: [] },
});
assert.equal(conditional.title, "AMD Ryzen 7 9800X3D");
assert.equal(conditional.price, 14950);
assert.equal(conditional.rank, 0);
assert.ok(conditional.benchmark);
assert.deepEqual(picks("cpu", [conditional]), []);
const single = describe({ ...conditional, b: 16150 });
assert.equal(single.price, 16150);
assert.equal(single.bundleOnly, false);
assert.ok(single.rank > 0);
import reviews from "./lib/gaming.json";
import { gaming, gameScore } from "./lib/gaming";
assert.equal(
  gaming("cpu", "AMD Ryzen 7 9800X3D", 0)?.score,
  reviews.cpu["Ryzen 7 9800X3D"].gaming,
);
assert.equal(gaming("cpu", "AMD Ryzen 9 9950X3D99", 0), null);
assert.equal(gaming("gpu", "RTX 5060 Ti", 0), null);
assert.equal(
  gameScore(gaming("gpu", "RTX 5060 Ti", 8), "rt"),
  reviews.gpu["RTX 5060 TI 8GB"].rt[1],
);
assert.equal(
  gameScore(gaming("gpu", "RTX 5060 Ti", 16), "4k"),
  reviews.gpu["RTX 5060 TI 16GB"].raster[2],
);
import { withArcReferences, picks } from "./lib/guide";
const refs = withArcReferences([]);
assert.equal(refs.length, 6);
assert.ok(
  refs.every(
    (p) => p.group === "Intel" && p.metric > 0 && p.unavailable && !p.rank,
  ),
);
assert.equal(picks("gpu", refs).length, 0);
const b580 = sample("gpu", "ASRock Intel ArcB580 12GB");
assert.equal(b580.metric, 3055);
assert.equal(b580.game?.score, reviews.gpu["ARC B580 12GB"].raster[1]);
assert.deepEqual(
  withArcReferences([b580]).filter((p) => p.title === "Arc B580"),
  [b580],
);
assert.equal(refs.find((p) => p.title === "Arc A770")?.amount, 0);
import { cpuScores } from "./lib/gaming";
assert.equal(
  cpuScores("AMD Ryzen 7 9850X3D")?.multi,
  reviews.cpu["Ryzen 7 9850X3D"].multi,
);
assert.equal(
  cpuScores("AMD Ryzen 5 8600G")?.igpu1080,
  reviews.cpu["Ryzen 5 8600G"].igpu1080,
);
assert.equal(
  cpuScores("AMD Ryzen 7 9700X")?.multi,
  reviews.cpu["Ryzen 7 9700X"].multi,
);
assert.equal(
  gaming("gpu", "RTX 5070 Ti", 16)?.rtPct?.[1],
  reviews.gpu["RTX 5070 TI 16GB"].rtPct[1],
);
assert.equal(
  gaming("gpu", "RTX 5090", 32)?.raster?.[1],
  reviews.gpu["RTX 5090 32GB"].raster[1],
);
import { otherReviews } from "./lib/gaming";
assert.equal(otherReviews("AMD Ryzen 7 7700").tpu, 100);
assert.equal(otherReviews("AMD Ryzen 7 7700X").tpu, 100.9);
assert.equal(otherReviews("AMD Ryzen 7 5800X3D").tpu, 97);
assert.ok(otherReviews("AMD Ryzen 7 5800X3D").cb > 0);
assert.equal(otherReviews("AMD Ryzen 7 5800X").hub, undefined);
