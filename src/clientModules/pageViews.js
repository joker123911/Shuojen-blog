/**
 * 每頁瀏覽數：每次換頁後告訴 Worker「這一頁被看了」，/stats 用來看每天的瀏覽分佈在哪些頁面。
 *
 * 計算方式跟頁尾的全站人次一致：同一個瀏覽器分頁、同一個頁面只算一次（重新整理不重複算），
 * 爬蟲由 Worker 過濾，本機 npm start / serve 不送。
 * 所以「某頁某天 N 次」= 那天有 N 個瀏覽器分頁打開過這一頁；各頁加總會比全站人次多（一個人會看好幾頁）。
 */
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import commentsConfig from '@site/src/config/comments.json';
import { COUNTED_HOSTS } from '@site/src/components/VisitCounter';

const COUNTED_KEY = 'page_views_counted';
// 站長頁面不算，不然自己看統計也會被算進去
const SKIPPED_PATHS = ['/stats', '/drafts'];

function readCounted() {
  try {
    return new Set(JSON.parse(window.sessionStorage.getItem(COUNTED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function saveCounted(set) {
  try {
    window.sessionStorage.setItem(COUNTED_KEY, JSON.stringify([...set]));
  } catch {
    // 存不了就算了，頂多重新整理時多算一次
  }
}

// trailingSlash 是 false，但手打網址還是可能帶斜線；統一去掉，首頁維持 /
function normalize(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

function report(pathname) {
  if (!COUNTED_HOSTS.includes(window.location.hostname)) return;
  const path = normalize(pathname);
  if (SKIPPED_PATHS.includes(path)) return;
  const counted = readCounted();
  if (counted.has(path)) return;
  counted.add(path);
  saveCounted(counted);
  // 不帶 body 和自訂標頭，是「簡單請求」，不會觸發 CORS 預檢；keepalive 讓馬上離開的瀏覽也送得出去
  fetch(`${commentsConfig.apiUrl}/visits/page?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    keepalive: true,
  }).catch(() => {});
}

// 首次載入也會觸發；只換 #hash 時 pathname 沒變，不算
export function onRouteDidUpdate({ location, previousLocation }) {
  if (!ExecutionEnvironment.canUseDOM) return;
  if (previousLocation && previousLocation.pathname === location.pathname) return;
  report(location.pathname);
}
