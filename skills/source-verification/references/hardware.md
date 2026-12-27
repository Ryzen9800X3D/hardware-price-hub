# 硬體資料查證範例

以下是查詢起點。每次使用都要打開來源，重新確認型號、日期、欄位及測試環境。

## CPU 與 GPU

- CPU 綜合跑分查 [PassMark](https://www.cpubenchmark.net/cpu-list/)，遊戲、單核、多核與內顯分別查 [Tom’s Hardware CPU 榜](https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html)。搜尋 `"Ryzen 7 7700" "5800X3D" games` 時，逐字核對 7700、7700X、7700X3D。注意原廠設定、PBO、功率限制與記憶體配置。
- GPU 先以 `site:benchmarks.ul.com "RTX 5060 Ti" "16 GB"` 找 [UL 晶片頁](https://benchmarks.ul.com/compare/best-gpus)。確認 Steel Nomad、DX12、Graphics Score、統計方式及顯存。無法分辨容量時保留晶片層級，避免套用到特定版本。
- 查 [Tom’s Hardware GPU 榜](https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html) 時先看光柵或光追，再選解析度、畫質與 FPS 欄。確認升頻、畫格生成、驅動、遊戲集合及平均方法。驅動複測的增幅只適用於那次對照條件。
- 若主榜缺測，找 [TechPowerUp 同場圖表](https://www.techpowerup.com/review/amd-ryzen-7-7700-non-x/19.html)、[ComputerBase 原始表格](https://www.computerbase.de/artikel/prozessoren/ryzen-7000-65-watt-test.82790/#diagramm-performancerating-rasterizer-avg-fps) 或 Hardware Unboxed 團隊在 [TechSpot 的文章](https://www.techspot.com/review/2602-amd-ryzen-7600-7700-7900/)。跨平台的百分比不能接成同一個排名。

**判讀練習**　假設 1080p 測試的甲、乙為 100% 和 97%，另一份 720p 測試為 161.8 和 176 FPS。第一份乙比甲低 3%，第二份乙比甲高約 8.8%。結論各自附測試條件，不能直接宣稱其中一款在所有遊戲都領先。

## SSD 與 RAM

| 欄位 | 建議搜尋 | 採用前檢查 |
| --- | --- | --- |
| SSD NAND、主控、快取 | `"完整料號" "2TB" NAND controller DRAM teardown` | 同容量與 PCB 修訂版。原廠規格、晶片近照和 [SSD 資料庫](https://www.johnnylucky.org/data-storage/ssd-database.html) 相互核對。HMB 和動態 SLC 都不能證明有獨立 DRAM。 |
| SSD 跑分 | `site:harddrivebenchmark.net "完整型號" "容量"` | [Disk Rating](https://www.harddrivebenchmark.net/hdd-list/) 的版本、容量、散熱片及樣本量。循序讀寫速度與綜合跑分分列。 |
| RAM 顆粒 | `"套組料號" "版本號" SPD DRAM die` | 分清單條容量、條數、Rank、晶片位寬與頻率。核對 SPD、標籤版本及晶片印字。模組廠牌與時序不足以判定顆粒廠或 Die。 |

某評測樣品使用特定顆粒，原廠卻只保證容量與速度時，採用「樣品參考」，保留版本與照片來源。相同零售名稱可能跨批次換料。

## 電源與價格

- 搜尋 `"完整型號" "750W" OEM platform teardown`，再加 `ATX 3.1` 或版本後綴縮小範圍。原廠頁查全模組、半模組或直出線，拆解查製造商與平台，[SPL](https://psutierlist.org/) 查同瓦數和版次的 Tier。效率認證、平台、代工廠和評級分欄記錄。
- [原價屋](https://www.coolpc.com.tw/evaluate.php) 和 [欣亞](https://www.sinya.com.tw/) 查價時保留地區、幣別、時間、單買或任搭條件、庫存及保固。只看到任搭價時不要列為單買最低價。搜尋無結果時標「未見報價」，確認通路明示售罄後才標缺貨。
