-- 商品分類 SQL：依 raw_title 關鍵字 + 排除規則（與前端規則同步）
-- 規則來源：2026-12-22 前端 regex 分類驗證結果
-- 執行：psql -f db/classify.sql（爬蟲入庫後執行）

ALTER TABLE product_listings ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES categories(id);

UPDATE product_listings SET category_id = CASE
  -- 顯示卡(2)：RTX/GTX/RX 系列＋顯示卡/顯卡
  -- 硬排除：筆電/整機（電競主機/PC/主機板以外）/機殼規格/支架/線材/筆電CPU(H系)
  WHEN raw_title ~* '(RTX|GTX)\s*\d{4}|RX\s?\d{3,4}|顯示卡|顯卡'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|\d+\.?\d*吋|\d{3,4}(H|HK|HQ|HX|HS)[/\s,]|PC($|[^A-Za-z0-9])|機殼|透側|透測|玻璃|U高|塔散|支架|支撐架|顯卡長|顯卡架|顯卡用|顯卡支撐|顯卡\d|直立|警報線|監視|延長線'
       AND (raw_title !~ '反向扇|風扇|連接線|傳輸線|線材|RPM|PWM' OR raw_title ~* '顯示卡|RTX|GTX|雙風扇|三風扇')
    THEN 2
  -- 處理器(1)：Ryzen/Core(含新命名 Core 7/Ultra)/CPU/處理器
  WHEN raw_title ~* 'Ryzen\s*\d|Core\s*(Ultra\s*)?i?[3579]|CPU|處理器'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|\d+\.?\d*吋|\d{3,4}(H|HK|HQ|HX|HS)[/\s,]|PC($|[^A-Za-z0-9])|機殼|U高|CPU高|空冷|散熱器'
       AND (raw_title !~ '風扇|支架|支撐架|連接線|傳輸線|線材|延長線' OR raw_title ~* 'Ryzen|Core\s*(Ultra\s*)?i?[3579]|處理器')
    THEN 1
  -- 主機板(3)（排除整機/筆電）
  WHEN raw_title ~* '主機板|B650|X670|Z790|B760|H610|X870|B850|Z890'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線'
    THEN 3
  -- 記憶體(4)：DDR4/DDR5（排除整機/筆電，避免電競電腦內的 DDR5 被誤分）
  WHEN raw_title ~* 'DDR[45]|記憶體'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線'
    THEN 4
  -- 固態硬碟(5)：SSD/NVMe/M.2（排除整機/筆電）
  WHEN raw_title ~* 'SSD|NVMe|M\.2|固態'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線'
    THEN 5
  -- 電源(6)：排除電源線/轉接線/整機
  WHEN raw_title ~* '電源|PSU|\d{3,4}W|80\s*PLUS'
       AND raw_title !~ '電源線|電源轉接|延長線|線材|支撐架|支架|筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|電腦主機|工作站|電競電腦|MacBook|Mac |iPad|平板'
    THEN 6
  -- 機殼(7)（排除整機/筆電）
  WHEN raw_title ~* '機殼|CH\d+'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線'
    THEN 7
  -- 散熱(8)：水冷/空冷（排除整機/筆電）
  WHEN raw_title ~* '散熱|水冷|空冷|COOLER'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線'
    THEN 8
  ELSE NULL
END;

-- 分類統計
SELECT c.slug, COUNT(*) AS cnt
FROM product_listings pl
LEFT JOIN categories c ON c.id = pl.category_id
WHERE pl.is_active = TRUE
GROUP BY c.slug
ORDER BY cnt DESC;
