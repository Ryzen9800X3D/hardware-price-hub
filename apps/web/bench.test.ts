import assert from "node:assert/strict";
import { lookup, cpValue } from "./lib/bench";
import { describe } from "./lib/guide";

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
