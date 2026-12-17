import React, { useEffect, useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import commentsConfig from '@site/src/config/comments.json';
import styles from './stats.module.css';

// 跟留言板、草稿頁共用站長金鑰（src/components/Guestbook）
const ADMIN_KEY_STORAGE = 'guestbook_admin_key';
const RANGES = [30, 90, 365];

function readStoredAdminKey() {
  try {
    return window.localStorage.getItem(ADMIN_KEY_STORAGE);
  } catch {
    return null;
  }
}

function storeAdminKey(key) {
  try {
    window.localStorage.setItem(ADMIN_KEY_STORAGE, key);
  } catch {
    // 存不了就只在這次瀏覽有效
  }
}

const fmt = (n) => n.toLocaleString('en-US');

// YYYY-MM-DD 加減天數（用 UTC 計算，避免時區造成跳日）
function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 把 API 回傳的日期補齊成連續的每一天（沒有紀錄的日子算 0），只保留最近 range 天
function fillDays(rows, today, range) {
  const map = new Map(rows.map((r) => [r.day, r.count]));
  const first = rows.length ? rows[0].day : today;
  const start = addDays(today, -(range - 1)) > first ? addDays(today, -(range - 1)) : first;
  const out = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    out.push({ day, count: map.get(day) ?? 0 });
  }
  return out;
}

function niceMax(value) {
  if (value <= 10) return 10;
  const step = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / step) * step;
}

// 該天所在那一週的星期一（一週從星期一開始）
function weekStart(day) {
  const dow = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -dow);
}

// 長條圖的資料：天數不多時一天一根；超過 WEEKLY_AFTER 天就改成一週一根，免得長條細到點不到
const WEEKLY_AFTER = 90;

function toBuckets(days, weekly) {
  if (!weekly) return days.map((d) => ({ from: d.day, to: d.day, count: d.count, size: 1 }));
  const map = new Map();
  for (const d of days) {
    const key = weekStart(d.day);
    const b = map.get(key) ?? { from: d.day, to: d.day, count: 0, size: 0 };
    b.to = d.day;
    b.count += d.count;
    b.size += 1;
    map.set(key, b);
  }
  return [...map.values()];
}

// 2026-12-08 ～ 12-14；跨年才把年份寫出來
function rangeLabel(from, to) {
  if (from === to) return from;
  return `${from} ～ ${from.slice(0, 4) === to.slice(0, 4) ? to.slice(5) : to}`;
}

const sameRange = (a, b) => a && b && a.from === b.from && a.to === b.to;

