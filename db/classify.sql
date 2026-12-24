-- 商品分類 SQL：依 raw_title 關鍵字 + 排除規則（與前端規則同步）
-- 規則來源：2026-12-23 分類引擎重構（排除配件/線材/耗材/整機/筆電）
-- 執行：psql -f db/classify.sql（爬蟲入庫後執行）

ALTER TABLE product_listings ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES categories(id);
ALTER TABLE product_listings ADD COLUMN IF NOT EXISTS subcategory_id INTEGER REFERENCES categories(id);

-- 子分類 ID 對照（供 UPDATE 使用）
-- gpu/nvidia=10, gpu/amd=11, gpu/intel=12, gpu/pro=13
-- cpu/amd-ryzen=14, cpu/intel-core=15, cpu/intel-ultra=16, cpu/xeon=17
-- mb/am5=18, mb/am4=19, mb/lga1851=20, mb/lga1700=21
-- ram/ddr4=22, ram/ddr5=23, ram/sodimm=24
-- ssd/nvme-gen4=25, ssd/nvme-gen5=26, ssd/sata=27, ssd/external=28
-- psu/atx=29, psu/sfx=30, psu/sfxl=31
-- case/atx=32, case/matx=33, case/itx=34, case/full-tower=35
-- cooler/air=36, cooler/aio=37, cooler/fan=38
-- desktop/brand=39, desktop/diy=40, desktop/mini=41, desktop/aio=42

