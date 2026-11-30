import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import contributionData from '@site/src/data/generated/contribution-data.json';
import styles from './styles.module.css';

// 每格 12px + 間距 3px
const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;
const TOOLTIP_WIDTH = 280;
const WEEKDAY_LABELS = ['', '一', '', '三', '', '五', ''];

// 以「當地時間」組出 YYYY-MM-DD，與 contribution-data.json 的 key 一致
function toKey(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function levelOf(count) {
  if (count <= 0) return 0;
  return Math.min(count, 4);
}

// 發文熱度日曆：上方三個數字以細線分隔（同興趣頁），下方為一年的發文格子
export default function ContributionCalendar() {
  const [tooltip, setTooltip] = useState(null); // { day, left, top, arrowX, below }
  const hideTimeout = useRef(null);
  const scrollRef = useRef(null);
  const tooltipRef = useRef(null);

  // 「今天」只在瀏覽器端決定，避免建置時的日期寫死在 HTML 造成 hydration mismatch
  const [today, setToday] = useState(null);
  useEffect(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setToday(d);
  }, []);

  // 格子畫出來後捲到最右邊（最新日期）
  useEffect(() => {
    if (today && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [today]);

  const clearHide = () => {
    if (hideTimeout.current) clearTimeout(hideTimeout.current);
    hideTimeout.current = null;
  };

  // 卸載時清掉計時器
  useEffect(() => clearHide, []);

  const close = useCallback(() => {
    clearHide();
    setTooltip(null);
  }, []);

  // 浮窗用 position: fixed，頁面或格子捲動後位置就不對，直接關掉；也支援 Esc 與點外面關閉
  useEffect(() => {
    if (!tooltip) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const onPointerDown = (e) => {
      if (tooltipRef.current?.contains(e.target)) return;
      if (e.target.closest?.('[data-cc-day]')) return;
      close();
    };
    const scroller = scrollRef.current;
    window.addEventListener('scroll', close, { passive: true });
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    scroller?.addEventListener('scroll', close, { passive: true });
    return () => {
      window.removeEventListener('scroll', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
      scroller?.removeEventListener('scroll', close);
    };
  }, [tooltip, close]);

  const open = (el, day) => {
    if (!day.posts.length) return;
    clearHide();
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const vw = document.documentElement.clientWidth;
    const width = Math.min(TOOLTIP_WIDTH, vw - 16);
    // 左右夾在視窗內，箭頭仍對準格子
    const left = Math.max(8, Math.min(cx - width / 2, vw - width - 8));
    // 上方空間不夠時改放下方
    const below = rect.top < 160;
    setTooltip({
      day,
      left,
      width,
      top: below ? rect.bottom + 8 : rect.top - 8,
      arrowX: cx - left,
      below,
    });
  };

  const scheduleHide = () => {
    clearHide();
    hideTimeout.current = setTimeout(() => setTooltip(null), 250);
  };

  // --- 統計數據 ---
  const stats = useMemo(() => {
    const data = contributionData || {};
    const dates = Object.keys(data);
    const totalPosts = dates.reduce((sum, date) => sum + (data[date]?.length || 0), 0);
    if (!today) return { totalPosts, yearPosts: null, dailyStreak: null };

    const oneYearAgo = new Date(today);
    oneYearAgo.setDate(today.getDate() - 364);
    const fromKey = toKey(oneYearAgo);
    const toKeyStr = toKey(today);
    const yearPosts = dates.reduce(
      (sum, date) => (date >= fromKey && date <= toKeyStr ? sum + (data[date]?.length || 0) : sum),
      0
    );

    // 今天還沒發文不算中斷，從昨天開始往回數
    let dailyStreak = 0;
    const cursor = new Date(today);
    if (!data[toKey(cursor)]?.length) cursor.setDate(cursor.getDate() - 1);
    while (data[toKey(cursor)]?.length) {
      dailyStreak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    return { totalPosts, yearPosts, dailyStreak };
  }, [today]);

  // --- 日曆網格：從今天往前推一年，最新在右邊 ---
  const { weeks, monthLabels } = useMemo(() => {
    const data = contributionData || {};
    if (!today) return { weeks: [], monthLabels: [] };

    // 結尾：本週週六
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (6 - today.getDay()));

    // 開頭：往前一年後再對齊到週日
    const start = new Date(endOfWeek);
    start.setFullYear(start.getFullYear() - 1);
    start.setDate(start.getDate() + 1);
    start.setDate(start.getDate() - start.getDay());

    const weeksList = [];
    const labels = [];
    const cursor = new Date(start);
    let prevMonth = -1;

    while (cursor <= endOfWeek) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const isFuture = cursor > today;
        const key = toKey(cursor);
        const posts = !isFuture && data[key] ? data[key] : [];
        week.push({
          key,
          displayDate: `${cursor.getFullYear()} 年 ${cursor.getMonth() + 1} 月 ${cursor.getDate()} 日`,
          posts,
          level: levelOf(posts.length),
          isFuture,
        });
        cursor.setDate(cursor.getDate() + 1);
      }

      // 以週六的月份為準：月份一換就在這一欄標上新月份
      const sat = new Date(cursor);
      sat.setDate(sat.getDate() - 1);
      const month = sat.getMonth();
      if (month !== prevMonth) {
        labels.push({ index: weeksList.length, label: `${month + 1}月` });
        prevMonth = month;
      }
      weeksList.push(week);
    }

    // 第一個標籤只佔一兩欄時會和下一個重疊，拿掉它（GitHub 也是這樣處理）
    if (labels.length > 1 && labels[1].index - labels[0].index < 3) labels.shift();

    return { weeks: weeksList, monthLabels: labels };
  }, [today]);

  const fmt = (n) => (n == null ? '–' : n.toLocaleString('en-US'));
  const gridWidth = weeks.length * STEP - GAP;

  const statItems = [
    { label: '過去一年', value: stats.yearPosts, unit: '篇' },
    { label: '累積文章', value: stats.totalPosts, unit: '篇' },
    { label: '連續發文', value: stats.dailyStreak, unit: '天' },
  ];

  return (
    <section className={styles.root} aria-label="發文日曆">
      <dl className={styles.stats}>
        {statItems.map((s) => (
          <div key={s.label} className={styles.stat}>
            <dt className={styles.statLabel}>{s.label}</dt>
            <dd className={styles.statValue}>
              {fmt(s.value)}
              <span className={styles.statUnit}>{s.unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className={styles.calendar}>
        <div className={styles.weekdays} aria-hidden="true">
          {WEEKDAY_LABELS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div ref={scrollRef} className={styles.scroller}>
          <div className={styles.months} style={{ width: gridWidth }} aria-hidden="true">
            {monthLabels.map((m) => (
              <span key={m.index} style={{ left: m.index * STEP }}>
                {m.label}
              </span>
            ))}
          </div>

          <div className={styles.grid}>
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className={styles.week}>
                {week.map((day) =>
                  day.posts.length ? (
                    <button
                      key={day.key}
                      type="button"
                      data-cc-day=""
                      className={clsx(styles.cell, styles[`l${day.level}`])}
                      aria-label={`${day.displayDate}，${day.posts.length} 篇`}
                      aria-expanded={tooltip?.day.key === day.key}
                      onMouseEnter={(e) => open(e.currentTarget, day)}
                      onMouseLeave={scheduleHide}
                      onFocus={(e) => open(e.currentTarget, day)}
                      onClick={(e) => open(e.currentTarget, day)}
                    />
                  ) : (
                    <span
                      key={day.key}
                      className={clsx(styles.cell, day.isFuture ? styles.future : styles.l0)}
                    />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.legend} aria-hidden="true">
        <span>少</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={clsx(styles.cell, styles[`l${l}`])} />
        ))}
        <span>多</span>
      </div>

      {tooltip && (
        <div
          ref={tooltipRef}
          role="dialog"
          aria-label={tooltip.day.displayDate}
          className={clsx(styles.tooltip, tooltip.below && styles.tooltipBelow)}
          style={{ left: tooltip.left, top: tooltip.top, width: tooltip.width, '--cc-arrow-x': `${tooltip.arrowX}px` }}
          onMouseEnter={clearHide}
          onMouseLeave={scheduleHide}
        >
          <div className={styles.tooltipDate}>{tooltip.day.displayDate}</div>
          <ul className={styles.tooltipList}>
            {tooltip.day.posts.map((post) => (
              <li key={post.url}>
                <Link to={post.url} onClick={close}>
                  {post.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
