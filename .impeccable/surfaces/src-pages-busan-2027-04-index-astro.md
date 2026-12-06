---
version: 1
slug: "src-pages-busan-2027-04-index-astro"
primary_target: "src/pages/busan-2027-04/index.astro"
related_targets: []
---

# 釜山行程頁（2027/4/10–4/14）

## Scope

`src/pages/busan-2027-04/` 這一趟的行程頁，含總覽與 Day 1–5。訪客模式：Read（旅途中查閱的行程手冊）。共用的版型與元件由各趟的視覺世界換皮；這份只管釜山的世界。

## Audience and job

兩位同行者，走在釜山街上，單手拿手機，白天戶外強光為主、晚上看無人機秀時也會用。工作是：幾秒內知道下一站、怎麼去、有沒有訂位、今天花多少。內容正本：`trips/busan-2027-04/plan.md`。

## Constraints

WCAG 2.1 AA、觸控目標 44px、中文不用斜體、不捏造價格與評價（缺的標「待確認」）。互動元件先用 CSS 原生能力或成熟的庫；動畫用 Motion。

## Chosen direction

甘川洞階梯村。最讓人記得的一刻：走過一站，按一下，那一站就蓋上紅色的印章。

## Unresolved

- 飯店未定；每日花費未補。
- 天空膠囊列車班次未訂。

## Direction contract

THESIS: 行程是一座山坡村：每天是一層上了色的台階，每個重點是一棟房子，走過就蓋章。這個方向不做一般行程 app 的「封面照＋等大卡片時間軸」。

OWN-WORLD: 地面是冷灰的水泥（#E7EAE8），文字與夜空是深藍墨（#1E2A3A）。每天分到一個房子的顏色：藍 #2F7BD8、黃 #F2C230、粉 #EE7F9E、薄荷 #4FBF9A，第 5 天用灰藍。房子是平頂方塊加小方窗，屋頂是一條該日顏色的色帶。集章用朱紅色的圓章，略微旋轉。數字和日期用 Black Han Sans，像漆在牆上的門牌；中文標題用 Chiron GoRound TC。

STORY: 讀者打開頁面就知道今天是第幾天、下一站是哪裡；往下滑依序看到每一站，主景點最大、順路點小、補給點用虛線框。交通、訂位、天氣壓成一條深藍資訊帶。走過一站就蓋章，回到頁面時章還在。

FIRST VIEWPORT: 手機 390 寬。頂部約 250px 是深藍夜空，山坡房子剪影依五天的顏色排列，左上大字「釜山」，下面黃色的日期。接著是五階台階當日期分頁，越早的天台階越高，選中的那天顏色加深。接著是當天標題、深藍資訊帶，然後是第一批站點，主景點的時間用該日顏色放大。主要動作是點站點蓋章。

FORM: 甘川洞彩色山坡房子與集章地圖，在我依共鳴排序的清單中排第 6。Raises：每棟房子卡在同一套台階網格（三浦摺紙）；房子大小固定三級表達重要度（星圖）；交通、訂位、費用壓成每天一條密集帶（澀谷書腰）；站與站之間的階梯路徑隨捲動畫出，減少動態時直接顯示（手繪小誌）；日標題只用一款展示字放大（文字風暴）。Signature interaction：蓋章——按一下站點，印章帶著墨暈落下並存到 localStorage。Motion grammar：換天時山坡房子跟著橫移，台階的顏色過渡；捲動時路徑畫出；全部尊重 prefers-reduced-motion。seed:4d7a8f9417e36144

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
