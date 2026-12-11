---
version: 1
slug: "src-pages-kumamoto-2027-05-index-astro"
primary_target: "src/pages/kumamoto-2027-05/index.astro"
related_targets: []
---

# 熊本家族行程頁（2027/5/23–5/28）

## Scope

`src/pages/kumamoto-2027-05/`，含總覽與 Day 1–6。訪客模式：Read（旅途中查閱）。世界只管熊本這一趟，檔案在 `src/trips/kumamoto/`。

## Audience and job

全家 4 位大人，含長輩。手機、戶外強光、單手。工作是幾秒內知道下一站、怎麼去。內容正本：`trips/kumamoto-2027-05/plan.md`。

## Constraints

WCAG 2.1 AA、內文 18px 起、觸控目標 48px、中文不用斜體、不捏造價格與店家。航空訂位代號不得出現在任何檔案。互動沿用 `src/scripts/trip-page.ts`；動畫用 Motion。

## Chosen direction

使用者看過四個主角版本後選「混搭」。每天換成當天地點的主角：阿蘇草原（5/25 與總覽）、熊本城（5/24）、黑川溫泉（5/26）、吃和逛（其餘三天）。

## Unresolved

行程是草案；飯店、阿蘇與黑川的交通、店家未定。

## Direction contract

THESIS: 打開哪一天，頁首就是那天要去的地方。拒絕一張封面照配六天同款卡片。

OWN-WORLD: 四套皮，一副骨架。阿蘇：天藍 #8fd0f0、草綠、火山黑、黃；熊本城：黑板壁、白漆喰、石垣灰、金；黑川：藍染暖簾 #1f3a6b、杉木 #c98d4a、朱紅；吃逛：拱廊紅 #c92a1d、黃 #ffd23f、餐券白。標題用 LXGW WenKai TC，內文 Noto Sans TC。

STORY: 家人點開就知道今天在哪、下一站是哪、交通定了沒。到了按一下打卡。

FIRST VIEWPORT: 390 寬。上方約 240px 是當天主角的場景，左上大字「熊本」與日期；下面七格分頁（總覽＋六天，各寫地區）；再下面是當天大標與第一站。主要動作是打卡鈕，在每站右側。

FORM: 使用者指定的混搭，四個主角各管自己的日子。seed:e1e5d5bea31fd05e（使用者 re-roll 後指定主角方向）

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
