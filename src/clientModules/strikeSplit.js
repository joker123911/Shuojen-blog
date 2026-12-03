/**
 * 刪除線跨行修正（改寫自 toys.tsdylab.com/strike/ 產生的 JS）
 *
 * 刪除線的亂線是用 ::after 絕對定位畫的，<del> 折到第二行時會畫成一整塊。
 * 這裡把折行的 <del> 拆成一行一個 .strike-seg，每段各畫一條線（樣式在 custom.css）。
 *
 * Docusaurus 是單頁應用，站內換頁不會觸發 DOMContentLoaded，
 * 所以除了首次載入、字型載入完成、視窗寬度改變之外，每次換頁後也要重跑。
 */
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

const SELECTOR = 'del, s, strike';

function undo(el) {
  const segs = el.querySelectorAll('.strike-seg');
  for (const seg of segs) {
    seg.parentNode.replaceChild(document.createTextNode(seg.textContent), seg);
  }
  el.classList.remove('strike-split');
  el.normalize();
}

function split(el) {
  undo(el);
  if (el.getClientRects().length < 2) return;

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts = [];
  let t;
  while ((t = walker.nextNode())) if (t.nodeValue.trim()) texts.push(t);

  el.classList.add('strike-split');
  texts.forEach((node) => {
    // 先拆成單字 span 量出每個字在哪一行
    const frag = document.createDocumentFragment();
    const spans = Array.from(node.nodeValue).map((c) => {
      const s = document.createElement('span');
      s.textContent = c;
      frag.appendChild(s);
      return s;
    });
    node.parentNode.replaceChild(frag, node);

    const lines = [];
    let cur = null;
    let top = 0;
    spans.forEach((s) => {
      if (!cur || s.offsetTop > top + s.offsetHeight / 2) {
        cur = [];
        lines.push(cur);
        top = s.offsetTop;
      }
      cur.push(s);
    });

    // 同一行的字合併回一個 .strike-seg
    lines.forEach((line) => {
      const seg = document.createElement('span');
      seg.className = 'strike-seg';
      seg.textContent = line.map((s) => s.textContent).join('');
      line[0].parentNode.insertBefore(seg, line[0]);
      line.forEach((s) => s.remove());
    });
  });
}

function run() {
  document.querySelectorAll(SELECTOR).forEach(split);
}

let raf = 0;
function later() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(run);
}

if (ExecutionEnvironment.canUseDOM) {
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);

  let width = 0;
  if (window.ResizeObserver) {
    new ResizeObserver((entries) => {
      const w = Math.round(entries[0].contentRect.width);
      if (w !== width) {
        width = w;
        later();
      }
    }).observe(document.documentElement);
  } else {
    window.addEventListener('resize', later);
  }

  window.strikeSplit = run;
}

// 首次載入與每次站內換頁後都會呼叫
export function onRouteDidUpdate() {
  later();
}