UPDATE product_listings SET category_id = CASE
  -- 顯示卡(2)：RTX/GTX/GT 系列＋顯示卡/顯卡
  -- 硬排除：筆電/整機/品牌機型號/筆電系列/機殼配件/支架/線材/筆電CPU(H系)/舊卡(GT730/GT1030)/組合包(送鍵盤)
  WHEN raw_title ~* '(RTX|GTX|GT)\s*\d{4}|RX\s?\d{3,4}|顯示卡|顯卡'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|\d+\.?\d*吋|\d{3,4}(H|HK|HQ|HX|HS)[/\s,]|PC($|[^A-Za-z0-9])|機殼|透側|透測|玻璃|U高|塔散|支架|支撐架|顯卡長|顯卡架|顯卡用|顯卡支撐|顯卡\d|直立|警報線|監視|延長線|AGENT|量子|ROG\s*GR|Infinite|Vivobook|Zenbook|ExpertBook|Chromebook|ROG\s*Flow|Predator|Helios|Nitro|Legion|Strix\s*G\s|TUF\s*Gaming\s*[AF]\d|MSI\s*Edge|GT730|GT1030|鍵盤|滑鼠|送.*鍵盤|買.*就送'
       AND (raw_title !~ '反向扇|風扇|連接線|傳輸線|線材|RPM|PWM' OR raw_title ~* '顯示卡|RTX|GTX|雙風扇|三風扇')
    THEN 2
  -- 處理器(1)：Ryzen 3/5/7/9＋型號、Core i3/5/7/9＋型號、Core Ultra 3/5/7/9＋型號、處理器
  -- 排除：散熱器(CORE 360)/發光線/AIO/筆電/整機(MSI PRO DP/CUBI/HP Pro)/配件
  WHEN raw_title ~* 'Ryzen\s*[3579]\s*\d{4}|Core\s*i[3579][\s\-]?\d{4,5}|Core\s*Ultra\s*[3579]\s*\d{3}|處理器'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|\d+\.?\d*吋|\d{3,4}(H|HK|HQ|HX|HS)[/\s,]|PC($|[^A-Za-z0-9])|機殼|U高|CPU高|空冷|散熱器|AGENT|量子|ROG\s*GR|Infinite|Vivobook|Zenbook|ExpertBook|Chromebook|ROG\s*Flow|Predator|Helios|Nitro|Legion|Strix\s*G\s|TUF\s*Gaming\s*[AF]\d|MSI\s*Edge|發光線|AIO|AM\d{3}|MSI\s*PRO\s*DP|CUBI|HP\s*Pro|Pro\s*SFF|WIN11|Win11|電供'
       AND (raw_title !~ '風扇|支架|支撐架|連接線|傳輸線|線材|延長線|發光線|水冷|散熱|導管|塔散|Cooler' OR raw_title ~* 'Ryzen\s*[3579]|Core\s*i[3579]|Core\s*Ultra|處理器')
    THEN 1
  -- 主機板(3)：晶片組＋主機板型號（排除電源供應器 EB650、整機/筆電/組合包；注意「相電源」是主機板供電規格，不排除）
  WHEN raw_title ~* '主機板|B650|X670|Z790|B760|H610|X870|B850|Z890|B860|H810|A620|B550|X570|Z690|H670|B450'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線|EB\d{3}|電源供應器|電源器|欣亞PC|酷！PC|曜界|破界|麥拉倫|燈效套件|FROZN|導管|雙塔|水冷|鍵盤|機殼|電供|促銷|WIN11|Win11'
    THEN 3
  -- 記憶體(4)：DDR4/DDR5 記憶體模組（排除主機板/整機/筆電/配件/掌機/NAS/螢幕/桌機/AIO/顯示卡/整機品牌）
  WHEN raw_title ~* 'DDR[45]|記憶體'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線|主機板|晶片組|WIFI|M-ATX|ATX|ITX|相電源|DIMM|掌機|Ally|NAS|FLASHSTOR|螢幕|顯示器|時脈|EliteDesk|ProDesk|OptiPlex|ThinkCentre|ThinkStation|Tower|AIO|準系統|NUC|BNUC|Mini\s*PC|\d+\.?\d*吋|\d+型|R[3579]\s*\d{4}G|Pentium|Celeron|AP\d{3}|AM\d{3}[A-Z]|MSI\s*PRO\s*AP|MSI\s*Modern|GT730|GT1030|GDDR|HDMI|顯示卡|顯卡|輸出|欣亞PC|酷！PC|曜界|破界|麥拉倫|燈效|FROZN|導管|雙塔|水冷|鍵盤|機殼|電供|促銷|Windo|Windows|RTX|GTX|Radeon|RX\s?\d{3,4}|SSD|TB|GB\s*/'
    THEN 4
  -- 固態硬碟(5)：SSD/NVMe/M.2＋容量（排除散熱片/外接盒/轉接卡/整機/筆電/NAS/含CPU型號的整機/組合包）
  -- 容量需為獨立 token（前后非英數字），避免 USB10G/AS-T10G3 等傳輸速度誤判為容量
  WHEN raw_title ~* 'SSD|NVMe|M\.2|固態'
       AND raw_title ~* '(^|[^A-Za-z0-9])(\d+)\s*(TB|GB|G|T)([^A-Za-z]|$)'
       AND raw_title !~ '\d+\s*Gb'
       AND raw_title !~ 'USB.?\d+G'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線|外接盒|擴充卡|PCIe\s*擴充|PCI-E|FLASHSTOR|NAS|群暉|Synology|QNAP|R[3579]\s*\d{4}G|Pentium|Celeron|\d+型|對烤|雙規|欣亞PC|酷！PC|曜界|破界|麥拉倫|燈效|FROZN|導管|雙塔|水冷|鍵盤|機殼|電供|促銷|Windo|Windows|RTX|GTX|Radeon|RX\s?\d{3,4}|加購|限購'
    THEN 5
  -- 電源(6)：電源型號＋額定功率（排除電源線/傳輸線/整機/UPS/組合包/散熱器TDP/欣亞PC整機/機殼/螢幕/充電器/風扇/行動電源/攝影機）
  WHEN raw_title ~* '電源|PSU|\d{3,4}W|80\s*PLUS'
       AND raw_title !~ '電源線|電源轉接|延長線|線材|支撐架|支架|筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|電腦主機|工作站|電競電腦|MacBook|Mac |iPad|平板|傳輸線|Type-C|USB|HP\s*Pro|Pro\s*SFF|C5\s*\d{3}H|C9\s*\d{3}H|WIN11|Win11|VA|在線互動式|AVR|促銷|機殼|鍵盤|電供|TDP|導管|散熱器|水冷|FROZN|AG\d{3}|欣亞PC|酷！PC|曜界|破界|麥拉倫|RTX|GTX|Radeon|RX\s?\d{3,4}|SSD|DDR[45]|側置電源|三面|曲面玻璃|\d+吋|IPS|喇叭|HDR|GaN|充電器|無線充電|現省|透側|背插|玻璃|風扇|NF-A|A-Cool|12cm|蒼龍|450W電源|行動電源|mAh|快充|Tapo|攝影機|IP66|360°|AI人車|Wi-Fi\s*\d'
    THEN 6
  -- 機殼(7)：機殼型號（排除配件/模組/整機/筆電/電源/水冷/組合包）
  WHEN raw_title ~* '機殼|CH\d+'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線|配件|USB\s*模組|面板|側板|RYUO|水冷|EDGE|Focus GX|促銷|鍵盤|電源|電供|分艙'
    THEN 7
  -- 散熱(8)：水冷/空冷（排除散熱膏/導熱墊/散熱片/耗材/整機/筆電/機殼/鍵盤/電源/水冷配件）
  WHEN raw_title ~* '散熱|水冷|空冷|COOLER'
       AND raw_title !~ '筆電|筆記型|電競筆電|遊戲主機|電競主機|桌上型|整機|套裝|DIY機|電腦主機|工作站|電競電腦|電腦|MacBook|Mac |iPad|平板|支撐架|支架|連接線|傳輸線|線材|延長線|散熱膏|導熱墊|散熱貼|散熱片|機殼|CH\d+|鍵盤|電源|電供|促銷|洩壓閥|止水環|快速接頭|轉接頭|填充'
    THEN 8
  -- 套裝機(9)：品牌桌機/DIY 套裝/Mini PC/AIO（從 other 撈整機；排除水冷散熱器/筆電）
  WHEN raw_title ~* '欣亞PC|酷！PC|曜界|破界|麥拉倫|MSI\s*Infinite|MSI\s*MPA|MSI\s*PRO\s*DP|HP\s*Pro|HP\s*EliteDesk|Acer\s*Aspire|Acer\s*Veriton|Acer\s*AZ|Dell\s*OptiPlex|Dell\s*Vostro|Lenovo\s*ThinkCentre|Intel\s*NUC|準系統|Mini\s*PC|AIO|桌上型電腦|電競主機|遊戲主機|DIY機|電腦主機'
       AND raw_title !~ '水冷|LC\s*IV|飛龍|Aiolos|360mm|240mm|280mm|360\s*ARGB|散熱器|冷排|風扇|筆電|筆記型'
    THEN 9
  ELSE NULL
