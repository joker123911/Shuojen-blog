// 站內「捲到指定文字」連結（網址含 #:~:text=）要寫成 <a href>，不能用 Markdown 的 [文字](網址)。
//
// 原因：Markdown 連結會變成 Docusaurus 的 <Link>，站內換頁不重新載入整頁，
// 瀏覽器只有真正載入頁面時才會處理 :~:text=，所以點了不會捲到那段文字；
// 建置時 Docusaurus 也會把 #:~:text=… 當成頁面上的元素 id 去找，找不到就報「broken anchors」警告。
// 寫成 <a href> 就是一般連結：點了重新載入整頁，瀏覽器會捲到文字，Docusaurus 也不檢查它。
//
// 外站連結本來就會重新載入整頁，維持 Markdown 寫法即可，這裡不處理。

// 跟 check-broken-links.js 同一個 Markdown 連結 regex：[文字](網址)，支援巢狀圖片與網址內成對括號
const MARKDOWN_LINK = /!?\[((?:[^\[\]\r\n]|\[[^\]]*\])*)\]\(((?:[^()\r\n]|\([^()\r\n]*\))+)\)/g;

/** 網址的 # 後面有沒有 :~: 文字片段指令（#:~:text=… 或 #標題:~:text=…） */
function hasTextFragment(url) {
  const hashIndex = url.indexOf('#');
  return hashIndex !== -1 && url.slice(hashIndex).includes(':~:');
}

/** 拆出 Markdown 連結括號裡的網址與 title：(<網址> "title")、(網址 'title') */
function parseTarget(rawTarget) {
  let target = rawTarget.trim();
  let title = null;
  const titleMatch = target.match(/^(\S+)\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\))$/);
  if (titleMatch) {
    target = titleMatch[1];
    title = titleMatch[2] ?? titleMatch[3] ?? titleMatch[4];
  }
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim();
  return { url: target, title };
}

/**
 * 站內網址轉成 <a href> 用的路徑：自有網域的完整網址去掉網域，/ 或 # 開頭的原樣保留。
 * 外站回傳 null；./、../ 這類指向 md 檔的相對路徑也回傳 null（<a href> 不會幫忙轉成網址），
 * 由 kind 區分兩者。
 */
function resolveInternalHref(url, ownDomains) {
  if (/^https?:\/\//i.test(url)) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return { kind: 'external', href: null };
    }
    if (!ownDomains.includes(parsed.hostname.toLowerCase())) return { kind: 'external', href: null };
    return { kind: 'internal', href: `${parsed.pathname}${parsed.search}${parsed.hash}` };
  }
  if (url.startsWith('#')) return { kind: 'internal', href: url };
  if (url.startsWith('/')) {
    const pathname = url.split('#')[0].split('?')[0];
    if (/\.mdx?$/i.test(pathname)) return { kind: 'relative', href: null };
    return { kind: 'internal', href: url };
  }
  return { kind: 'relative', href: null };
}

/** 放進雙引號屬性前，把會切斷屬性的字元換成百分比編碼 / 實體 */
function escapeAttr(value, { isUrl }) {
  return isUrl ? value.replace(/"/g, '%22') : value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * 找出內文裡 Markdown 寫法的站內文字片段連結。
 * @param {string} raw 原始內容
 * @param {string} [masked] 程式碼區塊、註解已遮成空白的內容（長度必須跟 raw 一樣），避免改到程式碼範例
 * @param {string[]} [ownDomains] 自有網域，例如 ['shuojen.com']
 * @returns {{index: number, length: number, label: string, url: string, href: string|null, replacement: string|null}[]}
 *   href / replacement 為 null 代表是相對路徑，無法自動改寫，只能提醒
 */
function findTextFragmentLinks(raw, masked = raw, ownDomains = []) {
  if (masked.length !== raw.length) throw new Error('masked 必須跟 raw 等長');
  const found = [];
  const regex = new RegExp(MARKDOWN_LINK.source, 'g');
  let match;
  while ((match = regex.exec(masked)) !== null) {
    if (match[0].startsWith('!')) continue; // 圖片
    const labelStart = match.index + 1;
    const label = raw.slice(labelStart, labelStart + match[1].length);
    const targetStart = labelStart + match[1].length + 2; // 跳過 "]("
    const { url, title } = parseTarget(raw.slice(targetStart, targetStart + match[2].length));
    if (!hasTextFragment(url)) continue;

    const { kind, href } = resolveInternalHref(url, ownDomains);
    if (kind === 'external') continue;

    const titleAttr = title ? ` title="${escapeAttr(title, { isUrl: false })}"` : '';
    found.push({
      index: match.index,
      length: match[0].length,
      label,
      url,
      href,
      replacement: href === null ? null : `<a href="${escapeAttr(href, { isUrl: true })}"${titleAttr}>${label}</a>`,
    });
  }
  return found;
}

/** 把 findTextFragmentLinks 找到、可改寫的連結換成 <a href>，由後往前替換避免位置跑掉 */
function rewriteTextFragmentLinks(raw, links) {
  return links
    .filter((link) => link.replacement !== null)
    .sort((a, b) => b.index - a.index)
    .reduce((content, { index, length, replacement }) => content.slice(0, index) + replacement + content.slice(index + length), raw);
}

module.exports = { findTextFragmentLinks, rewriteTextFragmentLinks, hasTextFragment };
