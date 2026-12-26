import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { categories, describe } from "./lib/guide";

const data = JSON.parse(
  readFileSync(process.argv[2] || "public/data/products.json", "utf8"),
);
const rows: ReturnType<typeof describe>[] = data.products.map(describe);
assert.equal(data.count, rows.length);
const ids = new Set<string>(),
  labels = new Map<string, string>();
for (const p of rows) {
  assert(Object.hasOwn(categories, p.cat) && p.title.trim() && p.id, p.name);
  for (const id of [p.id, ...(p.aliases || [])]) {
    assert(!ids.has(id), "重複 ID " + id);
    ids.add(id);
  }
  assert(Number.isFinite(p.price) && p.price > 0, p.name);
  if (p.bundle) {
    assert.equal(p.cat, "cpu");
    for (const price of Object.values(p.bundle))
      assert(price === null || (Number.isInteger(price) && price > 0));
    if (p.bundleOnly) assert.equal(p.rank, 0);
  }
  for (const store of ["a", "b"] as const) {
    const offers = (p.listings || [p])
      .map((r) => r[store])
      .filter((v) => v != null);
    assert(
      offers.every((v) => Number.isInteger(v) && v > 0),
      p.name,
    );
    assert.equal(p[store], offers.length ? Math.min(...offers) : null, p.name);
    let last = "";
    for (const [date, value] of p.trend[store]) {
      assert(date > last && Number.isInteger(value) && value > 0, p.name);
      last = date;
    }
  }
  if (p.benchmark)
    assert(p.benchmark.score > 0 && p.metric === p.benchmark.score, p.name);
  if (p.memory?.hmb) assert.equal(p.memory.cache, "無", p.name);
  const label = [
    p.cat,
    p.title,
    p.spec,
    p.memory?.summary,
    p.power?.summary,
  ].join("|");
  if (labels.has(label))
    console.warn("請核對同名商品", p.id, labels.get(label), label);
  labels.set(label, p.id);
}
for (const cat of Object.keys(categories)) {
  const part = rows.filter((p) => p.cat === cat);
  console.log(
    cat,
    part.length,
    "雙通路",
    part.filter((p) => p.a && p.b).length,
    "缺容量或瓦數",
    part.filter((p) => cat !== "cpu" && !p.amount).length,
    "跑分",
    part.filter((p) => p.benchmark).length,
  );
}
