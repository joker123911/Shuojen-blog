import React, { useEffect, useId, useRef, useState } from 'react';

/**
 * 首頁的聖誕節掛飾：毛球串、暖黃小燈、夾子吊著的不織布吊飾，下面沿弧線掛著一行英文草寫的歡迎字（Pacifico 字型）。
 * 從左到右掛滿整個畫面：寬度越寬，下垂的弧線就越多段（每段約 500 單位寬）。
 * 只在 12/1～1/6 顯示（以讀者的電腦日期為準，所以在瀏覽器端才判斷，見 useChristmasSeason）。
 */

const SWAG_WIDTH = 500; // 每一段弧線的寬度（設計單位）
const HEIGHT = 118; // 掛飾的高度（設計單位），吊飾最低大約到 110

// 一段下垂的弧線（二次貝茲曲線）：[起點, 控制點, 終點]
function swags(width, count, top, sag) {
  const w = width / count;
  return Array.from({ length: count }, (_, i) => [
    [i * w, top],
    [i * w + w / 2, sag],
    [(i + 1) * w, top],
  ]);
}

function pointAt([p0, c, p2], t) {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1],
  ];
}

function pathOf(segments) {
  return segments
    .map(([p0, c, p2], i) => `${i === 0 ? `M${p0[0]} ${p0[1]} ` : ''}Q${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`)
    .join(' ');
}

function range(from, to, step) {
  const out = [];
  for (let t = from; t <= to + 1e-9; t += step) out.push(t);
  return out;
}

const POMPOM_COLORS = ['#c62828', '#f3f1ec', '#2e7d32', '#c62828', '#f3f1ec', '#d9a833'];
const GOLD = '#d9a833';
const RED = '#c62828';
const GREEN = '#2e7d32';
const BROWN = '#9a6234';

