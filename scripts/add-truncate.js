// 替還沒有截斷標記的部落格文章加上 {/* truncate */}，讓 /blog 列表只顯示開頭摘要與「閱讀更多」。
//
// 位置：跳過 import，保留開頭的提示框、標題、圖片，到第一段正文後截斷；
// 碰到互動元件（棋盤等）或程式碼區塊就在它前面截斷；截斷點後面沒有內容的短文不加。
//
// 用法：
//   node scripts/add-truncate.js            預演：列出每篇會截斷在哪裡，不改檔案
//   node scripts/add-truncate.js --write    實際寫入
//   node scripts/add-truncate.js --write blog/2026-11-28-queen_vs_rook   只處理指定資料夾
const fs = require('fs');
const path = require('path');

const MARKER = '{/* truncate */}'; // 網站開了 future.v4，MDX 不接受 <!-- --> 註解
const HAS_MARKER = /<!--\s*truncate\s*-->|\{\/\*\s*truncate\s*\*\/\}/;
const MAX_LEAD_BLOCKS = 4; // 第一段正文之前最多保留幾個區塊（提示框、標題、圖片）

/** 把本文切成區塊（以空行分隔），程式碼、提示框、跨行的 JSX 與樣板字串不會被切開。 */
function splitBlocks(lines) {
  const blocks = [];
  let cur = null;
  let fence = null; // ``` 或 ~~~
  let admonition = 0; // ::: 的層數
  let backticks = 0; // JSX 屬性裡跨行的樣板字串
  let jsxDepth = 0;
  let esm = false; // 目前區塊是 import/export 敘述（例如文章裡的 export const 元件）
  let esmDepth = 0; // import/export 裡還沒配對的括號數

  const open = () =>
    cur === null || fence || admonition > 0 || backticks % 2 === 1 || jsxDepth > 0 || (esm && esmDepth > 0);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (t === '' && !open()) {
      if (cur) blocks.push(cur);
      cur = null;
      continue;
    }
    if (t === '' && cur === null) continue;
    if (!cur) {
      cur = { start: i, end: i, lines: [] };
      esm = /^(import|export)\s/.test(t);
      esmDepth = 0;
    }
    cur.lines.push(line);
    cur.end = i;

    if (esm) {
      // JS 程式碼：只看括號配對，配對完才算結束（裡面的空行、JSX、反引號都不另外處理）
      const code = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '').replace(/\/\/.*$/, '');
      esmDepth += (code.match(/[{([]/g) || []).length - (code.match(/[})\]]/g) || []).length;
      continue;
    }

    if (fence) {
      if (t.startsWith(fence)) fence = null;
      continue;
    }
    const f = t.match(/^(```|~~~)/);
    if (f && backticks % 2 === 0) {
      fence = f[1];
      continue;
    }
    if (/^:::+\s*\w/.test(t)) admonition++;
    else if (/^:::+\s*$/.test(t) && admonition > 0) admonition--;

    // 不在程式碼區塊裡：計算樣板字串的反引號與 JSX 標籤的開合（行內 `code` 成對出現，不影響奇偶）
    backticks += (line.match(/`/g) || []).length;
    if (backticks % 2 === 0) {
      const opens = (line.match(/<([A-Za-z][\w.]*)(?=[\s>])/g) || []).length;
      const selfClose = (line.match(/\/>/g) || []).length;
      const closes = (line.match(/<\/[A-Za-z][\w.]*\s*>/g) || []).length;
      // 一行內 <Tag ...> 沒有在同一行關閉，視為跨行的 JSX 區塊
      jsxDepth = Math.max(0, jsxDepth + opens - selfClose - closes);
      // 多行屬性 <Tag\n  a="1"\n/> 的開頭行：只有 <Tag 沒有 >
      if (/^<[A-Z][\w.]*\s*$/.test(t)) jsxDepth = Math.max(jsxDepth, 1);
    }
  }
  if (cur) blocks.push(cur);
  return blocks;
}

const isImageLine = (t) => /^!\[/.test(t) || /^<img[\s>]/.test(t);

/** 提示框區塊裡，結尾 ::: 之後還有沒有接著寫正文（中間沒空行） */
function textAfterAdmonition(lines) {
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^:::+\s*\w/.test(t)) depth++;
    else if (/^:::+\s*$/.test(t) && depth > 0 && --depth === 0) {
      return lines.slice(i + 1).some((l) => l.trim() !== '');
    }
  }
  return false;
}

