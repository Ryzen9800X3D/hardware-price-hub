# Hardware Price Hub — 電腦硬體比價與國外評測推薦平台

跨通路比價（原價屋／欣亞）＋ 國外基準跑分 ＋ 台灣在地化 CP 值推薦。

## 🌐 內建網頁

**GitHub Pages（公網）：** https://ryzen9800x3d.github.io/hardware-price-hub/

**本地部署：** http://192.168.10.101:3001

- 搜尋品名（例：RTX5060）即跨通路比價
- 資料每 6 小時自動更新（原價屋估價單 + 欣亞 gateway API）

## 架構

- **services/scraper/** — Python 資料採集（httpx + BeautifulSoup + Playwright）
- **apps/web/** — Next.js 前端 + API（比價頁、天梯、歷史價、推薦）
- **db/init.sql** — PostgreSQL Schema（categories / merchants / canonical_products / listings / price_snapshots / benchmarks / reviews / recommendation_cache）
- **docker-compose.yml** — 一鍵啟動 DB + Scraper + Web

## 快速開始

```bash
docker compose up -d          # 啟動 PostgreSQL + Web
docker compose run scraper    # 執行一次採集
```

## 技術棧

- 爬蟲：Python（httpx、BeautifulSoup、rapidfuzz、Playwright）
- 前端：Next.js 15 + React 19 + Recharts
- 資料庫：PostgreSQL 16
- 部署：Docker Compose（192.168.10.101）

## 開發路線

- Phase 1：GPU + CPU 比價 MVP（品名解析 + Entity Resolution）
- Phase 2：全品類擴展 + 歷史價格曲線 + 降價通知
- Phase 3：情境推薦器 + 裝機配單器
