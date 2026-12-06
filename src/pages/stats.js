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

function DailyChart({ days, today, firstDay }) {
  const [active, setActive] = useState(null);
  const max = niceMax(Math.max(...days.map((d) => d.count), 1));
  const shown = active ?? days[days.length - 1];
  const isPartial = (day) => day === today || day === firstDay;

  return (
    <>
      <div className={styles.readout} aria-live="polite">
        {shown && (
          <>
            {shown.day}：<strong>{fmt(shown.count)}</strong> 人次
            {shown.day === today && '（今天，尚未結束）'}
            {shown.day === firstDay && shown.day !== today && '（開始記錄的第一天，不完整）'}
          </>
        )}
      </div>
      <div className={styles.chart} onMouseLeave={() => setActive(null)}>
        {[0.5, 1].map((f) => (
          <div key={f} className={styles.gridline} style={{ bottom: `${f * 100}%` }}>
            <span className={styles.gridLabel}>{fmt(max * f)}</span>
          </div>
        ))}
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            className={[
              styles.col,
              active?.day === d.day ? styles.active : '',
              isPartial(d.day) ? styles.partial : '',
            ].join(' ')}
            aria-label={`${d.day} ${d.count} 人次`}
            onMouseEnter={() => setActive(d)}
            onFocus={() => setActive(d)}
            onBlur={() => setActive(null)}
          >
            <span className={styles.bar} style={{ height: `${(d.count / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className={styles.axis}>
        <span>{days[0]?.day}</span>
        <span>{days[days.length - 1]?.day}</span>
      </div>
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

            <DailyChart days={days} today={data.today} firstDay={firstDay} />

            <p style={{ fontSize: 13, marginTop: '1rem', color: 'var(--ifm-color-emphasis-700)' }}>
              每日紀錄從 {firstDay} 開始；淡色長條是不完整的日子（今天、開始記錄的第一天）。
              同一個瀏覽器分頁只算一次，爬蟲不算。
            </p>

            <details>
              <summary>表格</summary>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>人次</th>
                  </tr>
                </thead>
                <tbody>
                  {[...days].reverse().map((d) => (
                    <tr key={d.day}>
                      <td>{d.day}</td>
                      <td>{fmt(d.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </main>
    </Layout>
  );
}
