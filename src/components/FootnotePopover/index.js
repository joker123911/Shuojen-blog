import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {useLocation} from '@docusaurus/router';
import styles from './styles.module.css';

// 點文章內的註腳上標（remark-gfm 產生的 a[data-footnote-ref]）時，
// 桌面版在旁邊跳出氣泡，手機版從底部滑出面板；文末原本的註腳清單照樣保留。
const MOBILE_QUERY = '(max-width: 768px)';
const GAP = 12; // 氣泡與上標之間的距離
const MARGIN = 12; // 氣泡與視窗邊緣的最小距離

function getFootnoteHtml(ref) {
  const id = decodeURIComponent((ref.getAttribute('href') || '').replace(/^#/, ''));
  const li = id && document.getElementById(id);
  if (!li) return null;
  const clone = li.cloneNode(true);
  // 拿掉「↩」返回連結，以及會重複的 id
  clone.querySelectorAll('[data-footnote-backref]').forEach((el) => el.remove());
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  return clone.innerHTML;
}

export default function FootnotePopover() {
  const [state, setState] = useState(null); // {html, ref, mobile}
  const [pos, setPos] = useState(null);
  const boxRef = useRef(null);
  const location = useLocation();

  const close = useCallback(() => {
    setState((s) => {
      s?.ref.classList.remove('footnote-ref--active');
      return null;
    });
    setPos(null);
  }, []);

  // 換頁就關掉
  useEffect(() => close(), [location.pathname, close]);

  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const ref = e.target.closest?.('a[data-footnote-ref]');
      if (ref) {
        const html = getFootnoteHtml(ref);
        if (!html) return; // 找不到內容就讓它照原本的方式跳到文末
        e.preventDefault();
        setState((prev) => {
          prev?.ref.classList.remove('footnote-ref--active');
          if (prev?.ref === ref) return null; // 再點一次同一個就關掉
          ref.classList.add('footnote-ref--active');
          return {html, ref, mobile: window.matchMedia(MOBILE_QUERY).matches};
        });
        setPos(null);
        return;
      }
      if (boxRef.current && !boxRef.current.contains(e.target)) close();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [close]);

  // 桌面版：依上標位置計算氣泡位置，空間不夠就改放上方
  const place = useCallback(() => {
    if (!state || state.mobile || !boxRef.current) return;
    const r = state.ref.getBoundingClientRect();
    const box = boxRef.current.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const centerX = r.left + r.width / 2;
    let left = centerX - box.width / 2;
    left = Math.max(MARGIN, Math.min(left, vw - box.width - MARGIN));
    const below = r.bottom + GAP + box.height <= window.innerHeight - MARGIN || r.top < box.height + GAP;
    const top = below ? r.bottom + GAP : r.top - GAP - box.height;
    setPos({
      left: left + window.scrollX,
      top: top + window.scrollY,
      arrowX: centerX - left,
      below,
    });
  }, [state]);

  useLayoutEffect(() => {
    place();
    if (!state || state.mobile) return undefined;
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [state, place]);

  if (!state) return null;

  if (state.mobile) {
    return (
      <div className={styles.backdrop}>
        <div ref={boxRef} className={styles.sheet} role="dialog" aria-label="註腳">
          <div className={styles.content} dangerouslySetInnerHTML={{__html: state.html}} />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      role="tooltip"
      className={`${styles.popover} ${pos ? styles.visible : ''} ${pos && !pos.below ? styles.above : ''}`}
      style={pos ? {left: pos.left, top: pos.top, '--arrow-x': `${pos.arrowX}px`} : {left: 0, top: 0}}>
      <div className={styles.content} dangerouslySetInnerHTML={{__html: state.html}} />
    </div>
  );
}
