# Hardware Price Hub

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
