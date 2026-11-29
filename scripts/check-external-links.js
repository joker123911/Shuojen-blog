// 外部連結死鏈檢查（站內連結請用 check-broken-links.js）。
//
// 掃描 blog、photoblog、docs、src/pages 的 .md/.mdx，逐一檢查外部連結是否還連得到；
// 失效的連結會順便向網路時光機（archive.org）查詢有沒有存檔，附上建議替換的網址。
// 只產生報告，不會修改任何文章：有些網站只是暫時掛掉或擋自動程式，替換與否請自己判斷。
//
// 用法：
//   npm run check:external                 檢查全站
//   npm run check:external -- blog/2025    只檢查路徑包含 blog/2025 的檔案
//   npm run check:external -- --no-archive 不查 archive.org 存檔
//   npm run check:external -- --all        連「可能失效」（403、逾時等）也查存檔
const fs = require('fs');
const path = require('path');

const WORKSPACE = path.resolve(__dirname, '..');
const SCAN_DIRS = ['blog', 'photoblog', 'docs', 'src/pages'];
const OWN_DOMAINS = ['shuojen.com', 'shuojen.site'];
// 範例網址、本機網址等不需要檢查
const SKIP_HOSTS = ['localhost', '127.0.0.1', 'example.com', 'example.org'];
// 一律擋自動程式（回 401／403）的網站，檢查不出結果只會變雜訊，直接略過
const BOT_BLOCKED_HOSTS = ['unsplash.com', 'lichess.org'];
// 短網址本來就會轉到別的網域，不算「搬家」
const SHORTENER_HOSTS = ['maps.app.goo.gl', 'goo.gl', 'bit.ly', 't.co', 'reurl.cc', 'pse.is', 'lihi.cc', 'youtu.be'];

const TIMEOUT_MS = 15000;
const CONCURRENCY = 8;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const args = process.argv.slice(2);
const NO_ARCHIVE = args.includes('--no-archive');
const ARCHIVE_ALL = args.includes('--all');
const filters = args.filter((a) => !a.startsWith('--')).map((a) => a.replace(/\\/g, '/'));

// ---------- 掃描檔案 ----------

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.mdx?$/.test(ent.name)) out.push(p);
  }
  return out;
}

// 程式碼區塊與行內程式碼裡的網址不算連結；換成空白但保留換行，行號才會準
function maskCode(text) {
  const blank = (s) => s.replace(/[^\r\n]/g, ' ');
  return text
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, blank)
    .replace(/`[^`\n]+`/g, blank);
}

// 從檔名推文章日期（blog/2025-09-16-xxx/ → 20250916），給 archive.org 找最接近當時的存檔
function postDate(rel) {
  const m = rel.match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}${m[2]}${m[3]}` : '';
}

// [文字](網址) 另外處理（見 markdownLinks），因為網址本身可能有括號，例如維基百科的「_(電影)」
const LINK_PATTERNS = [
  /<(https?:\/\/[^>\s]+)>/g, // <網址>
  /\b(?:href|src)=["'](https?:\/\/[^"']+)["']/g, // href="網址"、src="網址"
  /^\s*\[[^\]]+\]:\s*(https?:\/\/\S+)/gm, // [ref]: 網址
];

// 找出 [文字](網址)：從 "](" 後面開始，括號要成對，遇到空白或對應的 ")" 才結束
function* markdownLinks(text) {
  const re = /\]\((https?:\/\/)/g;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index + 2;
    let depth = 0;
    let i = start;
    for (; i < text.length; i++) {
      const c = text[i];
      if (/\s/.test(c)) break;
      if (c === '(') depth++;
      else if (c === ')') {
        if (depth === 0) break;
        depth--;
      }
    }
    yield { url: text.slice(start, i), index: m.index };
  }
}

