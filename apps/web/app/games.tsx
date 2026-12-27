import type { Part } from "../lib/guide";
import {
  cpuReviews,
  reviewDates,
  cpuLeader,
  gameScore,
  modes,
  cpuModes,
} from "../lib/gaming";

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
      · {reviewDates[cat].replaceAll("-", "/")} ·{" "}
      {cpu
        ? `1080p 遊戲指數以 ${cpuLeader("gaming")} 為 100%`
        : "Ultra 畫質，預設顯示 1440p 一般渲染，可切換排序查看光追"}{" "}
      · {rows.filter((p) => p.game).length}/{rows.length} 筆有遊戲實測
      {cpu && (
        <span style={{ display: "block" }}>
          另有 TechPowerUp 1080p 與 ComputerBase
          720p，可切換排序。各榜測試平台不同，分開比較。
        </span>
      )}
      <details>
        <summary>測試平台與指數基準</summary>
        {cpu
          ? `單核以 ${cpuLeader("single")}、多核以 ${cpuLeader("multi")}、內顯 1080p 以 ${cpuLeader("igpu1080")} 為各項 100%。`
          : "各解析度與渲染模式以該項最快顯卡為 100%。"}
        {cpu &&
          reviewDates.cpu === "2026-11-20" &&
          " 1080p High／Ultra，RTX 5090 FE，17 款遊戲。"}
        {!cpu &&
          reviewDates.gpu === "2026-11-18" &&
          " Ryzen 7 9800X3D、32 GB DDR5-6000 CL30，原生 Ultra，未開升頻與畫格生成。光柵 11 款、光追 8 款遊戲取幾何平均，基準為 RTX 5090。"}
      </details>
    </small>
  );
}
export function GameLine({ p, order }: { p: Part; order: string }) {
  if (!p.bench) return null;
  if (
    p.reviews &&
    (order === "cb" ||
      order === "tpu" ||
      (!p.game &&
        order !== "game" &&
        !Object.hasOwn(cpuModes, order) &&
        (p.reviews.tpu || p.reviews.cb)))
  ) {
    const keys: ("tpu" | "cb")[] =
      order === "cb" || order === "tpu" ? [order] : ["tpu", "cb"];
    return (
      <small className="chipline">
        {keys.map((k) => {
          const v = p.reviews?.[k];
          if (!v && keys.length > 1) return null;
          return (
            <span key={k} style={{ display: "block" }}>
              {cpuReviews[k].source} {k === "tpu" ? "1080p" : "720p"}{" "}
              {v ? v + cpuReviews[k].unit : "未收錄"}
            </span>
          );
        })}
      </small>
    );
  }
  if (p.cat === "cpu" && order === "game" && !p.game)
    return <small className="chipline">Tom’s Hardware 未收錄</small>;
  if (p.cat === "cpu" && Object.hasOwn(cpuModes, order)) {
    const key = order as keyof typeof cpuModes;
    const score = p.cpuScores?.[key];
    return (
      <small className="chipline">
        {cpuModes[key]} {score ? score + "%" : "未收錄"}
      </small>
    );
  }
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
  if (p.reviews) {
    const { hub } = p.reviews;
    return (
      <>
        {(["tpu", "cb"] as const).map((k) => {
          const r = cpuReviews[k],
            score = p.reviews?.[k];
          return score ? (
            <div className="gameResults" key={k}>
              <a href={r.url} target="_blank" rel="noreferrer">
                {r.source} ↗
              </a>{" "}
              · {r.date}
              <br />
              <b>
                {score}
                {r.unit}
              </b>{" "}
              · {r.setup}
            </div>
          ) : null;
        })}
        {hub && (
          <div className="gameResults">
            <a href={hub.url} target="_blank" rel="noreferrer">
              Hardware Unboxed／TechSpot ↗
            </a>{" "}
            · {hub.date}
            <p>{hub.text}</p>
          </div>
        )}
        {p.cpuScores && (
          <div className="gameResults">
            <b>Tom’s Hardware · 各項相對效能</b>
            <p>{g?.label ?? "Tom’s Hardware 遊戲榜未收錄"}</p>
            {Object.entries(cpuModes).map(([k, label]) => {
              const score = p.cpuScores?.[k as keyof typeof cpuModes];
              return score ? (
                <span key={k}>
                  {label} {score}%　
                </span>
              ) : null;
            })}
            <small>各項以該榜最快型號為 100%。</small>
          </div>
        )}
        {!p.cpuScores && !p.reviews.cb && !p.reviews.tpu && !hub && (
          <p>此型號尚無可核對的遊戲實測。</p>
        )}
      </>
    );
  }
  if (!g) return <p>此型號或版本尚無可核對的遊戲實測。</p>;
  return (
    <div className="gameResults">
      <b>Tom’s Hardware · 遊戲實測</b>
      {g.raster && g.rt ? (
        <table>
          <caption>Ultra 畫質 · FPS／相對該項榜首</caption>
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
                  <td key={j}>
                    {v.toFixed(1)}
                    <small style={{ display: "block" }}>
                      {(i ? g.rtPct : g.rasterPct)?.[j]}%
                    </small>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>
          {g.label}（{cpuLeader("gaming")} 為 100%）
        </p>
      )}
      {p.title === "Arc B580" && (
        <p>
          <a
            href="https://www.computerbase.de/artikel/grafikkarten/arc-b580-treiber-test.100780/seite-2"
            target="_blank"
            rel="noreferrer"
          >
            ComputerBase 驅動實測 ↗
          </a>
          　1080p 從 6257 更新至 9175，一般渲染平均提升 16%，光追平均提升
          29%。各遊戲差異大，這組增幅未套用到上表。
        </p>
      )}
    </div>
  );
}
