---
name: scroll-explainer
description: 做捲動驅動的動畫解說頁（scrollytelling）：釘住的舞台、捲動進度驅動整段 SVG 動畫、鏡頭推拉、停靠站與說明欄、自動播放。任何「把 X 做成動畫」都用這個：一段流程或 pipeline、一個機制或演算法怎麼運作、資料怎麼流動、結構怎麼拆解、公式或曲線怎麼變化、兩個東西的比較、論文圖解（一步一步的公式推導用 math-walkthrough）。適用於「生成解說動畫」、「把 X 畫成可以捲動看的 explainer」、「做一個像首頁開場那樣的動畫」、「用動畫解釋 / 比較 X」，就算使用者只說「做個動畫」沒提到捲動也用。
---

# Scroll explainer

捲動距離換成 0–1 的進度 `p`，畫面上每樣東西都是 `p` 的純函式：往下捲往前演，捲回來倒著播，跳到任何一站都對，自動播放只是幫使用者捲。

引擎已經寫好，**只要寫場景**：分鏡、鏡頭、SVG 世界、說明卡。

| 檔案 | 用途 |
| --- | --- |
| `skeleton.html` | 可跑的最小例子（請求走過快取：節點、連線、移動的點、跟著跑的數字、長條圖）。從這裡改 |
| `engine.js`、`engine.css` | 引擎和舞台 / 說明欄的樣式。不用讀，API 在下面 |
| `scripts/build.js <page.html>` | 把引擎內嵌進去，產出單檔 `index.html` |
| `scripts/check.js <url> [outDir]` | Playwright：逐站截圖（1440 亮 / 暗、375）+ 自動檢查 |

要做課程或大專案的入口頁（很多篇筆記串成一條故事）用 `keynote-tour`；逐行講程式碼用 `code-walkthrough`；一式一式講公式推導用 `math-walkthrough`。

## 流程

1. 弄懂題目，挑一組**具體的數字或例子**，畫面上的數字都從它算。
2. 跟使用者對分鏡表（下一節），再動手。
3. `cp <skill>/skeleton.html <work>/page.html`，改四個地方：說明卡和停靠站（HTML）、`BEATS` / `SHOTS`、`build()`、世界的 CSS。
4. `node <skill>/scripts/build.js <work>/page.html` → `index.html`。
5. 驗收（最後一節）。

## 分鏡

一列一個 beat。第一個 beat 是概觀，其餘每個 beat 對一顆停靠站、一張說明卡。

| beat | 權重 | 鏡頭看哪裡 | 畫面上發生什麼 | 說明欄的數字 |
| --- | --- | --- | --- | --- |
| intro | 1 | 全景 | 三個節點依序出現 | 各段延遲 |
| miss | 2.2 | 跟著請求走 | 點走到源站再回來，快取存一份 | 已經過幾 ms |

- 權重 = 佔多少捲動距離：動作多的 2–3，過場 0.7–1.2。一個 beat 裡的先後用 `seg(t, a, b)` 錯開，不另開 beat。
- 先決定**世界長什麼樣**，再排 beat。畫面要跟題目的形狀一樣：

| 題目 | 世界 | 主要動作 |
| --- | --- | --- |
| 流程、pipeline、協定 | 節點 + 連線，由左到右或由上到下 | 東西沿著線走、節點依序亮 |
| 結構、解剖（晶片、模型、系統） | 一個大物件，鏡頭由遠推近 | 拆開、推近看細節、標籤跟著 LOD 出現 |
| 演算法、狀態變化 | 陣列 / 格子 / 樹 | 游標移動、格子換色、數值更新 |
| 公式、函數、幾何 | 座標軸 + 曲線 | 曲線畫出來、參數掃過去、點沿著曲線走 |
| 數量、成本、比例 | 長條 / 面積照真實比例 | 長出來、數字跟著跑 |
| 兩個東西比較 | 同一種畫法並排各畫一次，各一個顏色（`--accent` / `--neg`） | 每一站兩邊都有對應的畫面；一邊沒有的畫成虛線，不要省略 |
| 時間、尺度跨很大 | 一條長軸 | 鏡頭沿軸移動，寬度用對數推拉 |

