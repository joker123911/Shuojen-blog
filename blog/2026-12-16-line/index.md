---
title: 'Line 應該有的樣子'
tags: ["tool"]
date: 2026-12-16
rss_date: '2026-12-16T23:22:03+08:00'
---

Line 近年來越改越爛，不僅充斥著一堆廣告、廢功能，還開始收費割韭菜。但全台灣都中毒已深，被公司、業主、親朋好友，還有沒勇氣叫大家一起離開的自己綁架。

今天我直接刪掉了。

## [Morphe-patches](https://github.com/andrewliang25/morphe-patches)

好拉，我根本沒辦法馬上說不用就不用。

我找到了這個 Andrew Liang 大大的專案，這是一個基於 Morphe 的修補套件，透過修補原版 Line 的程式碼的方式，達到去除廣告等等的效果。

這是我現在的 Line 介面（就是這麼乾淨）。

<img src={require('./001.jpg').default} width="400" alt="img" /> 

在設定裡有一個 Andrew's Patch Setting，可以自訂功能。

這些是我很有感的功能：

* 隱藏按鈕：真的太多垃圾[^1]需要隱藏了，無法一一贅述
* 已讀與保留收回：感覺很讚，而且可以長按直接預覽聊天室
* 用外部瀏覽器開啟連結：超棒，很討厭原本程式的瀏覽器
* 封鎖分析：不讓 Line 傳送使用資料
* 自動錄製通話：還沒實測，但感覺酷酷的

<img src={require('./002.jpg').default} width="400" alt="img" /> 

## 安裝流程

以下是 Android 手機的安裝流程，大致如下：

1. **先備份聊天紀錄**：修補版和原版簽章不同，要把原版 Line 刪掉，所以記得先在 Line 裡把聊天紀錄備份
2. **在手機上安裝 Morphe**：到 [Morphe 官網](https://morphe.software) 下載 Morphe Manager 的 APK 並安裝
3. **安裝 MicroG-RE**：重新簽章的版本要靠它才能用 Google 登入和聊天備份。沒裝過的人可以直接在 Morphe 裡安裝，或是到官方的 Releases 下載，不要裝來路不明的版本
4. **加入修補來源**：用手機打開[這個連結](https://morphe.software/add-source?github=andrewliang25/morphe-patches)就會自動把 Andrew 的修補加進 Morphe，或是在 Morphe 裡手動加入專案網址
5. **找到 Line 和修補包**：在 Morphe 裡找到 Line，選擇 Andrew 的這個修補包
6. **下載對應版本的 Line**：Morphe 會自動跳出對應版本 Line 的下載連結，下載完成後**不要按安裝**，直接回到 Morphe
7. **開始修補**：回到 Morphe 按下修補，等它跑完
8. **安裝修補版**：修補好之後解除安裝原版 Line，再安裝修補好的版本，就可以打開了
9. **登入並還原聊天紀錄**：登入再從備份還原聊天紀錄

最後就是 Line Pay 付款無法使用，我另外裝了獨立的 Line Pay App，感覺另外分出來對我也沒什麼影響，沒需要也可以直接不裝。

## 後記

Q：覺得 APP 爛有種就直接抵制不用阿，一直罵又一直用？

A：我就爛 d(`･∀･)b

[^1]:Line Premium、Line Today、Line 購物、Line 禮物、Line Ai，再講下去我要吐了
