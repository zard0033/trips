# Trips：多行程旅遊網站

Astro 靜態網站，部署到 GitHub Pages（`https://zard0033.github.io/trips/`，公開）。每趟旅程一個資料夾，每趟有自己的視覺世界。

## 資料從哪裡來

```
trips/<行程 id>/plan.md    ← 行程正本（文字版，和使用者討論、確認都在這裡）
trips/<行程 id>/trip.json  ← 網站資料，從 plan.md 轉出；schema 在 src/content.config.ts
src/pages/<行程 id>/       ← 該趟的頁面
src/trips/<城市>/          ← 該趟的視覺世界：配色、元件、動畫
src/scripts/trip-page.ts   ← 所有行程共用的行為（分頁、今天、蓋章、天氣、匯率）
```

- 改行程：先改 `plan.md`，再同步 `trip.json`，不要反過來。
- 查不到的金額、時間、店家資訊不能捏造：金額不填（畫面顯示「待補」），文字寫「待確認」。
- 共用行為放 `src/scripts/`，各趟特有的版面和動畫放 `src/trips/<城市>/`，不要把某一趟的東西寫進共用程式（舊大阪版把 USJ 寫死在共用 script，就是反例）。

## 旅遊規劃偏好（從舊大阪版 repo 搬過來）

- 步調：慢、悠閒，每天最多 3 個主要景點，要留白。
- 吃：美食是旅遊核心，附 PTT／Dcard 等實際評價與出處。
- 活動：市集、老街、文化體驗、輕鬆散步；不排耗體力的登山或趕場。
- 住宿：舒適、乾淨、交通方便。
- 交通：以大眾運輸為主，偏遠、天氣差或累了就搭計程車。
- 同行者每趟不同（兩人、多人都有），規劃時依那一趟的人調整。
- 規劃流程：先寫文字版（每天的上午／下午／晚上、交通、餐飲、花費估算）確認，再轉網站資料。費用以兩人或全團為單位，外幣同時換算台幣。

## 設計

- 產品脈絡：`PRODUCT.md`；設計方向契約在 `.impeccable/surfaces/`。設計工作用 impeccable skill。
- 中文不用斜體；觸控目標至少 44px；WCAG 2.1 AA。
- 日色等鮮豔色只當色塊，文字用墨色；要拿彩色當文字前先算對比。

## 測試

`npm test`（Playwright＋axe，會自己 build 並啟動預覽在 4322 port）。時間相關的行為用 `page.clock.setFixedTime` 模擬目的地時間，外部 API 一律用 `page.route` 擋掉換成假資料。
