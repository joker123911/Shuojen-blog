// 從 FreshRSS 下載訂閱清單（OPML），覆寫 src/data/subscriptions.opml。
//
// 走 FreshRSS 的 Google Reader API：先用 API 密碼登入（ClientLogin），
// 再呼叫 subscription/export。輸出的 OPML 跟網頁「匯出」的檔案格式相同，
// 所以 scripts/prepare-data.js 不用改。
//
// 需要在專案根目錄的 .env 設定（參考 .env.example）：
//   FRESHRSS_URL=http://140.238.34.63
//   FRESHRSS_USER=帳號
//   FRESHRSS_API_PASSWORD=「設定 → 個人資料 → API 密碼」那一組（不是登入密碼）
//
// 任何失敗（沒有 .env、連不到伺服器、密碼錯誤）都只印警告並沿用舊檔，
// 一律以 exit code 0 結束，不會擋住 npm run push。
//
// 用法：node scripts/fetch-opml.js
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const ENV_FILE = path.join(ROOT_DIR, '.env');
const OPML_FILE = path.join(ROOT_DIR, 'src/data/subscriptions.opml');
const TIMEOUT_MS = 10000;

function log(msg) {
  console.log(`[fetch-opml] ${msg}`);
}

// 簡易 .env 解析，免得為此加 dotenv 依賴。已存在的環境變數優先。
function loadEnv() {
  if (!fs.existsSync(ENV_FILE)) return;
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let value = m[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

// 比對內容時忽略每次都會變的建立時間，避免沒改訂閱也產生 git 變更。
function normalize(xml) {
  return xml.replace(/<dateCreated>[^<]*<\/dateCreated>/, '').replace(/\r\n/g, '\n').trim();
}

async function main() {
  loadEnv();
  const base = (process.env.FRESHRSS_URL || '').replace(/\/+$/, '');
  const user = process.env.FRESHRSS_USER;
  const pass = process.env.FRESHRSS_API_PASSWORD;
  if (!base || !user || !pass) {
    log('未設定 FRESHRSS_URL / FRESHRSS_USER / FRESHRSS_API_PASSWORD，沿用現有的 subscriptions.opml');
    return;
  }
  const api = `${base}/api/greader.php`;

  const loginRes = await fetch(`${api}/accounts/ClientLogin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ Email: user, Passwd: pass }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const loginText = await loginRes.text();
  const auth = loginText.match(/^Auth=(.+)$/m);
  if (!loginRes.ok || !auth) {
    throw new Error(`登入失敗（HTTP ${loginRes.status}），請確認帳號與 API 密碼`);
  }

  const exportRes = await fetch(`${api}/reader/api/0/subscription/export`, {
    headers: { Authorization: `GoogleLogin auth=${auth[1].trim()}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const xml = await exportRes.text();
  if (!exportRes.ok || !/<opml[\s>]/.test(xml) || !/<outline\b/.test(xml)) {
    throw new Error(`匯出失敗（HTTP ${exportRes.status}），回傳的不是有效的 OPML`);
  }

  const old = fs.existsSync(OPML_FILE) ? fs.readFileSync(OPML_FILE, 'utf8') : '';
  if (normalize(old) === normalize(xml)) {
    log('訂閱清單沒有變化');
    return;
  }
  fs.writeFileSync(OPML_FILE, xml);
  const count = (xml.match(/<outline\b[^>]*\bxmlUrl=/g) || []).length;
  log(`已更新 subscriptions.opml（${count} 個訂閱）`);
}

main().catch((err) => {
  const reason = err.name === 'TimeoutError' ? '連線逾時' : err.cause?.code ? `連不到伺服器（${err.cause.code}）` : err.message;
  log(`無法從 FreshRSS 取得訂閱清單：${reason}；沿用現有檔案`);
});
