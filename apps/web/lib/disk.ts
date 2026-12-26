import snapshot from "./diskmark.json";
export const diskList = "https://www.harddrivebenchmark.net/";
const disks: Record<string, { name: string; score: number; path: string }> =
  snapshot;
const models = Array.from(
  new Set(Object.keys(disks).map((k) => k.split(":")[0])),
).sort((a, b) => b.length - a.length);
export function diskMark(title: string, gb: number) {
  const text = title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\(石墨烯\)/g, "")
    .replace(/\s*(?:\d+\s*(?:tb|gb?\b)).*$/i, "")
    .replace(/[\s{}-]/g, "");
  const model = models.find(
    (m) => text.endsWith(m) && !/[0-9]/.test(text.at(-m.length - 1) || ""),
  );
  if (!model || !gb) return null;
  const id = model + ":" + gb;
  const sink = /含散熱片|with heatsink/i.test(title);
  const dedicated = sink && disks[id + "hs"];
  const row = dedicated || disks[id];
  if (!row) return null;
  const { name, score, path } = row;
  const reference =
    id === "ti600:4000" ||
    !!(sink && !dedicated) ||
    model === "990pro" ||
    model.startsWith("mp600");
  return {
    name,
    score,
    reference,
    url: diskList + path + "#:~:text=" + encodeURIComponent(name),
  };
}
