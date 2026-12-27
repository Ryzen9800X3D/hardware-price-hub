# Hardware Price Hub

[製作與資料查證手冊](skills/hardware-price-hub/references/guide.md) · [Hermes 維護技能](skills/hardware-price-hub/SKILL.md) · [獨立資料查證技能](skills/source-verification/SKILL.md)

[線上比價](https://ryzen9800x3d.github.io/hardware-price-hub/) 只收錄 CPU、GPU、SSD、RAM、POWER 五類零件。依預算與規格提供選購建議，支援原價屋與欣亞報價、收藏及同類別最多三款比較。

`services/scraper/catalog.py` 在匯出時排除整機、配件與條件式促銷。`apps/web/lib/guide.ts` 依品名解析規格並推薦。CPU、GPU 分別採 PassMark CPU Mark 與 [UL 3DMark Steel Nomad DX12](https://benchmarks.ul.com/compare/best-gpus) 圖形分數中位數。GPU 依晶片與顯存容量配對，UL 未標容量的型號依其另列版本推定。分數快照與查核日期見 lib/passmark.json、lib/steel-nomad.json 和 lib/bench.ts，報價更新不會刷新跑分，未收錄的型號不參與效能排行首選。SSD、RAM 依標示容量計算每 GB 單價。POWER 以瓦數、效率標示及接頭規格等資訊輔助選購。

## 本機啟動

```bash
docker compose up -d db web
docker compose run --rm scraper
```

開啟 http://localhost:3001 。首次採集前會讀取版本庫中的商品快照。重新採集後請重新整理頁面。Compose 的資料庫帳密僅供本機開發。

## 資料流程

1. Docker、本機排程和 GitHub Pages 共用 `services/scraper/pipeline.py`。新資料庫依序套用 `db/init.sql` 和 `db/RigScope_01_Schema.sql`。既有資料庫需已有相容的分類字典與欄位。
2. 兩個採集器寫入 PostgreSQL 的商品刊登與價格快照。`db/classify.sql` 以品名判定分類，透過 slug 查找分類編號。
3. `sync_rigscope.py` 在交易內重建 RigScope 商品與報價。請使用專用資料庫，避免在重建的資料表中保存手動修改。
4. `export_json.py` 產生 `apps/web/public/data/products.json`。完整採集任一通路零筆或匯出清單為空時，保留原檔。
5. `apps/web` 使用 Next.js 靜態匯出，瀏覽器直接讀取 JSON。前端不需連線資料庫。

## 排程與驗證

使用 Python 3.12，安裝 `pip install -r services/scraper/requirements.txt` 後執行 `services/scraper/run_scrapers.sh`。預設連線本機 5433，可設定 `DATABASE_URL` 和 `EXPORT_OUT`。

整合測試需提供全新、名稱以 `_test` 結尾的 PostgreSQL 16 資料庫。設定測試專用的 `DATABASE_URL` 後執行 `python services/scraper/test_pipeline.py`。測試會寫入模擬商品並保留測試資料。

前端建置使用 Node.js 20，在 `apps/web` 執行 `npm ci && NEXT_PUBLIC_BASE_PATH=/hardware-price-hub npm run build`。

GitHub Actions 在 main 推送、手動觸發或每六小時執行。每次使用全新的資料庫，因此 Pages 不會跨次累積歷史價格。本機使用持久化的 pgdata 才能保留歷次快照。

## Tom’s Hardware 平測

網站與 PostgreSQL 匯入器共用 `apps/web/lib/gaming.json`。資料來自 [CPU 榜](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html) 與 [GPU 榜](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html)。日期採頁面更新日，個別測試日期未知。CPU 的遊戲、單核、多核與兩種內顯解析度各自以榜首為 100%。9700X 和 7900X3D 分別歸入 Ryzen 7 和 Ryzen 9，105W 與指定 DDR4 組態獨立保存。GPU 保留各解析度光柵與光追的 FPS 和原表百分比。RTX 3050、3080 原表未分顯存，不套用至特定容量商品。

每次採集在同一筆交易內更新 `benchmark_scores` 的完整快照及 `rigscope.benchmark_results` 的商品對應。後者以晶片為參考，只有能匹配的商品才會列入。僅需更新既有資料庫跑分時，在設定好 DATABASE_URL 並初始化兩套資料表後執行 `python3 services/scraper/tom_scores.py`。

### 定期更新

GitHub Actions 的 `reviews.yml` 每天台北時間 05:17 執行，也支援手動執行及更新抓取程式時自動測試。CPU 與 GPU 榜都通過檢查才會替換快照。日期倒退、欄位變更、原有型號或測試樣本減少超過 15%、FPS 和指數矛盾時，工作流程會報錯並保留上次成功的版本。

有變更時先跑 PostgreSQL 匯入、前端測試和建置，再由 GitHub Actions 將快照推送到 main。排程需要儲存庫允許工作流程寫入內容。既有 Pages 排程每六小時重新建置，會在下一輪採用最新快照。另由 `cpu_reviews.py` 更新 ComputerBase 720p 數值表，並檢查 TechPowerUp 圖表及 Hardware Unboxed 團隊的 TechSpot 原文。後兩者如有異動或來源無法讀取會留下警告，保留已核對結果。各平台成績分榜顯示，文字比較不換算成跑分。

本機可用 `python3 services/scraper/refresh_reviews.py --check` 檢查差異，移除 `--check` 可更新快照。評測日期來自來源頁面，與採集時間分開。
