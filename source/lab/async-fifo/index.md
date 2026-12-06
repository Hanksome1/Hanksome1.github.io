---
title: 'Asynchronous FIFO：兩個時脈，怎麼安全地交接資料'
summary: 用一份逐拍模擬看非同步 FIFO：讀寫指標、為什麼跨時脈要用 Gray code、兩級同步器與亞穩態，以及 full / empty 怎麼只靠比對 bit 判斷。
date: 2026-11-16
updated: 2026-11-16
layout: async-fifo
kind: note
reading: 8
---
