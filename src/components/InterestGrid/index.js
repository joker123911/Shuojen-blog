import React from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

const interests = [
  {to: '/docs/aqua', title: '水族造景', en: 'Aquascape', desc: '記錄我的一些水草造景，未來再補充一些水族筆記。'},
  {to: '/docs/chess', title: '西洋棋', en: 'Chess', desc: '記錄玩西洋棋的啟蒙還有一些分數成長史，未來想要詳細記錄我使用的開局系統。'},
  {to: '/docs/music/guitar', title: '吉他', en: 'Guitar', desc: '記錄一些吉他演奏，未來再補充一些吉他故事。'},
  {to: '/docs/music/piano', title: '鋼琴', en: 'Piano', desc: '記錄一些學鋼琴故事，有認真練好的曲子再放上來。'},
  {to: '/docs/rubiks_cube', title: '魔術方塊', en: "Rubik's Cube", desc: '記錄玩魔術方塊的故事還有 WCA 比賽，盲解學習停滯中。'},
  {to: '/docs/keyboard', title: '機械鍵盤', en: 'Keyboards', desc: '記錄一些機械鍵盤指南，還有跟大隊長、王胖一起玩鍵盤的過程。'},
  {to: '/docs/concert/', title: '演唱會', en: 'Concerts', desc: '記錄參加過的各種演唱會。'},
  {to: '/docs/draw/', title: '塗鴉', en: 'Doodles', desc: '記錄一些隨筆塗鴉。'},
  {to: '/docs/motorcycle/', title: '檔車故事', en: 'Motorcycle', desc: '記錄一些檔車小故事。'},
];

export default function InterestGrid() {
  return (
    <div className={styles.grid}>
      {interests.map((it) => (
        <Link key={it.to} to={it.to} className={styles.item}>
          <span className={styles.eyebrow}>{it.en}</span>
          <span className={styles.title}>{it.title}</span>
          <span className={styles.desc}>{it.desc}</span>
        </Link>
      ))}
    </div>
  );
}