function cleanUrl(url) {
  return url.replace(/["']$/, '');
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

const matchesHost = (host, list) => list.some((d) => host === d || host.endsWith(`.${d}`));

function isSkipped(url) {
  const host = hostOf(url);
  if (!host || SKIP_HOSTS.includes(host)) return true;
  return matchesHost(host, [...OWN_DOMAINS, ...BOT_BLOCKED_HOSTS]);
}

function collectLinks() {
  const links = new Map(); // url -> [{file, line, date}]
  const add = (url, rel, text, index) => {
    if (isSkipped(url)) return;
    const line = text.slice(0, index).split('\n').length;
    if (!links.has(url)) links.set(url, []);
    links.get(url).push({ file: rel, line, date: postDate(rel) });
  };

  for (const dir of SCAN_DIRS) {
    for (const file of walk(path.join(WORKSPACE, dir))) {
      const rel = path.relative(WORKSPACE, file).replace(/\\/g, '/');
      if (filters.length && !filters.some((f) => rel.includes(f))) continue;
      const text = maskCode(fs.readFileSync(file, 'utf8'));

      for (const { url, index } of markdownLinks(text)) add(cleanUrl(url), rel, text, index);
      for (const re of LINK_PATTERNS) {
        for (const m of text.matchAll(re)) add(cleanUrl(m[1]), rel, text, m.index);
      }
      // <YouTube id="..." /> 元件也一併檢查影片是否還在
      for (const m of text.matchAll(/<YouTube\b[^>]*\bid=["']([\w-]{11})["']/g)) {
        add(`https://www.youtube.com/watch?v=${m[1]}`, rel, text, m.index);
      }
    }
  }
  return links;
}

// ---------- 檢查連結 ----------

async function request(url, method) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8' },
    });
    res.body?.cancel().catch(() => {});
    return { status: res.status, finalUrl: res.url };
  } finally {
    clearTimeout(timer);
  }
}

function youtubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12);
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {}
  return null;
}

