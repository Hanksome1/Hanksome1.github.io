---
name: code-walkthrough
description: 做捲動式的程式碼講解頁：左邊一段一段的說明，右邊釘住的程式碼會推近到正在講的那幾行、圈出 token、照實際執行的 trace 跑游標和變數，難懂的地方配說明圖，開頭有概觀、結尾有回顧，可以調速自動播放。適用於「幫我講解這段程式碼 / 這個 repo / 這個演算法」、「看不懂 X 的實作，做一個 walkthrough」。公式推導用 math-walkthrough；做視覺化動畫（不是講程式碼）用 scroll-explainer。
---

# Code walkthrough

一步 = 左欄一個 `<section data-step>` + steps.json 裡的一筆：看哪幾行（focus）、圈什麼（marks）、配哪張圖（fig）、照哪段 trace 跑（scrub）。鏡頭從行號算，不手調；畫面只看捲動位置，倒著捲、跳章節、自動播放都一樣。

| 檔案 | 用途 |
| --- | --- |
| `skeleton/` | 可跑的最小例子（二分搜尋）：`page.html`、`steps.json`、`make_trace.py`、`cwtrace.py`、`search.py`。從這裡改 |
| `scripts/build.py <dir>` | 檢查每個 ref / mark / scrub，再把 engine 和資料組成單檔 `index.html` |
| `scripts/shoot.js`、`play.js` | Playwright：每步截圖 + console 錯誤；自動播放行為測試 |
| `engine.js`、`engine.css` | 引擎，不用讀，API 在下面 |

## 流程

1. 讀懂程式碼，挑**一個具體的例子**（真實參數）實際跑一次。圖上的數字、變數值、回顧的結果都從這次執行來，不手填。
2. 動手前先跟使用者對大綱：章節（各對一段程式碼）、每步講什麼、哪裡要圖、哪裡要跑 trace。
3. `cp -r <skill>/skeleton <work>`，改 `make_trace.py`（`sys.path` 指到 repo、`record()` 要講的函式）→ 產 `trace.json`。
4. 寫 `steps.json`、`page.html` 的文字和自訂圖 → `python3 <skill>/scripts/build.py <work>`。
5. 驗收（最後一節）。

成品預設是單檔 HTML，放 scratchpad 或使用者指定的地方。私有程式碼（實驗室、公司）不要放進公開 repo；部落格 repo 是公開的，push 就上線。

## 怎麼講

- **開頭概觀**：第一步 `fig: "flow"`，引擎把有 `region` 的章節畫成流程圖、依序亮起，程式碼上的章節框同步亮；文字用 `<i class="mr ch" data-ch="<章節id>">01</i>` 點名每一章（滑過去也會亮）。第二步可以 `focus: "*"` 看全部檔案。
- **結尾回顧**：`fig: "flow", figMode: "end"`，每章的 `sum` 換成 `val`（這個例子的實際結果）。
- 一步一個重點，2–3 段。文字裡的 `<i class="mr" data-n="1">1</i>` 對到同號的 mark。
- 迴圈、狀態變化、資料搬移用 `scrub`：游標照 trace 走，`watch` 顯示變數；`h` 給 2–3 讓它跑夠久，長函式加 `follow`。
- 一行看不懂的運算式用 `tok` 推近到它，配一張拆解圖。圖只放在文字講不清楚的地方：bit 排列、位址順序、指標移動、資料流、公式代入。
- 用不到的段落用 `show` / `fold` 摺起來；假設、未實作、沒確認的地方照實寫。
- 數學公式：整段推導要講的話用 `math-walkthrough`（真正的 LaTeX、一次一式、黑板代入數字）。程式碼裡只夾一兩行公式時，才把它寫成 `.txt` 檔（`lang: "text"`，一行一項），用 marks 圈項，排好的式子和代入數字放在圖裡。

## steps.json

```jsonc
{
  "lang": "zh",  "prefix": "pkg/",  "flowTitle": "Fig · 整條路線",
  "files": { "codec.py": { "role": "一句話", "show": [[1, 1], [80, 140]], "fold": { "2-79": "摺起來的是什麼" }, "lang": "py|c|text" } },
  "columns": [["api.py", "util.py"], ["codec.py"]],            // 每欄由上往下；省略 = 一檔一欄
  "chapters": [{ "id": "pack", "n": "03", "name": "pack", "region": "codec.py:100-140", "sum": "概觀圖上的一句", "val": "回顧時的實際值" }],
  "steps": [{
    "id": "loop", "ch": "pack", "focus": "codec.py:110-140",    // "*" = 全景
    "marks": [[1, "codec.py:121", "要圈的字（省略 = 整段）"]],
    "tok": "value |= field << shift",                          // 推近到 focus 那一行的這段字
    "fig": "bits", "figMode": "expr", "figEvent": 42,          // 不 scrub 時，圖停在 trace 的第幾個事件
    "watch": "vars",                                           // 預設顯示 trace 的 vars；或自訂 formatter 名稱；或 {"名稱": "值"}
    "scrub": { "trace": "pack", "from": 11, "to": 108, "follow": 26 },  // follow = 跟著游標，視窗高幾行
    "h": 2.8                                                   // 這一步佔幾個螢幕高
  }]
}
```

`trace.json`（`cwtrace.dump` 產生）：`{files: {名稱: 原始碼}, traces: {名稱: {file, events: [{ev, line, fn, vars}]}}, …其他資料}`。line 事件發生在該行執行**之前**。非 Python 的程式：用同樣格式自己產 events（例如加 log 的版本、模擬器輸出）。

## page.html 與自訂圖

每步 `<section class="step" data-step="id"><div class="step-in">…<!--X:id--></div></section>`；`<!--X:id-->` 在 build 時換成靜態摘錄，沒 JS 也讀得完。自訂圖照 skeleton 的 `arr`：

```js
CodeWalk({
  figs: { bits: { title: 'Fig · …', trace: 'pack', make: function (api) {
    var s = api.svg('bits', 820, 300);          // DOM 一次建好：api.T / R / P / el
    return { node: s, set: function (st) { … } };  // st: t, mode, ev, next, prev, frac, hover
  } } },
  watch: { pack: function (ev, api) { return [['key', ev.vars.key]]; } },
  prep: function (TR, api) { /* 載入時整理 trace，例如把外層 frame 的狀態帶給內層事件 */ }
});
```

- `set()` 只吃 `st`、只改 class / 屬性 / 文字，不存上一幀的狀態。`frac` 是往下一個事件走了多少，拿來做平滑移動。
- 共用 class：`cell` `cell-t` `cell-a` `ptr` `ptr-t` `wire` `eq` `fx` `fl` `fl2`；狀態 `is-hot`（現在）`is-on`（完成）`is-later` `is-ghost`。顏色只用 CSS 變數（`--accent` `--c2` `--ink-*`），深色模式才會對。

## 驗收

1. `build.py` 沒有錯誤。
2. `node scripts/shoot.js file://…/index.html 1440 <out>`，再跑 `375`、`1440 <out> 0.62 dark`：逐張看鏡頭、框、圖、數字跟文字一致，`no console errors`。
3. `node scripts/play.js <url>`：每一行都是 `ok`。
4. 截圖給使用者，講清楚哪些沒驗到。

Playwright 沒裝：`npm i -D playwright && npx playwright install chromium`，或用 `NODE_PATH` 指到已有的 `node_modules`。
