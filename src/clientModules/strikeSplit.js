/**
 * 刪除線跨行修正（改寫自 toys.tsdylab.com/strike/ 產生的 JS）
 *
 * 刪除線的亂線是用 ::after 絕對定位畫的，<del> 折到第二行時會畫成一整塊。
 * 這裡把折行的 <del> 拆成一行一個 .strike-seg，每段各畫一條線（樣式在 custom.css）。
 *
 * Docusaurus 是單頁應用，站內換頁不會觸發 DOMContentLoaded，
 * 所以除了首次載入、字型載入完成、視窗寬度改變之外，每次換頁後也要重跑。
 * 留言是頁面載入後才從 API 抓回來畫的，所以也用 MutationObserver 盯著：有新的刪除線出現或內容變了就重跑。
 */
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

const SELECTOR = 'del, s, strike';

function undo(el) {
  for (const wbr of el.querySelectorAll('.strike-wbr')) wbr.remove();
  for (const seg of el.querySelectorAll('.strike-seg')) {
    seg.parentNode.replaceChild(document.createTextNode(seg.textContent), seg);
  }
  el.classList.remove('strike-split');
  el.normalize();
}

// 量出一個文字節點裡每個字在第幾行，回傳每行的 [起點, 終點)（不含行首尾空白）。
// Firefox 的 offsetTop 在換行的 inline 裡不可靠，所以用 Range 逐字量。
function measureLines(node, range) {
  const v = node.nodeValue;
  const lines = [];
  let cur = null;
  let top = 0;
  let i = 0;
  while (i < v.length) {
    const n = v.codePointAt(i) > 0xffff ? 2 : 1;
    if (!/\s/.test(v.charAt(i))) {
      range.setStart(node, i);
      range.setEnd(node, i + n);
      const rects = range.getClientRects();
      let r = null;
      for (let k = rects.length - 1; k >= 0 && !r; k--) {
        if (rects[k].width > 0) r = rects[k];
      }
      if (r && (!cur || r.top > top + r.height / 2)) {
        cur = { s: i, e: i + n };
        lines.push(cur);
        top = r.top;
      } else if (cur) {
        cur.e = i + n;
      }
    }
    i += n;
  }
  return lines;
}

function split(el) {
  undo(el);
  if (el.getClientRects().length < 2) return;

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts = [];
  let t;
  while ((t = walker.nextNode())) if (t.nodeValue.trim()) texts.push(t);

  // 先全部量完再動 DOM，免得拆到一半影響後面的量測
  const range = document.createRange();
  const plans = texts.map((node) => [node, measureLines(node, range)]);

  el.classList.add('strike-split');
  plans.forEach(([node, lines]) => {
    const v = node.nodeValue;
    const frag = document.createDocumentFragment();
    let pos = 0;
    lines.forEach((l) => {
      if (l.s > pos) {
        frag.appendChild(document.createTextNode(v.slice(pos, l.s)));
      } else if (pos) {
        // 兩段之間沒有空白（例如中文），補一個換行點讓瀏覽器照樣能在這裡折行
        const wbr = document.createElement('wbr');
        wbr.className = 'strike-wbr';
        frag.appendChild(wbr);
      }
      const seg = document.createElement('span');
      seg.className = 'strike-seg';
      seg.textContent = v.slice(l.s, l.e);
      frag.appendChild(seg);
      pos = l.e;
    });
    if (pos < v.length) frag.appendChild(document.createTextNode(v.slice(pos)));
    node.parentNode.replaceChild(frag, node);
  });
}

let observer = null;

function run() {
  document.querySelectorAll(SELECTOR).forEach(split);
  // 拆段本身也會改 DOM，把這些異動紀錄丟掉，不然會被自己觸發、一直重跑
  if (observer) observer.takeRecords();
}

// 這筆異動跟刪除線有關嗎：新加進來的元素本身是或含有刪除線，或是刪除線裡面的內容變了
function touchesStrike(record) {
  const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
  if (target && target.closest(SELECTOR)) return true;
  for (const node of record.addedNodes) {
    if (node.nodeType === 1 && (node.matches(SELECTOR) || node.querySelector(SELECTOR))) return true;
  }
  return false;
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

  if (window.MutationObserver) {
    observer = new MutationObserver((records) => {
      if (records.some(touchesStrike)) later();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  window.strikeSplit = run;
}

// 首次載入與每次站內換頁後都會呼叫
export function onRouteDidUpdate() {
  later();
}