// 結果分類：ok 正常、dead 確定失效、maybe 可能失效（被擋、逾時、伺服器錯誤）
async function checkUrl(url) {
  // YouTube 影片下架或設為私人時頁面仍回 200，改用 oEmbed 判斷
  const yt = youtubeId(url);
  if (yt) {
    try {
      const { status } = await request(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${yt}`, 'GET');
      if (status === 200) return { kind: 'ok' };
      if (status === 401 || status === 403) return { kind: 'dead', reason: '影片已設為私人或禁止嵌入' };
      if (status === 404 || status === 400) return { kind: 'dead', reason: '影片已刪除或不存在' };
      return { kind: 'maybe', reason: `YouTube 回應 ${status}` };
    } catch (e) {
      return { kind: 'maybe', reason: `YouTube 查詢失敗（${e.cause?.code || e.name}）` };
    }
  }

  let res;
  try {
    res = await request(url, 'HEAD');
    // 很多網站不支援 HEAD 或對 HEAD 回錯，改用 GET 再試一次
    if (res.status >= 400) res = await request(url, 'GET');
  } catch {
    try {
      res = await request(url, 'GET');
    } catch (e) {
      const code = e.cause?.code || e.name;
      if (['ENOTFOUND', 'EAI_AGAIN'].includes(code)) return { kind: 'dead', reason: '網域不存在（DNS 查不到）' };
      if (code === 'ECONNREFUSED') return { kind: 'dead', reason: '連線被拒' };
      if (code === 'AbortError') return { kind: 'maybe', reason: `逾時（${TIMEOUT_MS / 1000} 秒）` };
      if (/CERT|SSL|TLS/i.test(code)) return { kind: 'maybe', reason: `憑證錯誤（${code}）` };
      return { kind: 'maybe', reason: `連線失敗（${code}）` };
    }
  }

  const { status, finalUrl } = res;
  if (status === 404 || status === 410) return { kind: 'dead', reason: `HTTP ${status}` };
  if (status >= 400) return { kind: 'maybe', reason: `HTTP ${status}${status === 403 || status === 429 ? '（可能是擋自動程式）' : ''}` };

  // 轉址到別的網域：可能是搬家，也可能是網域過期被停放，提醒看一下（短網址除外）
  if (matchesHost(hostOf(url), SHORTENER_HOSTS)) return { kind: 'ok' };
  try {
    const from = new URL(url).hostname.replace(/^www\./, '');
    const to = new URL(finalUrl).hostname.replace(/^www\./, '');
    if (from !== to) return { kind: 'moved', reason: `轉址到 ${finalUrl}` };
  } catch {}
  return { kind: 'ok' };
}

// ---------- 網路時光機 ----------

async function findArchive(url, date) {
  const api = `https://archive.org/wayback/available?url=${encodeURIComponent(url)}${date ? `&timestamp=${date}` : ''}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      const res = await fetch(api, { signal: ctrl.signal, headers: { 'User-Agent': 'blog-link-checker' } });
      clearTimeout(timer);
      if (!res.ok) continue;
      const snap = (await res.json())?.archived_snapshots?.closest;
      return snap?.available ? snap.url.replace(/^http:/, 'https:') : null;
    } catch {}
  }
  return undefined; // 查詢失敗（不是沒有存檔）
}

// ---------- 主程式 ----------

async function pool(items, worker) {
  let i = 0;
  let done = 0;
  const run = async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx]);
      done++;
      if (process.stdout.isTTY) process.stdout.write(`\r[外部連結] 檢查中 ${done}/${items.length}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, run));
  if (process.stdout.isTTY) process.stdout.write('\r\x1b[K');
}

function printGroup(title, entries, links, showArchive) {
  if (!entries.length) return;
  console.log(`\n${title}（${entries.length}）`);
  for (const { url, reason, archive } of entries) {
    console.log(`\n  ${url}`);
    console.log(`    原因：${reason}`);
    for (const { file, line } of links.get(url)) console.log(`    位置：${file}:${line}`);
    if (!showArchive || NO_ARCHIVE) continue;
    if (archive) console.log(`    存檔：${archive}`);
    else if (archive === null) console.log('    存檔：archive.org 沒有存檔');
    else console.log('    存檔：查詢失敗，可稍後再跑一次');
  }
}

(async () => {
  const start = Date.now();
  const links = collectLinks();
  const urls = [...links.keys()];
  if (!urls.length) {
    console.log('[外部連結] 沒有找到要檢查的外部連結');
    return;
  }
  console.log(`[外部連結] 共 ${urls.length} 個不重複的外部連結，開始檢查…`);

  const results = new Map();
  await pool(urls, async (url) => results.set(url, await checkUrl(url)));

  const pick = (kind) => urls.filter((u) => results.get(u).kind === kind).map((u) => ({ url: u, ...results.get(u) }));
  const dead = pick('dead');
  const maybe = pick('maybe');
  const moved = pick('moved');

  if (!NO_ARCHIVE) {
    const targets = ARCHIVE_ALL ? [...dead, ...maybe] : dead;
    if (targets.length) console.log(`[外部連結] 向 archive.org 查詢 ${targets.length} 個連結的存檔…`);
    // archive.org 對大量請求會限流，一次一個慢慢查
    for (const entry of targets) {
      const dates = links.get(entry.url).map((l) => l.date).filter(Boolean).sort();
      entry.archive = await findArchive(entry.url, dates[0]);
    }
  }

  printGroup('✖ 確定失效', dead, links, true);
  printGroup('？ 可能失效（請手動點開確認）', maybe, links, ARCHIVE_ALL);
  printGroup('↪ 轉址到其他網域（可能搬家，也可能網域已被停放）', moved, links, false);

  const secs = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `\n[外部連結] 完成：${urls.length} 個連結，失效 ${dead.length}、可能失效 ${maybe.length}、轉址 ${moved.length}，耗時 ${secs} 秒`,
  );
})();