### 因和果要同框

畫面只有結果在動，觀眾看不出是什麼造成的。每個 beat 問一次：**現在在變的是什麼？它在畫面上嗎？**

- 掃一個參數（τ、duty、rank、步數…）時，把「旋鈕」畫出來跟結果一起動：它在真實世界的樣子（電路裡變大的電容、變寬的矩陣、拉長的佇列）加一條量尺（跟一個基準比長短），旁邊才是結果的曲線或數字。只在說明欄寫「τ = 2.4」不算。
- 旋鈕放在結果旁邊、同一個鏡頭框得到的地方，用同一個顏色把兩者連起來。
- 公式也一樣：`τ = R × C` 寫在旋鈕旁邊，正在變的那一項跟著動。
- 例子：PWM 經過 RC 濾波，掃 τ 看漣波——曲線下面放 RC 電路（電容極板跟著變寬）和一條跟週期 T 比長短的 τ 量尺。

## 場景 API

```js
Explainer.mount(root, {
  beats: [[id, 權重], …],
  shots: [[beat, t, 中心x, 中心y, 寬], …],   // 鏡頭關鍵格；取景框高 = 寬 × 0.62；寬度用對數插值
  hold: 0.35,                                // 演完停一下才放開舞台
  narrowZoom: 0.85,                          // 窄螢幕的取景寬度倍數
  regionFade: function (region, cam) { return 1; },  // 省略 = 離鏡頭中心 y 超過 160–400 的 region 淡掉
  build: build
}, Explainer.scrollDriver({ track, stage, panel, autoplayMs }));

function build(api) {
  // 建 DOM（只在這裡建），回傳：
  return {
    render: { beatId: function (t) { … } },      // 每個 beat 都要有；只在自己的 t 變了才被叫
    frame: function (t, p, beat) { … },          // 每幀都叫；t[beatId] 是每個 beat 的局部進度。跨 beat 的東西放這裡
    facts: { beatId: [[項目, 值, 'hl' | 'ng'], …] }  // 說明欄的數字表；api.live[beatId] = [...] 可以每幀蓋過
  };
}
```

`api`：`seg(t,a,b)` `ease` `lerp` `clamp01` `r1` `lod(w, near, far)` `mulberry32(seed)`，格式化 `fmt(n,d)` `comma` `big` `pct`，DOM `el(tag, attrs, parent, text)` `T(g,x,y,str,cls)` `set(e,attr,v)` `show(e,opacity)` `hide(e)` `text(e,str)` `wire(g,d,cls)` `draw(wire,k)`，`region({cy})` → 一個 `<g>`，`live`，`spans`。

- 世界座標自己訂，鏡頭只改 viewBox。分成好幾個場景時，每個場景一個 `region({ cy })`、上下相隔約 700，鏡頭走到哪個就顯示哪個；一整個連續的世界就把 `regionFade` 設成回傳 1。
- 同一個位置放兩個關鍵格 = 鏡頭停住讓人看。最後一格拍完成的全景：減少動態時只顯示這一格。
- 停靠站預設是第一個以外的所有 beat。說明卡 `data-cap="<beat>"`、停靠站 `data-stop="<beat>"`，id 要跟 `BEATS` 一樣。

## 動作

全部是進度 `k`（0–1）的函式；`k = ease(seg(t, a, b))`。

| 動作 | 寫法 |
| --- | --- |
| 出現 / 消失 | `show(g, k)`；滑進來再加 `set(g, 'transform', 'translate(0 ' + r1((1 - k) * 14) + ')')` |
| 依序出現 | 第 i 個用 `seg(t, i * 0.2, i * 0.2 + 0.4)` |
| 畫線 | `var w = wire(g, 'M0 0H200', 'wire')` → `draw(w, k)` |
| 移動 | `set(dot, 'cx', r1(lerp(x0, x1, k)))`；多段路徑照 skeleton 的 `along()` |
| 數字跟著跑 | `text(label, Math.round(total * k) + ' ms')`，說明欄用 `live[beat] = [...]` |
| 長大 / 變形 | `set(rect, 'width', r1(w * k))`；path 就重算 `d` |
| 強調 | `g.classList.toggle('is-hot', cond)`，樣式寫在 CSS |
| 進場再退場（跨 beat） | 在 `frame` 裡 `ease(seg(t.a, 0, .15)) * (1 - ease(seg(t.b, 0, .2)))` |
| 推近才看得到的細節 | `show(labels, lod(camW, near, far))` |
| 隨機但每次一樣 | `var rnd = mulberry32(42)` |

