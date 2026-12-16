---
title: '電子學（二）：從一顆電晶體到一顆 op amp'
summary: 用捲動走完 EE2260 電子學（二）：MOS 的小訊號模型、單級放大器、頻率響應、電流鏡與 cascode、差動對、op amp、回授與穩定度，一路疊成 HW4 的兩級 op amp。每一站都是對應筆記的入口。
date: 2026-11-07
updated: 2026-11-07
layout: aic-tour
# kind: note 讓這一頁跟 source/_posts/notes/ 的筆記一起列在 /notes/；reading 是列表上顯示的閱讀分鐘數
kind: note
reading: 10
# 動畫的站點：AIC 筆記總覽標頭的動畫入口要有這份資料才會出現。
# notes 是這一站的筆記（網址的最後一段）；title 是入口的標題，tagline 是滑過入口時的說明
tour:
  title: 把電子學（二）整學期的筆記，從一顆電晶體疊成一顆 op amp
  tagline: 從 MOS、單級放大器、頻率響應、電流鏡、差動對到回授與補償，最後拉遠看 HW4 的兩級 op amp，每一站都能點進對應的筆記。
  stops:
    - { id: mos, n: '01–02', label: MOS, weeks: HW0–1, sub: 操作區、小訊號模型與 HSPICE, notes: [aic-mos, aic-hw0, aic-hw1] }
    - { id: stage, n: '03–04', label: Stage, weeks: HW1, sub: CS、CG 與 source follower, notes: [aic-single-stage, aic-hw1] }
    - { id: freq, n: '05', label: Freq, weeks: HW2, sub: 每個節點都是一個 pole, notes: [aic-frequency-response, aic-hw2] }
    - { id: mirror, n: '06–07', label: Mirror, weeks: HW2–4, sub: 電流鏡與 cascode, notes: [aic-current-mirror-cascode, aic-hw2, aic-hw4] }
    - { id: diff, n: '08', label: Diff pair, weeks: HW2, sub: 共模、差模與 CMRR, notes: [aic-differential-pair, aic-hw2] }
    - { id: opamp, n: '09', label: Op amp, weeks: HW2, sub: Virtual short 與 gain error, notes: [aic-opamp, aic-hw2] }
    - { id: feedback, n: '10', label: Feedback, weeks: HW3, sub: 用增益換頻寬和阻抗, notes: [aic-feedback, aic-hw3] }
    - { id: stability, n: '11', label: Stability, weeks: HW4, sub: Phase margin, notes: [aic-stability] }
    - { id: twostage, n: '12–13', label: Two-stage, weeks: HW4, sub: 兩級 op amp 與 Miller 補償, notes: [aic-hw4, aic-stability] }
---
