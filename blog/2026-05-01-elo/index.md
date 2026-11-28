---
title: 'Elo 演算法評分系統'
tags: [blog, movie, note, tool]
date: 2026-05-01
rss_date: '2026-05-01T22:28:48+08:00'
---
開始整理[我的專屬 IMDB 排名](/blog/2026/04/08/movie)後，我提到

{/* truncate */}

>之後我可以把所有電影的 .js 資料做成一個像殘酷二選一的選擇器，這樣應該就可以幫助我自己「在主觀中最客觀」的打出分數了吧。

現在清單裡已經有 359 部電影了，偶爾會突然想起來還有什麼漏網之魚就會加進來（漫威太多了暫時有點懶得加），加入新的電影後，會先依據我的打分原則評斷，小數點後的數字再大致給定那個級距裡的 1~9。

- 9 分 -> 神作趕快收藏起來

- 8 分 -> 人生必看的佳作

- 7 分 -> 看完不會失望的好片

- 6 分 -> 中規中矩可以再更好

人類的大腦其實很不擅長給定絕對的數值，但我們非常擅長做「比較」。就算是兩部都很讚的作品：「《刺激 1995》跟《阿甘正傳》哪一部比較好看？」[^1]至少能比較快決定出勝負。

於是我決定用一個 **「電影二選一評分系統」**。只要不斷在兩部電影之間做選擇，系統就會透過數學演算法，在不斷的比較下幫我收斂到最精準的排行。

這套系統就是被廣泛應用在西洋棋與電競遊戲（如《英雄聯盟》積分）中的 **Elo 等級分系統（Elo Rating System）**。

## Elo 演算法

Elo 演算法的精神在於，它不是贏了就固定加幾分、輸了就固定扣幾分，而是會根據雙方的「相對實力」來給予獎懲。

每部電影都會有一個「隱藏 Elo 積分」。當兩部電影被抽中要進行對決（二選一）時，系統會先透過公式計算出它們各自的預期勝率，接著等我做出選擇後，系統會比對「實際結果」與「預期勝率」來重新結算分數：

*   **理所當然的勝利（高分贏低分）：** 神作打敗爛片是應該的，高分電影只會微幅加分，低分電影微幅扣分。
*   **爆冷門的逆襲（低分贏高分）：** 如果我選了一部原本低分的電影贏了高分，系統會認為這部電影被嚴重低估，進而給予**大幅度加分**，並重扣那部高分電影。

這樣一來，分數的流動就會非常動態且很快的貼近每個作品應有的實力。

這裡補充一個題外話，因為在台灣的西洋棋選手普遍都很少有機會參加國際棋協 FIDE 的比賽，但其實在國內已經訓練到很厲害了，所以有機會到國外比賽時，國際積分就會因為一直低分贏高分而漲的非常快。

## 動態區間

把積分系統套用到電影評分上，會遇到分數破表的問題，在真實的 Elo 系統中，分數是沒有極限的，例如西洋棋界的第一人 Magnus Carlsen，創下了西洋棋等級分有史以來最高的 2882 分，所以一直贏的電影可能會變成 11.5 分，一直輸的爛片可能會變成 1.5 分（我會先把 Elo 換算成 10 分制，每 200 ELO 為 1 分）。

所以當系統啟動時，我設定先掃描我原本給定的分數清單，我的名單最高分是 9.5 分、最低分是 5.9 分。而當電影的內部 Elo 積分因為連敗而跌破 5.9 分的下限時，系統在畫面上依然會強制顯示 5.9 分。

這其實就是《英雄聯盟》的隱藏積分。電影在後台會沒有下限地被扣掉 Elo 積分（真實實力），但還是顯示是最低的銅牌五，必須要在未來的對決中贏回來、把債還清後，前台顯示的牌位才會再次開始往上爬。這個機制讓電影最差都只會變成不建議觀看的 5.9 分而已。

## 初始分數定位

傳統的 Elo 系統通常會讓新玩家從固定的底分（例如 1000 分）開始往上爬。但對於電影清單來說，如果要讓一部神作一路虐菜打敗幾十部爛片才爬到 9 分，效率實在太差了。所以當我新增一部主觀認為是 7.5 分的電影時，我就直接讓這部電影帶著 1500 的 Elo 積分空降加入戰局。

它一進場就會直接跟其他差不多 1500 分上下（7.5 分左右）的電影進行 PK，藉此快速微調出它最精確的排名，這個可以節省很多點擊二選一的次數。

## 玩看看

這裡的題庫是[電影清單](/docs/movie_list)裡所有的電影，僅供好玩，不會影響到頁面裡的分數，也許出現的評分跟你的喜好有很大分岐也說不定 XD

