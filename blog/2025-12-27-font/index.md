---
title: 'Android 手機更改字體'
tags: [note, tool]
---
看到 Wiwi 近期創立 [BlogBlog.Club - 部落部落俱樂部](https://blogblog.club/)，裡面許多關於建立部落格的[資源 /resources](https://blogblog.club/resources)，真的很多實用的內容，其中我看到一個 JF font 出的自由商用字體 [ open 粉圓字型](https://justfont.com/huninn/)，一看就非常喜歡，於是我把我的部落格和手機都改成這個字體了，看起來真的很療癒，用手機心情變得很好。

{/* truncate */}

## 手機更換字體

我用的手機是三星的 S25，操作非常簡單。

1. 準備好想更換的 `.ttf` 字體。
2. 下載 zfont 3 App。
3. 點擊右下方 `+` 號，選擇字體。
4. 點擊右下方 `✓` 號，選擇字體。
5. 推薦選 Auto，點擊 Create 後，Install Package，安裝 zfile。
6. 最後再選擇 Change Font Style 即可。

## 其他版本問題

我用另一隻舊手機 Note 10+ 實測，選擇適用的版本後，照順序執行步驟（Prerequisites）, 就可以完成了。

1. 安裝預設字體（Samsung Sans）。
2. 將系統字體切換為 Samsung Sans。
3. 登入三星帳號，並「只備份」設定（Settings）到三星雲端。
4. 解除安裝 Samsung Sans。
5. 安裝你剛匯入的自訂字體。
6. 將系統字體改回「預設（Default）」。
7. 從三星雲端「還原」剛才的設定備份。

顯示效果如下，有興趣的話去試試看吧！

![img](./015.jpg)

:::warning[更新]
增加電腦部落格嵌入字體工具，感謝讀者[建中](https://kiantiong.com/)來信提醒。
:::

## 部落格網頁更改字體

直接在網頁常駐載入大型 TTF 檔案會造成讀者效能瓶頸，建議改用專為東亞字體優化的 [emfont](https://font.emtech.cc/) 服務，不必每次都載入完整的字型檔。

* 優勢：將字體 WOFF2 化並進行切片（Subsetting），僅載入必要字元，極大化節省流量。

* 開發背景：由 18 歲的優秀開發者毛哥維護，專案完全開源。

* 使用方式：無需註冊，直接引入 CSS/JS 即可，對開發者非常友善。


