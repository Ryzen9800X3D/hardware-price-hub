import type { Part } from "../lib/guide";
import { gameScore, modes } from "../lib/gaming";

export function GameSource({
  cat,
  rows,
}: {
  cat: "cpu" | "gpu";
  rows: Part[];
}) {
  const cpu = cat === "cpu";
  return (
    <small className="benchsource">
      <a
        href={
          "https://www.tomshardware.com/reviews/" +
          (cpu ? "cpu-hierarchy,4312" : "gpu-hierarchy,4388") +
          ".html"
        }
        target="_blank"
        rel="noreferrer"
      >
        Tom’s Hardware ↗
      </a>{" "}
      ·{" "}
      {cpu
        ? "2026/11/20 · 1080p 遊戲指數以 Ryzen 7 9850X3D 為 100%"
        : "2026/11/18 · Ultra 畫質，預設顯示 1440p 一般渲染，可切換排序查看光追"}{" "}
      · {rows.filter((p) => p.game).length}/{rows.length} 筆有實測
    </small>
  );
}
export function GameLine({ p, order }: { p: Part; order: string }) {
  if (!p.bench) return null;
  const mode = modes[order as keyof typeof modes];
  return (
    <small className="chipline">
      {!p.game
        ? "遊戲實測未收錄"
        : mode && p.game.raster
          ? mode.name + " " + gameScore(p.game, order) + " FPS"
          : p.game.label}
    </small>
  );
}
export function GameResults({ p }: { p: Part }) {
  if (!p.bench) return null;
  const g = p.game;
  if (!g) return <p>此型號或版本尚無可核對的遊戲實測。</p>;
  return (
    <div className="gameResults">
      <b>Tom’s Hardware · 遊戲實測</b>
      {g.raster && g.rt ? (
        <table>
          <caption>Ultra 畫質 · FPS</caption>
          <thead>
            <tr>
              <th>渲染</th>
              <th>1080p</th>
              <th>1440p</th>
              <th>4K</th>
            </tr>
          </thead>
          <tbody>
            {[g.raster, g.rt].map((r, i) => (
              <tr key={i}>
                <th>{i ? "光追" : "一般"}</th>
                {r.map((v, j) => (
                  <td key={j}>{v.toFixed(1)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{g.label}（Ryzen 7 9850X3D 為 100%）</p>
      )}
    </div>
  );
}