import React, { useState, useEffect } from 'react';
import * as movieData from '/src/data/movies.js'; // 請確認 movies.js 的相對路徑是否正確

export const InfiniteMovieTournament = () => {
  const [currentMatch, setCurrentMatch] = useState(null);
  const [matchCount, setMatchCount] = useState(0);

  // 小技巧：把 movies.js 裡所有 export 的類別陣列，全部攤平成一個大陣列
  const allMovies = Object.values(movieData).flat();

  // 隨機抽取兩部不同的電影
  const pickTwoMovies = () => {
    if (allMovies.length < 2) return;
    // 將陣列打亂
    const shuffled = [...allMovies].sort(() => 0.5 - Math.random());
    setCurrentMatch([shuffled[0], shuffled[1]]);
  };

  // 第一次載入時抽牌
  useEffect(() => {
    pickTwoMovies();
  }, []);

  // 讀者點擊按鈕後的動作
  const handleVote = () => {
    setMatchCount(prev => prev + 1); // 增加遊玩次數
    pickTwoMovies();                 // 直接抽下一組，無限循環！
  };

  if (!currentMatch) return <div>載入對戰資料中...</div>;

  return (
    <div style={{ 
      backgroundColor: 'var(--ifm-background-surface)', 
      border: '1px solid var(--ifm-color-emphasis-200)',
      padding: '15px', // 縮小外層 padding 爭取手機版空間
      borderRadius: '12px', 
      textAlign: 'center', 
      margin: '20px 0', 
      boxShadow: '0 4px 6px rgba(0,0,0,0.05)' 
    }}>
      <h3 style={{ color: 'var(--ifm-color-emphasis-700)', marginBottom: '15px', fontSize: '1.1rem' }}>
        已評分: {matchCount} 局
      </h3>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        
        {/* 左邊選項 */}
        <button 
          onClick={handleVote}
          style={{ 
            flex: 1, 
            minHeight: '120px', // 改用 minHeight 讓內容過長時可自然延伸
            padding: '10px 6px', // 縮小內距爭取文字空間
            backgroundColor: 'var(--ifm-background-surface)', 
            color: 'var(--ifm-font-color-base)',
            border: '1px solid var(--ifm-color-emphasis-300)', 
            borderRadius: '8px', 
            cursor: 'pointer', 
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)', 
            transition: 'transform 0.1s, background-color 0.3s',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '6px',
            wordBreak: 'keep-all', // 避免中文詞被不自然截斷
            overflowWrap: 'anywhere'
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.98)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          {/* 強制清除預設邊框與內距，使用 clamp 自動縮放字體 */}
          <h3 style={{ 
            margin: 0, 
            border: 'none', 
            padding: 0, 
            fontSize: 'clamp(14px, 3.5vw, 18px)', 
            lineHeight: '1.3' 
          }}>
            {currentMatch[0].title}
          </h3>
          <span style={{ fontSize: 'clamp(12px, 2.5vw, 16px)', color: 'var(--ifm-color-emphasis-600)' }}>
            ★ {Number(currentMatch[0].score).toFixed(1)}
          </span>
        </button>

        <div style={{ 
          fontWeight: 'bold', 
          fontSize: 'clamp(16px, 4vw, 24px)', 
          color: 'var(--ifm-color-emphasis-400)', 
          fontStyle: 'italic',
          flexShrink: 0 // 確保 VS 不會被擠壓
        }}>
          VS
        </div>

        {/* 右邊選項 */}
        <button 
          onClick={handleVote}
          style={{ 
            flex: 1, 
            minHeight: '120px', 
            padding: '10px 6px',
            backgroundColor: 'var(--ifm-background-surface)', 
            color: 'var(--ifm-font-color-base)',
            border: '1px solid var(--ifm-color-emphasis-300)', 
            borderRadius: '8px', 
            cursor: 'pointer', 
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)', 
            transition: 'transform 0.1s, background-color 0.3s',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '6px',
            wordBreak: 'keep-all',
            overflowWrap: 'anywhere'
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.98)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          <h3 style={{ 
            margin: 0, 
            border: 'none', 
            padding: 0, 
            fontSize: 'clamp(14px, 3.5vw, 18px)', 
            lineHeight: '1.3' 
          }}>
            {currentMatch[1].title}
          </h3>
          <span style={{ fontSize: 'clamp(12px, 2.5vw, 16px)', color: 'var(--ifm-color-emphasis-600)' }}>
            ★ {Number(currentMatch[1].score).toFixed(1)}
          </span>
        </button>
      </div>
    </div>
  );
};

<InfiniteMovieTournament />

[^1]:第 67 屆奧斯卡金像獎，《阿甘正傳》打敗《刺激 1995》與《黑色追緝令》，得到當年最佳影片。
