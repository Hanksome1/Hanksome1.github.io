---
title: '熵約束純量量化（ECSQ）圖解'
summary: 量化器加上熵編碼之後，每一格就不再一樣貴。用 σ = 1 的高斯信源一步一步看：固定碼長的 Lloyd-Max、改用 −log₂p 的碼長、把 bit 的價錢 λ 算進編碼規則、ECSQ 的設計迭代、掃 λ 走出整條 D–R 曲線，最後在同一個失真下比 bits，ECSQ 跟 Shannon 下界只差 0.254 bit。
date: 2026-12-03
updated: 2026-12-03
layout: ecsq
# kind: note 讓這一頁跟 source/_posts/notes/ 的筆記一起列在 /notes/；reading 是列表上顯示的閱讀分鐘數
kind: note
reading: 10
---