## 規則

每一條都是為了「跳到任何位置都畫出同一個畫面」和「捲動不掉幀」。

- renderer 只看傳進來的 `t`：不存上一幀的狀態，不用 `setTimeout` / CSS animation 演動畫。
- 一個屬性只由一個地方寫。兩個 renderer 寫同一個元素的同一個屬性，倒著捲就會錯。
- DOM 在 `build` 建一次，之後只用 `set` / `show` / `text` / `classList` 改（它們會跳過沒變的值）；座標先過 `r1()`。
- 數字從規格常數算出來，不手填；來源寫在頁尾，推算的值註明是推算。
- 顏色只用 CSS 變數（`--accent` 主角、`--neg` 對照、`--ink` / `--ink-2` / `--ink-3`、`--line`、`--surface`），深色模式才會對。
- 舞台比取景框大：框外的東西照樣看得到，還會跑到說明欄底下。推近看某一塊時，把不是主角的部分淡掉（外層 `<g>` 管進場、內層 `<g>` 管淡出，才不會兩處寫同一個 opacity）。
- 帶數字的標籤放在圖裡面，不要掛在圖的右外側（推近或窄螢幕會被切掉）；壓到線時加 class `halo`。窄螢幕看不到說明欄的數字表，所以重點數字圖上要有。
- 窄螢幕的取景框是直的，橫向很長的世界會變很小：世界盡量排成方的或直的，`narrowZoom` 小於 1 可以推近但所有鏡頭一起變。
- 數字表的項目名稱會被轉成大寫，不要放 τ、μ 這種大小寫意思不同的符號。
- 說明文字寫在 HTML 的說明卡裡，不要用 JS 產生：沒有 JS、搜尋引擎、輔助科技都讀得到。

## 成品放哪裡

- **單檔**（預設）：`build.js` 的 `index.html`，`file://` 就能開。
- **部落格 repo**：照 `CLAUDE.md` 的「新增頁面」，引擎用主題裡現成的，不要複製：
  - `layout/<slug>.ejs` = skeleton 的 `<header>` 到 `<footer>`；`source/js/<slug>.js` = 場景那段 script；`source/css/<slug>.css` = 「世界」那段 CSS，加一行 `.is-<slug> .statusbar { display: none; }`。token 那段不要，主題已經有。
  - `head.ejs`：`<%- css('css/explainer') %><%- css('css/<slug>') %>`；`layout.ejs`：`<%- js('js/explainer-core') %><%- js('js/<slug>') %>`。
  - 內容多的實例：`themes/tapeout/source/js/lora.js`（七個 region 的論文圖解）、`dit-tower.js`（兩個主角並排、2.5D 方塊）、`tapeout.js`（首頁開場，跨四個數量級的鏡頭）。要那種畫法時才去讀對應的段落。
- **其他網站**：接進它的頁面結構，token 換成它的。

## 驗收

```bash
node <skill>/scripts/check.js file://<work>/index.html <work>/shots
```

部落格頁面先 `npx hexo generate`（不能有 `WARN`），再對 dev server 的網址跑。Playwright 找不到時用 `NODE_PATH=<有 playwright 的 node_modules>`，或 `npm i -D playwright && npx playwright install chromium`。

1. 每一行都是 `ok`。`jumping back…` FAIL = 有 renderer 存了狀態或兩處寫同一個屬性。
2. 逐張看截圖：每一站鏡頭框到正在講的東西、畫面跟說明卡的文字和數字一致、沒有重疊或被切掉的字、深色和 375px 都讀得清楚。
3. 截圖給使用者；沒跑到的項目明講，不要說「驗過了」。