END;

-- 子分類判定（依大分類 + 關鍵字）
UPDATE product_listings SET subcategory_id = CASE
  -- GPU：NVIDIA(RTX/GTX)、AMD(RX)、Intel(Arc)
  WHEN category_id = 2 AND raw_title ~* 'RTX|GTX' THEN 10
  WHEN category_id = 2 AND raw_title ~* 'RX\s?\d{3,4}' THEN 11
  WHEN category_id = 2 AND raw_title ~* 'Arc' THEN 12
  WHEN category_id = 2 AND raw_title ~* 'Quadro|專業|繪圖' THEN 13
  -- CPU：AMD Ryzen、Intel Core、Core Ultra
  WHEN category_id = 1 AND raw_title ~* 'Ryzen' THEN 14
  WHEN category_id = 1 AND raw_title ~* 'Core\s*Ultra' THEN 16
  WHEN category_id = 1 AND raw_title ~* 'Core\s*i[3579]|Xeon' THEN 15
  -- MB：AM5/AM4/LGA1851/LGA1700（依晶片組）
  WHEN category_id = 3 AND raw_title ~* 'B650|X670|X870|B850|A620|AM5' THEN 18
  WHEN category_id = 3 AND raw_title ~* 'B550|X570|B450|AM4' THEN 19
  WHEN category_id = 3 AND raw_title ~* 'Z890|B860|H810|LGA1851' THEN 20
  WHEN category_id = 3 AND raw_title ~* 'Z790|B760|H610|LGA1700' THEN 21
  -- RAM：DDR4/DDR5
  WHEN category_id = 4 AND raw_title ~* 'DDR5' THEN 23
  WHEN category_id = 4 AND raw_title ~* 'DDR4' THEN 22
  -- SSD：Gen4/Gen5/SATA/外接
  WHEN category_id = 5 AND raw_title ~* 'Gen5|PCIe\s*5' THEN 26
  WHEN category_id = 5 AND raw_title ~* 'Gen4|PCIe\s*4|NVMe' THEN 25
  WHEN category_id = 5 AND raw_title ~* 'SATA' THEN 27
  WHEN category_id = 5 AND raw_title ~* '外接|行動|Type-C|USB' THEN 28
  -- PSU：ATX/SFX/SFX-L
  WHEN category_id = 6 AND raw_title ~* 'SFX-L' THEN 31
  WHEN category_id = 6 AND raw_title ~* 'SFX' THEN 30
  WHEN category_id = 6 THEN 29
  -- Case：ATX/M-ATX/ITX/全塔
  WHEN category_id = 7 AND raw_title ~* 'M-ATX|MATX' THEN 33
  WHEN category_id = 7 AND raw_title ~* 'ITX' THEN 34
  WHEN category_id = 7 AND raw_title ~* '全塔|Full\s*Tower' THEN 35
  WHEN category_id = 7 THEN 32
  -- Cooler：air/aio/fan
  WHEN category_id = 8 AND raw_title ~* '水冷|AIO|Liquid' THEN 37
  WHEN category_id = 8 AND raw_title ~* '風扇|Fan' THEN 38
  WHEN category_id = 8 THEN 36
  -- 套裝機：品牌桌機/DIY/Mini PC/AIO
  WHEN category_id = 9 AND raw_title ~* 'Mini\s*PC|NUC|準系統' THEN 41
  WHEN category_id = 9 AND raw_title ~* 'AIO|All-in-One' THEN 42
  WHEN category_id = 9 AND raw_title ~* '欣亞PC|酷！PC|曜界|破界|麥拉倫|DIY' THEN 40
  WHEN category_id = 9 THEN 39
  ELSE NULL
END;

-- 分類統計
SELECT c.slug, COUNT(*) AS cnt
FROM product_listings pl
LEFT JOIN categories c ON c.id = pl.category_id
WHERE pl.is_active = TRUE
GROUP BY c.slug
ORDER BY cnt DESC;