function BarChart({ buckets, weekly, today, firstDay, selection, onSelect }) {
  const [active, setActive] = useState(null);
  const max = niceMax(Math.max(...buckets.map((b) => b.count), 1));
  const shown = active ?? buckets.find((b) => sameRange(b, selection)) ?? buckets[buckets.length - 1];
  const includes = (b, day) => b.from <= day && day <= b.to;
  // 不完整：含今天或開始記錄的第一天，或（週模式）不滿七天的週
  const isPartial = (b) => includes(b, today) || includes(b, firstDay) || (weekly && b.size < 7);

  return (
    <>
      <div className={styles.readout} aria-live="polite">
        {shown && (
          <>
            {rangeLabel(shown.from, shown.to)}：<strong>{fmt(shown.count)}</strong> 人次
            {weekly && `（${shown.size < 7 ? `${shown.size} 天` : '一週'}合計）`}
            {!weekly && shown.from === today && '（今天，尚未結束）'}
            {!weekly && shown.from === firstDay && shown.from !== today && '（開始記錄的第一天，不完整）'}
          </>
        )}
      </div>
      <div
        className={`${styles.chart} ${buckets.length > 60 ? styles.dense : ''}`}
        onMouseLeave={() => setActive(null)}
      >
        {[0.5, 1].map((f) => (
          <div key={f} className={styles.gridline} style={{ bottom: `${f * 100}%` }}>
            <span className={styles.gridLabel}>{fmt(max * f)}</span>
          </div>
        ))}
        {buckets.map((b) => {
          const selected = sameRange(b, selection);
          return (
            <button
              key={b.from}
              type="button"
              className={[
                styles.col,
                sameRange(active, b) ? styles.active : '',
                selected ? styles.selected : '',
                isPartial(b) ? styles.partial : '',
              ].join(' ')}
              aria-label={`${rangeLabel(b.from, b.to)} ${b.count} 人次`}
              aria-pressed={selected}
              onClick={() => onSelect(selected ? null : { from: b.from, to: b.to })}
              onMouseEnter={() => setActive(b)}
              onFocus={() => setActive(b)}
              onBlur={() => setActive(null)}
            >
              <span className={styles.bar} style={{ height: `${(b.count / max) * 100}%` }} />
            </button>
          );
        })}
      </div>
      <div className={styles.axis}>
        <span>{buckets[0]?.from}</span>
        <span>{weekly ? '每根長條是一週（週一到週日）' : ''}</span>
        <span>{buckets[buckets.length - 1]?.to}</span>
      </div>
    </>
  );
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

// YYYY-MM 加減月數
function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * 月曆：一格一天，顏色深淺是那天的人次（在當月最少到最多之間比）。
 * 點一天就在下面看那天的頁面分佈，再點一次取消；長條圖選的是一整週時，那幾天會框起來。
 */
function MonthCalendar({ counts, firstDay, today, selection, onSelect, month, onMonthChange }) {
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const recorded = (day) => day >= firstDay && day <= today;
  const values = monthDays.filter(recorded).map((d) => counts.get(d) ?? 0);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, max);
  // 深淺在當月最低到最高之間拉開（8%～70%），每天人次差不多時也看得出起伏
  const heat = (count) => (max === min ? 40 : Math.round(8 + ((count - min) / (max - min)) * 62));
  const total = values.reduce((s, v) => s + v, 0);
  const canPrev = month > firstDay.slice(0, 7);
  const canNext = month < today.slice(0, 7);

  return (
    <section className={styles.calendar}>
      <div className={styles.calHeader}>
        <button
          type="button"
          className="button button--sm button--secondary"
          disabled={!canPrev}
          onClick={() => onMonthChange(addMonths(month, -1))}
          aria-label="上個月"
        >
          ‹
        </button>
        <h2 className={styles.calTitle}>
          {y} 年 {m} 月
        </h2>
        <button
          type="button"
          className="button button--sm button--secondary"
          disabled={!canNext}
          onClick={() => onMonthChange(addMonths(month, 1))}
          aria-label="下個月"
        >
          ›
        </button>
        <span className={styles.calTotal}>本月 {fmt(total)} 人次</span>
      </div>
      <div className={styles.calGrid}>
        {WEEKDAYS.map((w) => (
          <div key={w} className={styles.calWeekday}>
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`lead-${i}`} />
        ))}
        {monthDays.map((day) => {
          const dayNum = Number(day.slice(8));
          if (!recorded(day)) {
            return (
              <div key={day} className={`${styles.calCell} ${styles.calEmpty}`}>
                <span className={styles.calDay}>{dayNum}</span>
              </div>
            );
          }
          const count = counts.get(day) ?? 0;
          const single = selection && selection.from === day && selection.to === day;
          const inRange = selection && !single && selection.from <= day && day <= selection.to;
          return (
            <button
              key={day}
              type="button"
              className={[
                styles.calCell,
                single ? styles.calSelected : '',
                inRange ? styles.calInRange : '',
                day === today || day === firstDay ? styles.calPartial : '',
              ].join(' ')}
              style={{ '--heat': `${heat(count)}%` }}
              aria-label={`${day} ${count} 人次`}
              aria-pressed={single}
              onClick={() => onSelect(single ? null : { from: day, to: day })}
            >
              <span className={styles.calDay}>{dayNum}</span>
              <span className={styles.calCount}>{fmt(count)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// 路徑存的是網址編碼過的樣子（中文 slug 會是 %E4...），顯示時解回中文
function displayPath(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/**
 * 頁面分佈：某一天（點長條選的）或目前範圍內，各頁面被看了幾次。
 * 資料來自 Worker 的 /visits/pages（site_daily_page_views 表），由 src/clientModules/pageViews.js 記錄。
 */
function PageBreakdown({ adminKey, from, to, label }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    const qs = new URLSearchParams({ from, to, limit: '100' });
    fetch(`${commentsConfig.apiUrl}/visits/pages?${qs}`, { headers: { Authorization: adminKey } })
      .then((res) => {
        // Worker 還沒更新時，這個路徑會落到「留言列表」或 404，拿不到 pages
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (!alive) return;
        if (!Array.isArray(json?.pages)) throw new Error('format');
        setState({ status: 'ok', data: json });
      })
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [adminKey, from, to]);

  return (
    <section className={styles.pages}>
      <h2 className={styles.pagesTitle}>頁面分佈 · {label}</h2>
      {state.status === 'loading' && <p>載入中…</p>}
      {state.status === 'error' && (
        <p>讀不到頁面分佈。如果剛加上這個功能，要先更新 Worker 並建立 site_daily_page_views 表。</p>
      )}
      {state.status === 'ok' && <PageTable data={state.data} />}
    </section>
  );
}

// 路徑拆成「前綴」和最後一段（slug）：寬度不夠時先把前綴（/blog/2026/12/16/）截成…，slug 盡量完整顯示
function PathLabel({ path }) {
  const full = displayPath(path);
  const cut = full.lastIndexOf('/');
  const head = cut > 0 ? full.slice(0, cut + 1) : '';
  const tail = cut > 0 ? full.slice(cut + 1) : full;
  return (
    <a href={path} className={styles.pathLink} title={full}>
      {head && <span className={styles.pathHead}>{head}</span>}
      <span className={styles.pathTail}>{tail}</span>
    </a>
  );
}

function PageTable({ data }) {
  const { pages, total, pathCount, firstDay } = data;
  if (!pages.length) {
    return <p>{firstDay ? '這段期間沒有頁面紀錄。' : '還沒有頁面紀錄，部署後開始累積。'}</p>;
  }
  const top = pages[0].count;
  return (
    <>
      <p className={styles.pagesNote}>
        共 {fmt(total)} 次、{fmt(pathCount)} 個頁面
        {pathCount > pages.length && `（列出前 ${pages.length} 名）`}
        {firstDay && data.from < firstDay && `；頁面紀錄從 ${firstDay} 開始`}
      </p>
      <table className={styles.pageTable}>
        <thead>
          <tr>
            <th>頁面</th>
            <th className={styles.num}>次數</th>
            <th className={styles.num}>佔比</th>
          </tr>
        </thead>
        <tbody>
          {pages.map((p) => (
            <tr key={p.path}>
              <td className={styles.pathCell}>
                <span className={styles.pathBar} style={{ width: `${(p.count / top) * 100}%` }} aria-hidden="true" />
                <PathLabel path={p.path} />
              </td>
              <td className={styles.num}>{fmt(p.count)}</td>
              <td className={styles.num}>{((p.count / total) * 100).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/**
 * 每日瀏覽數（站長模式）。
 * 資料來自留言 API 的 /visits/daily（Cloudflare Worker + D1 的 site_daily_visits 表），只有帶站長金鑰才拿得到。
 * 「人次」的算法跟頁尾計數器一樣：同一個瀏覽器分頁只算一次，爬蟲不算。
 */
export default function Stats() {
  const [adminKey, setAdminKey] = useState(null);
  const [data, setData] = useState(null);
  const [range, setRange] = useState(30);
  // 選取的範圍 { from, to }：點長條（一天或一週）或點月曆上的一天；null 是沒選
  const [selection, setSelection] = useState(null);
  const [month, setMonth] = useState(null); // 月曆顯示的月份 YYYY-MM，null 是今天所在的月
  const [message, setMessage] = useState('');

  useEffect(() => {
    setAdminKey(readStoredAdminKey());
  }, []);

  useEffect(() => {
    if (!adminKey) return;
    let alive = true;
    fetch(`${commentsConfig.apiUrl}/visits/daily?days=366`, { headers: { Authorization: adminKey } })
      .then((res) => {
        if (res.status === 401) throw new Error('金鑰錯誤或已更換，請重新登入。');
        if (!res.ok) throw new Error(`讀取失敗（HTTP ${res.status}）`);
        return res.json();
      })
      .then((json) => alive && setData(json))
      .catch((err) => {
        if (!alive) return;
        setMessage(err.message);
        if (err.message.startsWith('金鑰')) setAdminKey(null);
      });
    return () => {
      alive = false;
    };
  }, [adminKey]);

  const login = async () => {
    const key = window.prompt('請輸入站長通關密語：');
    if (!key) return;
    try {
      const res = await fetch(`${commentsConfig.apiUrl}/verify`, { headers: { Authorization: key } });
      const result = await res.json();
      if (result.success) {
        storeAdminKey(key);
        document.documentElement.setAttribute('data-site-admin', '');
        setMessage('');
        setAdminKey(key);
      } else {
        setMessage('通關密語不對。');
      }
    } catch {
      setMessage('連線失敗，請稍後再試。');
    }
  };

  const firstDay = data?.days[0]?.day;
  // 已有紀錄的天數；範圍按鈕只留「會比上一個範圍多看到資料」的，資料不夠時切換沒有差別
  const recordedDays = useMemo(
    () => (data ? fillDays(data.days, data.today, 366).length : 0),
    [data]
  );
  const ranges = RANGES.filter((r, i) => i === 0 || RANGES[i - 1] < recordedDays);
  const effectiveRange = ranges.includes(range) ? range : ranges[ranges.length - 1];
  const days = useMemo(
    () => (data ? fillDays(data.days, data.today, effectiveRange) : []),
    [data, effectiveRange]
  );
  const weekly = effectiveRange > WEEKLY_AFTER;
  const buckets = useMemo(() => toBuckets(days, weekly), [days, weekly]);
  const counts = useMemo(() => new Map((data?.days ?? []).map((d) => [d.day, d.count])), [data]);

  // 從長條圖選了某一天或某一週，月曆跟著翻到那個月
  const select = (next) => {
    setSelection(next);
    if (next) setMonth(next.to.slice(0, 7));
  };

  // 摘要只算完整的日子（排除今天和開始記錄的第一天）
  const summary = useMemo(() => {
    if (!data) return null;
    const all = fillDays(data.days, data.today, 366);
    const full = all.filter((d) => d.day !== data.today && d.day !== firstDay);
    const last7 = full.slice(-7);
    const last30 = full.slice(-30);
    const avg = (list) => (list.length ? Math.round(list.reduce((s, d) => s + d.count, 0) / list.length) : 0);
    return {
      today: all.find((d) => d.day === data.today)?.count ?? 0,
      avg7: avg(last7),
      sum30: last30.reduce((s, d) => s + d.count, 0),
      total: data.total,
    };
  }, [data, firstDay]);

  return (
    <Layout title="瀏覽數" description="站長的每日瀏覽數">
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <main className="container margin-vert--lg" style={{ maxWidth: 820 }}>
        <h1>每日瀏覽數</h1>
        {!adminKey ? (
          <>
            <p>這裡只給站長看。</p>
            <button type="button" className="button button--primary" onClick={login}>
              站長登入
            </button>
            {message && <p style={{ marginTop: '1rem' }}>{message}</p>}
          </>
        ) : !data ? (
          <p>{message || '載入中…'}</p>
        ) : (
          <>
            <div className={styles.tiles}>
              <div className={styles.tile}>
                <div className={styles.tileLabel}>今天（台灣時間）</div>
                <div className={styles.tileValue}>{fmt(summary.today)}</div>
              </div>
              <div className={styles.tile}>
                <div className={styles.tileLabel}>近 7 天日平均</div>
                <div className={styles.tileValue}>{fmt(summary.avg7)}</div>
              </div>
              <div className={styles.tile}>
                <div className={styles.tileLabel}>近 30 天合計</div>
                <div className={styles.tileValue}>{fmt(summary.sum30)}</div>
              </div>
              <div className={styles.tile}>
                <div className={styles.tileLabel}>累計</div>
                <div className={styles.tileValue}>{fmt(summary.total)}</div>
              </div>
            </div>

            {ranges.length > 1 && (
              <div className={styles.controls} role="group" aria-label="時間範圍">
                {ranges.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`button button--sm ${r === effectiveRange ? 'button--primary' : 'button--secondary'}`}
                    aria-pressed={r === effectiveRange}
                    onClick={() => setRange(r)}
                  >
                    {r} 天
                  </button>
                ))}
              </div>
            )}

            <BarChart
              buckets={buckets}
              weekly={weekly}
              today={data.today}
              firstDay={firstDay}
              selection={selection}
              onSelect={select}
            />

            <p style={{ fontSize: 13, marginTop: '1rem', color: 'var(--ifm-color-emphasis-700)' }}>
              每日紀錄從 {firstDay} 開始；淡色是不完整的日子或週（今天、開始記錄的第一天）。
              同一個瀏覽器分頁只算一次，爬蟲不算。點長條或月曆上的日子，下面會列出那段期間的頁面分佈，再點一次取消。
            </p>

            {firstDay && (
              <MonthCalendar
                counts={counts}
                firstDay={firstDay}
                today={data.today}
                selection={selection}
                onSelect={setSelection}
                month={month ?? data.today.slice(0, 7)}
                onMonthChange={setMonth}
              />
            )}

            {days.length > 0 && (
              <PageBreakdown
                adminKey={adminKey}
                from={selection?.from ?? days[0].day}
                to={selection?.to ?? data.today}
                label={selection ? rangeLabel(selection.from, selection.to) : `近 ${days.length} 天`}
              />
            )}
          </>
        )}
      </main>
    </Layout>
  );
}
