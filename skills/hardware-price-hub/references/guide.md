# Hardware Price Hub 製作與查證手冊

這個網站把兩家通路的報價、原廠規格與第三方實測放在同一張比較表。先選 CPU、GPU、SSD、RAM 或 POWER，再依使用情境排序。比較時分開回答哪款快、哪款在預算內，以及哪些數據能直接相比。

## 從報價到網頁

| 製作步驟 | 從專案根目錄找檔案 | 輸出和檢查重點 |
| --- | --- | --- |
| 取得原始刊登 | `services/scraper/collectors/coolpc.py`、`sinya.py` | [原價屋估價單](https://www.coolpc.com.tw/evaluate.php) 以 CP950 解碼。欣亞依關鍵字查詢 `https://gateway.sinya.com.tw/api/diy/search`。保留通路、SKU、原始品名和價格類型。 |
| 建立與分類 | `services/scraper/pipeline.py`、`db/init.sql`、`db/classify.sql` | PostgreSQL 先存刊登和歷次價格，再依品名及分類 slug 配對。查缺品時先確認採集關鍵字能找到它。 |
| 整理商品 | `db/RigScope_01_Schema.sql`、`services/scraper/sync_rigscope.py` | 解析晶片、容量等規格，在交易裡重建專案商品與報價。手動證據應保存到版本庫，避免下次同步消失。 |
| 清理與合併 | `services/scraper/catalog.py`、`reviewed.py`、`export_json.py` | 過濾整機、配件與不合條件的促銷，合併已核對的同款刊登。保留原始 listings、別名與每日最低價。 |
| 計算與呈現 | `apps/web/lib/guide.ts`、`apps/web/app/page.tsx`、`games.tsx` | 瀏覽器讀取 `apps/web/public/data/products.json` 和建置時打包的評測快照。搜尋、篩選、排序、推薦和最多三款同類比較都由前端處理。 |

### 第一次在本機重現

從專案根目錄執行。先用已提交的商品快照瀏覽，再按需要執行完整採集。Docker 的 scraper 會重建專用資料庫的部分表格並覆寫本機商品 JSON。

```bash
docker compose up -d db web
docker compose run --rm scraper
git status --short
```

開啟 [本機網站](http://localhost:3001)。只查資料時可直接用下節的唯讀範例。測試產生的報價、日誌及環境密鑰不要混進提交。

## 怎麼找資料

先寫下完整品名與待確認欄位。商品盒裝、散片、MPK、容量、料號、地區、PCB 或電源平台版本都可能影響結論。用型號加上待查欄位找原始頁，打開表格或照片核對，保存能直接回到證據的網址。

| 問題 | 查詢範例 | 寫入位置與判讀 |
| --- | --- | --- |
| CPU 綜合與遊戲 | `site:cpubenchmark.net "Ryzen 7 7700"`、`site:tomshardware.com "7700" cpu hierarchy` | [CPU Mark](https://www.cpubenchmark.net/cpu-list/) 對應 `apps/web/lib/passmark.json`。遊戲、單核、多核、內顯各有基準，查 `gaming.json`。7700、7700X、7700X3D 各自配對。 |
| 顯卡跑分 | `site:benchmarks.ul.com "RTX 5060 Ti 16 GB" Steel Nomad` | 從 [UL 排行](https://benchmarks.ul.com/compare/best-gpus) 進入晶片頁，讀 Steel Nomad DX12 Graphics Score 中位數。核對 8 GB 或 16 GB，更新 `steel-nomad.json` 與 `bench.ts`。驅動前後增幅只作註解。 |
| SSD 效能與拆解 | `"完整料號" "2TB" controller NAND DRAM teardown` | [PassMark Disk Rating](https://www.harddrivebenchmark.net/hdd-list/) 依同型號和容量配對，查 `diskmark.json`、`disk.ts`。另查原廠規格、[SSD 資料庫](https://www.johnnylucky.org/data-storage/ssd-database.html) 和有顆粒照片的拆解。分列 NAND 廠、TLC／QLC、獨立 DRAM、HMB。HMB 使用主機記憶體。 |
| RAM 顆粒 | `"完整套組料號" "revision" SPD DRAM die` | 比對原廠型錄、相容性清單、SPD 截圖與晶片印字。核對單條容量、條數、頻率與時序。SSD 和 RAM 的證據寫入 `component-db.ts` 的 match、level、url、note 等欄位，由 `memory.ts` 處理衝突。 |
| 電源代工與分級 | `"型號" "750W" OEM platform teardown modular` | 原廠規格查線材與 ATX 版本，拆解確認代工廠。查 [SPL](https://psutierlist.org/) 同瓦數、系列及修訂版，更新 `spl.json` 與 `power.ts`。效率認證與 Tier 各自記錄。 |

**證據範本**　記錄「完整型號及版本、欄位與單位、原始網址、來源日期、查核日期、測試條件、適用範圍、已知衝突」。使用專案已有的結構欄位，其餘寫入相鄰註解或維護記錄。評測樣品只能證明該批次。無法核對時保留未確認。互相矛盾時保留兩份證據和差異。

### 實例一　7700 和 5800X3D 哪個玩遊戲快

先查 [Tom’s CPU 榜](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html) 的遊戲欄。缺遊戲指數時，再找同篇同平台且包含兩款的評測。以下為 2023 年 1 月 9 日兩篇文章的範例。

| 來源 | 測試條件 | Ryzen 7 7700 | Ryzen 7 5800X3D |
| --- | --- | ---: | ---: |
| [TechPowerUp](https://www.techpowerup.com/review/amd-ryzen-7-7700-non-x/19.html) | RTX 3080、1080p Ultra，7700 原廠設定為 100% | 100% | 97% |
| [ComputerBase](https://www.computerbase.de/artikel/prozessoren/ryzen-7000-65-watt-test.82790/#diagramm-performancerating-rasterizer-avg-fps) | RTX 3090 Ti、720p，七款遊戲幾何平均 | 161.8 FPS | 176 FPS |

第一組由 7700 領先，第二組由 5800X3D 領先。讓使用者選擇最接近自己情境的測試。Hardware Unboxed 團隊在 TechSpot 的 [7700 評測](https://www.techspot.com/review/2602-amd-ryzen-7600-7700-7900/) 和 [5800X3D 複測](https://www.techspot.com/review/3077-amd-ryzen-am4-5800x3d-5700x3d/) 比較對象不同，保留文字結論。這些資料都在 `apps/web/lib/cpu-reviews.json`。

### 實例二　商品或分數消失

這段命令從專案根目錄執行，讀取已部署商品，套用本機前端解析器。先在 `apps/web` 安裝 npm 相依套件。把查詢字串換成要查的型號即可。

```bash
(
  set -eu
  snapshot=$(mktemp)
  trap 'rm -f "$snapshot"' EXIT
  curl -fsSL https://ryzen9800x3d.github.io/hardware-price-hub/data/products.json -o "$snapshot"
  cd apps/web
  node_modules/.bin/tsx -e '
    import {readFileSync} from "node:fs"
    import {describe, withArcReferences} from "./lib/guide"
    const data = JSON.parse(readFileSync(process.argv[1], "utf8"))
    const parts = withArcReferences(data.products.map(describe))
    console.log(data.updatedAt)
    for (const p of parts.filter(p => /7700$|5800X3D$|5060 Ti$|Arc B580$/i.test(p.title))) {
      console.log(p.title, p.amount, p.a, p.b, p.bundle, p.metric, p.game?.label, p.reviews?.tpu, p.reviews?.cb)
    }' "$snapshot"
)
```

- **查不到刊登**　用通路原始品名確認是否在售，沿採集、SQL 分類、eligible、匯出逐層找第一個缺口。Intel Arc 參考列由前端補入，沒有現貨報價時仍可比較。
- **有價格但沒有推薦**　`a` 是原價屋，`b` 是欣亞。只有 `bundle` 時為任搭，不能當成單買最低價。CPU、GPU 每千元分數為跑分 × 1000 ÷ 單買價。SSD、RAM 每 GB 單價按總容量換算。
- **有商品但沒跑分**　先比對原始品名和解析後的晶片、顯存、容量。再查來源有沒有該版本及測試欄。缺值與零分分開處理。GPU 遊戲成績另查 [Tom’s GPU 榜](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html) 的解析度、Ultra、光柵或光追。
- **看起來重複**　比對原廠料號、包裝、容量、散熱片和保固。只合併核對過的等價刊登，檢查 aliases、listings、兩家最低價及收藏是否保留。

## 自動與人工維護

| 來源 | 專案如何更新 | 異常處理 |
| --- | --- | --- |
| 原價屋、欣亞 | `.github/workflows/pages.yml` 每六小時和 main 推送時採集、測試並建置 Next.js 靜態頁 | 任一通路完整採集為空時停止。Pages 使用臨時 PostgreSQL，跨次歷史需另用持久化資料庫。 |
| Tom’s Hardware | `.github/workflows/reviews.yml` 每天台北時間 05:17 由 `refresh_reviews.py` 讀兩個頁面，驗證後才替換 `gaming.json` | 日期倒退、樣本大減、表格缺欄、FPS 與百分比不符時保留舊檔。先比對原站表頭、日期、基準再改解析器。 |
| 補充 CPU 評測 | 同一排程的 `cpu_reviews.py` 讀 ComputerBase 表格，檢查 TechPowerUp 圖片指紋與 TechSpot 原文 | 來源拒絕存取或圖文變更時查工作流程警告。人工開原文複核，再更新數字或摘要及對應檢查條件。 |
| 其餘規格及跑分 | CPU Mark、Steel Nomad、Disk Rating、顆粒、OEM、Tier 由維護者逐型號核對 | 修改快照和相應查核日期，新增相近但不應命中的反例測試。 |

評測變更通過整合測試和前端建置後，由工作流程提交快照，下一輪 Pages 建置採用。資料庫匯入器 `tom_scores.py` 和 `cpu_reviews.py` 將來源成績放入 `benchmark_scores`，匹配到商品的成績寫入 `rigscope.benchmark_results`，文字比較放在 `rigscope.reviews`。只想檢查 Tom’s 時使用下列 `--check`。直接執行 `cpu_reviews.py` 可能更新檔案。

## 驗證與發布

Python 3.12、Node.js 20，從專案根目錄執行。先在隔離環境安裝 `services/scraper/requirements.txt`。

```bash
python3 -m unittest discover -s services/scraper -p test_catalog.py
python3 -m unittest discover -s services/scraper -p test_reviews.py
python3 services/scraper/refresh_reviews.py --check
(
  set -e
  cd apps/web
  npm ci
  npm test
  npm run audit:catalog
  NEXT_PUBLIC_BASE_PATH=/hardware-price-hub npm run build
)
```

調整資料庫或匯入邏輯時，將 `DATABASE_URL` 指向全新空白且名稱以 `_test` 結尾的 PostgreSQL 16 測試庫，再執行 `python3 services/scraper/test_pipeline.py`。測試會連續匯入兩輪，驗證筆數、來源和價格。

發布前查看 `git status --short`、`git diff --check` 和暫存差異，依根目錄 `AGENTS.md` 發布。若遠端前進，先整合並重測。確認 [Pages 工作流程](https://github.com/Ryzen9800X3D/hardware-price-hub/actions/workflows/pages.yml) 對應提交成功，再用手機與桌機寬度檢查 [正式網站](https://ryzen9800x3d.github.io/hardware-price-hub/) 的搜尋、排序、明細、來源及比較。把實際驗證結果和仍缺證據的項目一起交接。
