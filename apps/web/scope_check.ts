import { readFileSync } from "node:fs";
import { memoryInfo } from "./lib/memory";
const { products } = JSON.parse(readFileSync(process.argv[2], "utf8"));
console.log(
  "id\tcat\tname\tvendor\ttype\tDRAM\tsize\tHMB\tlevel\tsource\textra\tnote",
);
for (const { id, cat, name } of products) {
  const m = memoryInfo(cat, name);
  if (!m) continue;
  console.log(
    [
      id,
      cat,
      name,
      m.vendor,
      m.type,
      m.cache,
      m.dramSize,
      m.hmb,
      m.level,
      m.url,
      m.extra,
      m.note,
    ].join("\t"),
  );
}