function classify(block) {
  const t = block.lines[0].trim();
  const rest = block.lines.slice(1).map((l) => l.trim()).filter(Boolean);
  if (/^(import|export)\s/.test(t)) return 'import';
  if (/^<Head[\s>]/.test(t)) return 'head';
  if (/^\{\/\*/.test(t) && block.lines.join('\n').trim().endsWith('*/}')) return 'comment';
  // 標題、圖片、提示框後面沒空行就接著正文：整塊算正文
  if (/^:::/.test(t)) return textAfterAdmonition(block.lines) ? 'text' : 'admonition';
  if (/^(```|~~~)/.test(t)) return 'code';
  if (/^#{1,6}\s/.test(t)) return rest.some((l) => !/^#{1,6}\s/.test(l)) ? 'text' : 'heading';
  if (isImageLine(t)) return rest.some((l) => !isImageLine(l)) ? 'text' : 'image';
  if (/^<(video|iframe|audio)[\s>]/i.test(t)) return 'media';
  if (/^<[A-Za-z]/.test(t)) return 'component';
  if (/^(---|\*\*\*|___)\s*$/.test(t)) return 'rule';
  if (/^\|/.test(t)) return 'table';
  return 'text'; // 段落、清單、引用
}

/** 回傳要插入截斷標記的行號（插在這一行之前）；不需要截斷時回傳 null。 */
function findCut(body) {
  const lines = body.split('\n');
  const blocks = splitBlocks(lines);
  let lead = 0;
  let images = 0;
  let cutBlock = null; // 截斷點之後的第一個區塊
  for (let b = 0; b < blocks.length; b++) {
    const kind = classify(blocks[b]);
    if (kind === 'import' || kind === 'head' || kind === 'comment') continue;
    if (['component', 'code', 'media', 'table'].includes(kind)) {
      cutBlock = b;
      break;
    }
    if (kind === 'image') {
      // 摘要最多帶一張圖：一個區塊裡連續好幾張，或第二個圖片區塊，都在第二張前截斷
      if (images > 0) {
        cutBlock = b;
        break;
      }
      images++;
      if (blocks[b].lines.filter((l) => l.trim()).length > 1) {
        return { line: blocks[b].start + 1, lines, blocks, cutBlock: b };
      }
    }
    if (kind === 'text') {
      cutBlock = b + 1;
      break;
    }
    lead++;
    if (lead >= MAX_LEAD_BLOCKS) {
      cutBlock = b + 1;
      break;
    }
  }
  if (cutBlock === null || cutBlock >= blocks.length) return null; // 短文：截斷點後面沒東西
  // 截斷點之前至少要有一個看得到的區塊
  const before = blocks.slice(0, cutBlock).filter((bl) => !['import', 'head', 'comment'].includes(classify(bl)));
  if (before.length === 0) return null;
  return { line: blocks[cutBlock].start, lines, blocks, cutBlock };
}

function processFile(file, write) {
  const raw = fs.readFileSync(file, 'utf8');
  if (HAS_MARKER.test(raw)) return { file, status: 'has-marker' };
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const src = raw.replace(/\r\n/g, '\n');
  const fm = src.match(/^---\n[\s\S]*?\n---\n/);
  const head = fm ? fm[0] : '';
  const body = src.slice(head.length);
  const cut = findCut(body);
  if (!cut) return { file, status: 'short' };
  const { lines, line } = cut;
  const before = lines.slice(0, line);
  const gap = before.length && before[before.length - 1].trim() !== '' ? [''] : [];
  const out = [...before, ...gap, MARKER, '', ...lines.slice(line)];
  const preview = lines
    .slice(0, line)
    .join('\n')
    .replace(/^(import|export)\s.*$/gm, '')
    .trim();
  if (write) fs.writeFileSync(file, (head + out.join('\n')).replace(/\n/g, eol));
  return { file, status: 'cut', preview };
}

function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const targets = args.filter((a) => !a.startsWith('--'));
  const root = path.join(__dirname, '..', 'blog');
  const dirs = targets.length
    ? targets.map((t) => path.resolve(t))
    : fs.readdirSync(root).map((d) => path.join(root, d));
  const results = [];
  for (const dir of dirs) {
    const file = path.join(dir, 'index.md');
    if (fs.existsSync(file)) results.push(processFile(file, write));
  }
  const count = (s) => results.filter((r) => r.status === s).length;
  for (const r of results.filter((x) => x.status === 'cut')) {
    console.log(`\n=== ${path.relative(process.cwd(), r.file)}`);
    console.log(r.preview.length > 300 ? r.preview.slice(0, 300) + ' …' : r.preview);
  }
  console.log(`\n[截斷] ${write ? '已寫入' : '預演'}：加標記 ${count('cut')} 篇、原本就有 ${count('has-marker')} 篇、短文不加 ${count('short')} 篇`);
  const short = results.filter((r) => r.status === 'short').map((r) => path.basename(path.dirname(r.file)));
  if (short.length) console.log('[截斷] 短文：' + short.join(', '));
}

if (require.main === module) main();
module.exports = { findCut, splitBlocks, classify };
