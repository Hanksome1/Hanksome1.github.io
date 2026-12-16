---
title: 'Data-flow analysis 圖解'
summary: 用捲動看懂編譯器的 flow analysis：同一張流程圖上把五個旋鈕（集合、方向、轉移函數、匯合、起始值）一個一個轉過，reaching definitions 三輪迭代到不動點、live variables 往回算出死碼、available expressions 為什麼用交集又為什麼從全集開始，最後一張表讀完四種分析。
date: 2026-11-26
updated: 2026-11-26
layout: dataflow
# kind: note 讓這一頁跟 source/_posts/notes/ 的筆記一起列在 /notes/；reading 是列表上顯示的閱讀分鐘數
kind: note
reading: 12
---