// 吊飾：原點是夾子夾在線上的位置，圖形往下長
const ORNAMENTS = {
  holly: (
    <>
      <ellipse cx="-9" cy="20" rx="11" ry="5" transform="rotate(-28 -9 20)" fill={GREEN} />
      <ellipse cx="9" cy="20" rx="11" ry="5" transform="rotate(28 9 20)" fill={GREEN} />
      <circle cx="0" cy="13" r="3.6" fill={RED} />
      <circle cx="-4.5" cy="10.5" r="3.2" fill={RED} />
      <circle cx="4.5" cy="10.5" r="3.2" fill={RED} />
    </>
  ),
  hat: (
    <>
      <path d="M-14 30 Q-11 10 3 8 Q14 8 17 22 L12 30 Z" fill={RED} />
      <rect x="-16" y="28" width="31" height="7" rx="3.5" fill="#f3f1ec" />
      <circle cx="17" cy="22" r="4" fill="#f3f1ec" />
    </>
  ),
  reindeer: (
    <>
      <path d="M-5 15 L-11 5 M-8 10 L-15 9 M5 15 L11 5 M8 10 L15 9" stroke={BROWN} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <ellipse cx="-10" cy="18" rx="4" ry="2.2" transform="rotate(-20 -10 18)" fill={BROWN} />
      <ellipse cx="10" cy="18" rx="4" ry="2.2" transform="rotate(20 10 18)" fill={BROWN} />
      <ellipse cx="0" cy="24" rx="8.5" ry="11.5" fill="#b07444" />
      <circle cx="-3.4" cy="21" r="1.4" fill="#222" />
      <circle cx="3.4" cy="21" r="1.4" fill="#222" />
      <circle cx="0" cy="33" r="3.6" fill={RED} />
    </>
  ),
  tree: (
    <>
      <path d="M0 8 L12 21 L6 21 L15 33 L-15 33 L-6 21 L-12 21 Z" fill={GREEN} />
      <rect x="-2.5" y="33" width="5" height="5" fill={BROWN} />
      <circle cx="-4" cy="27" r="1.8" fill={RED} />
      <circle cx="5" cy="29" r="1.8" fill={GOLD} />
      <circle cx="1" cy="18" r="1.8" fill="#f3f1ec" />
    </>
  ),
  gift: (
    <>
      <rect x="-12" y="15" width="24" height="20" rx="1.5" fill={RED} />
      <rect x="-2" y="15" width="4" height="20" fill={GOLD} />
      <rect x="-12" y="22" width="24" height="4" fill={GOLD} />
      <ellipse cx="-5" cy="12" rx="5" ry="3" transform="rotate(20 -5 12)" fill="none" stroke={GOLD} strokeWidth="2.4" />
      <ellipse cx="5" cy="12" rx="5" ry="3" transform="rotate(-20 5 12)" fill="none" stroke={GOLD} strokeWidth="2.4" />
    </>
  ),
  star: (
    <polygon
      points="0,8 4.1,16.4 13.3,17.7 6.7,24.2 8.2,33.3 0,29 -8.2,33.3 -6.7,24.2 -13.3,17.7 -4.1,16.4"
      fill={GOLD}
    />
  ),
  snowflake: (
    <g stroke="#a9cbe0" strokeWidth="2.2" strokeLinecap="round" fill="none">
      {[0, 60, 120].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 0 22)`}>
          <path d="M0 9 L0 35" />
          <path d="M-4 12 L0 15.5 L4 12 M-4 32 L0 28.5 L4 32" />
        </g>
      ))}
    </g>
  ),
  bell: (
    <>
      <path d="M-11 32 Q-12 15 0 12 Q12 15 11 32 Z" fill={GOLD} />
      <rect x="-13" y="30" width="26" height="4" rx="2" fill={GOLD} />
      <circle cx="0" cy="36" r="3" fill="#b8862a" />
      <ellipse cx="-4.5" cy="11" rx="4.5" ry="2.6" transform="rotate(25 -4.5 11)" fill={RED} />
      <ellipse cx="4.5" cy="11" rx="4.5" ry="2.6" transform="rotate(-25 4.5 11)" fill={RED} />
    </>
  ),
};

// 每段弧線掛 4 個吊飾（t 是在弧線上的位置），種類依序輪流
const ORNAMENT_ORDER = ['holly', 'hat', 'reindeer', 'tree', 'gift', 'star', 'snowflake', 'bell'];
const HANG_AT = [
  [0.2, 0.42, 0.62, 0.84],
  [0.16, 0.38, 0.58, 0.8],
];

const css = `
.xmas-garland {
  align-self: stretch;
  /* 抵掉首頁 .gallery-wrapper 的內距，從導覽列下緣、左右兩端掛起 */
  margin: -40px -20px auto;
  animation: xmas-fade-in 1s ease both;
}
.xmas-garland-art { pointer-events: none; user-select: none; }
.xmas-garland-art svg { display: block; width: 100%; height: auto; overflow: visible; }
.xmas-banner {
  display: block;
  overflow: visible;
  /* 跟吊飾一樣從上緣中間吊著、左右微微擺動（字比較寬，角度小一點） */
  transform-origin: 50% 0;
  animation: xmas-banner-swing 4s ease-in-out infinite alternate;
}
.xmas-banner-row { display: flex; justify-content: space-evenly; align-items: flex-start; margin-top: 2px; }
.xmas-banner-text { font-family: "Pacifico", "Rock Salt", cursive; fill: var(--ifm-font-color-base); transition: opacity 0.6s ease; }
.xmas-spacer { margin-top: auto; }
.xmas-wire { fill: none; stroke: var(--ifm-color-emphasis-500); stroke-width: 1.2; }
.xmas-bulb { fill: #fff6d6; }
.xmas-pompom { stroke: none; }
/* 淺色模式：白底上燈泡改暖黃色，白色毛球加一圈淡邊才看得到 */
[data-theme='light'] .xmas-bulb { fill: #f2b632; }
[data-theme='light'] .xmas-pompom { stroke: rgba(0, 0, 0, 0.12); stroke-width: 1; }
.xmas-light { animation: xmas-twinkle 2.4s ease-in-out infinite; }
.xmas-swing { animation: xmas-swing 3.6s ease-in-out infinite alternate; }
@keyframes xmas-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes xmas-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes xmas-swing { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
@keyframes xmas-banner-swing { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
/* 下雪：白色 ❄ 從畫面上方飄下來，邊落邊左右晃（外層負責往下掉，內層負責晃） */
.xmas-snow { position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
.xmas-flake {
  position: absolute;
  top: -2em;
  line-height: 1;
  color: #fff;
  text-shadow: 0 0 5px #fff;
  animation: xmas-fall linear infinite;
}
.xmas-flake span { display: block; animation: xmas-drift ease-in-out infinite alternate; }
/* 淺色模式：白雪在白底上看不到，改成淡藍色 */
[data-theme='light'] .xmas-flake { color: #9cc3dd; text-shadow: 0 0 4px rgba(120, 170, 210, 0.6); }
@keyframes xmas-fall { from { transform: translateY(0); } to { transform: translateY(calc(100vh + 4em)); } }
@keyframes xmas-drift { from { transform: translateX(-18px) rotate(-20deg); } to { transform: translateX(18px) rotate(20deg); } }
@media (max-width: 768px) {
  .xmas-garland { margin: -20px -8px auto; }
}
@media (prefers-reduced-motion: reduce) {
  .xmas-garland, .xmas-light, .xmas-swing, .xmas-banner { animation: none; }
  .xmas-snow { display: none; }
}
`;

function isChristmasSeason(date) {
  const m = date.getMonth();
  return m === 11 || (m === 0 && date.getDate() <= 6);
}

/** 現在是不是聖誕季。伺服器端產生頁面時一律是 false，到了瀏覽器才依當天日期判斷。 */
export function useChristmasSeason() {
  const [season, setSeason] = useState(false);
  useEffect(() => {
    setSeason(isChristmasSeason(new Date()));
  }, []);
  return season;
}

/** 放在首頁內容最後：和掛飾的 margin-bottom: auto 平分剩下的高度，讓騎士維持在中間 */
export function ChristmasSpacer() {
  return <div className="xmas-spacer" />;
}

function GarlandArt({ width }) {
  // 寬度 1000px 以上用原尺寸，比較窄時整體等比縮小（手機上大約兩段弧線）
  const k = Math.min(1, width / 1000);
  const viewWidth = width / k;
  const count = Math.max(2, Math.round(viewWidth / SWAG_WIDTH));
  const wire = swags(viewWidth, count, 18, 96);
  const pompomString = swags(viewWidth, count, 8, 66);

  const pompoms = pompomString.flatMap((seg) => range(0.03, 0.97, 0.062).map((t) => pointAt(seg, t)));
  const lights = wire.flatMap((seg) => range(0.06, 0.94, 0.088).map((t) => pointAt(seg, t)));
  const hanging = wire.flatMap((seg, i) => HANG_AT[i % 2].map((t) => pointAt(seg, t)));

  return (
    <svg viewBox={`0 -4 ${viewWidth} ${HEIGHT}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="xmas-glow">
          <stop offset="0%" stopColor="#ffe7a3" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffcf5a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path className="xmas-wire" d={pathOf(pompomString)} />
      {pompoms.map(([x, y], i) => (
        <circle key={`p${i}`} className="xmas-pompom" cx={x} cy={y} r="5.2" fill={POMPOM_COLORS[i % POMPOM_COLORS.length]} />
      ))}

      <path className="xmas-wire" d={pathOf(wire)} />
      {lights.map(([x, y], i) => (
        <g key={`l${i}`} className="xmas-light" style={{ animationDelay: `${(i % 5) * -0.48}s` }}>
          <circle cx={x} cy={y} r="9" fill="url(#xmas-glow)" />
          <circle className="xmas-bulb" cx={x} cy={y} r="2.4" />
        </g>
      ))}

      {hanging.map(([x, y], i) => (
        <g key={`o${i}`} transform={`translate(${x} ${y}) scale(1.35)`}>
          <g className="xmas-swing" style={{ animationDelay: `${i * -0.7}s`, animationDuration: `${3.2 + (i % 3) * 0.5}s` }}>
            {ORNAMENTS[ORNAMENT_ORDER[i % ORNAMENT_ORDER.length]]}
            <rect x="-2.5" y="-5" width="5" height="12" rx="1" fill="#c9a26b" />
          </g>
        </g>
      ))}
    </svg>
  );
}

const SIDE_TEXT = 'merry christmas';

// Pacifico 小寫字平均約 0.42 個字高寬（實測），取 0.45 留一點餘裕
function bannerWidth(text, fontSize) {
  return Math.round(Array.from(text).length * 0.45 * fontSize + fontSize);
}

/** 掛著的草寫字：像參考圖的 merry christmas 字條，沿一條微微下垂的弧線排開 */
function Banner({ text, fontSize, ready, delay = 0 }) {
  const id = useId();
  const w = bannerWidth(text, fontSize);
  const sag = Math.round(fontSize * 0.45);
  const y = Math.round(fontSize * 1.15);
  const h = Math.round(y + sag + fontSize * 0.75);
  const pathId = `xmas-banner-path${id.replace(/:/g, '')}`;

  return (
    <svg
      className="xmas-banner"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={text}
      style={{ animationDelay: `${delay}s` }}
    >
      <defs>
        <path id={pathId} d={`M0 ${y} Q${w / 2} ${y + sag * 2} ${w} ${y}`} />
      </defs>
      <text className="xmas-banner-text" fontSize={fontSize} aria-hidden="true" style={{ opacity: ready ? 1 : 0 }}>
        <textPath href={`#${pathId}`} startOffset="50%" textAnchor="middle">
          {text}
        </textPath>
      </text>
    </svg>
  );
}

/** 歡迎字置中；畫面夠寬（電腦版）時左右各再掛一行 merry christmas，手機上放不下就不顯示 */
function BannerRow({ title, width, ready }) {
  const ems = Array.from(title).length * 0.45 + 1;
  const fontSize = Math.max(18, Math.min(40, (width - 32) / ems));
  const needed = bannerWidth(title, fontSize) + 2 * bannerWidth(SIDE_TEXT, fontSize) + 4 * 24;
  const showSides = width >= needed;

  // 三行錯開擺動的時間，不要同步搖
  return (
    <div className="xmas-banner-row">
      {showSides && <Banner text={SIDE_TEXT} fontSize={fontSize} ready={ready} delay={-1.3} />}
      <Banner text={title} fontSize={fontSize} ready={ready} />
      {showSides && <Banner text={SIDE_TEXT} fontSize={fontSize} ready={ready} delay={-2.7} />}
    </div>
  );
}

// Pacifico 只在聖誕季的首頁用到：到時候才載入，而且只下載這行字用到的字母。
// 回傳字型好了沒：好了才顯示歡迎字，免得先閃一下系統字型（最多等 3 秒，載不到就用備用字型）。
function useBannerFont(text) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const href = `https://fonts.googleapis.com/css2?family=Pacifico&display=swap&text=${encodeURIComponent(text)}`;
    let link = document.querySelector(`link[href="${href}"]`);
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    const timer = setTimeout(finish, 3000);
    const waitForFace = () => document.fonts.load('40px Pacifico', text).then(finish, finish);
    if (link) {
      waitForFace();
    } else {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = waitForFace;
      link.onerror = finish;
      document.head.appendChild(link);
    }
    return () => clearTimeout(timer);
  }, [text]);
  return ready;
}

const FLAKE_COUNT = 18;

/** 下雪：在瀏覽器端隨機產生雪花（位置、大小、速度、透明度都不一樣），負的延遲讓一打開就滿天都是雪 */
function Snowfall() {
  const [flakes, setFlakes] = useState([]);
  useEffect(() => {
    const narrow = window.innerWidth < 768;
    const count = narrow ? Math.round(FLAKE_COUNT / 2) : FLAKE_COUNT;
    setFlakes(
      Array.from({ length: count }, () => {
        const fall = 9 + Math.random() * 7;
        return {
          left: Math.random() * 100,
          size: 0.7 + Math.random() * 1.2,
          opacity: 0.45 + Math.random() * 0.55,
          fall,
          delay: -Math.random() * fall,
          drift: 2.5 + Math.random() * 2.5,
        };
      }),
    );
  }, []);

  return (
    <div className="xmas-snow" aria-hidden="true">
      {flakes.map((f, i) => (
        <div
          key={i}
          className="xmas-flake"
          style={{
            left: `${f.left}%`,
            fontSize: `${f.size}em`,
            opacity: f.opacity,
            animationDuration: `${f.fall}s`,
            animationDelay: `${f.delay}s`,
          }}
        >
          {/* U+FE0E：要求用文字樣式顯示，避免某些系統畫成彩色 emoji */}
          <span style={{ animationDuration: `${f.drift}s` }}>{'❄︎'}</span>
        </div>
      ))}
    </div>
  );
}

/** 聖誕季的首頁標題區：上面是掛飾，下面掛著歡迎字（電腦版兩旁再加 merry christmas），整個畫面飄著雪 */
export default function ChristmasGarland({ title }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const fontReady = useBannerFont(`${title} ${SIDE_TEXT}`);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="xmas-garland">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div ref={ref} className="xmas-garland-art" aria-hidden="true">
        {width > 0 && <GarlandArt width={width} />}
      </div>
      {width > 0 && <BannerRow title={title} width={width} ready={fontReady} />}
      <Snowfall />
    </div>
  );
}
