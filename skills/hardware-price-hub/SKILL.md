---
name: hardware-price-hub
description: 維護 Hardware Price Hub 台灣硬體比價站。用於追查原價屋與欣亞缺品、重複刊登、CPU 或 GPU 跑分、SSD 與 RAM 顆粒、電源 OEM 和 Tier，或檢查評測排程與 Pages 發布。
---

# Hardware Price Hub 維護流程

先確認目前工作區是 `Ryzen9800X3D/hardware-price-hub`，讀根目錄 `AGENTS.md` 與 `README.md`。專案來源見 [GitHub](https://github.com/Ryzen9800X3D/hardware-price-hub)。本機副本和版本庫有差異時優先核對當前程式及工作流程。

按任務閱讀 [製作與查證手冊](references/guide.md) 的對應章節。

1. **缺品或價格異常**　跑「實例二」的唯讀查詢。先分辨通路無貨、僅任搭、分類漏接、合併錯誤、前端篩選及缺測。從第一個出錯的環節修正。只有查詢需求時回報現況。
2. **補規格與評測**　按「怎麼找資料」核對料號、容量、版次和原始測試條件。分開記錄來源、日期、證據層級。保留未確認及衝突。Tom’s、TechPowerUp、ComputerBase 各榜獨立，Hardware Unboxed／TechSpot 文字比較只作註解。
3. **更新與驗證**　先辨識自動抓取或人工維護的檔案。補正向案例和容易混淆的反例，依「驗證與發布」跑適用測試。資料庫測試只用專用空白測試庫。檢查手機及桌機的品名、價格、排序、出處與比較。
4. **發布與交接**　只在已授權的專案修改範圍內依專案規則發布。先取得遠端最新狀態並保留既有提交，不強推。回報變更、證據網址、實際測試、部署狀態與尚待查證項目。
