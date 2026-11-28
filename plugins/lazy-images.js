/**
 * remark 外掛：替 Markdown 裡手寫的 <img>（例如 <img src={require('./001.jpg').default} />）
 * 補上 loading="lazy" 與 decoding="async"。
 *
 * 為什麼需要：`![](./x.jpg)` 會經過 Docusaurus 的 MDXImg 元件，本來就有延遲載入；
 * 手寫的 <img> 不會，React 19 又會替這些「非延遲載入」的圖片在 <head> 加 <link rel="preload">，
 * Cloudflare 再把它轉成 Early Hints，結果整篇文章的圖片都跟 CSS、JS 搶頻寬
 * （中文檔名在 HTTP 標頭裡還會變成亂碼網址，多一個 404）。
 *
 * 哪些圖片維持立即載入：
 * - 有截斷標記 {/* truncate *\/} 的文章：標記前面的圖片（/blog 列表摘要看得到的那張）
 * - 沒有截斷標記的頁面：第一張圖
 * 已經寫了 loading 的 <img> 不會被改動。
 *
 * 要放在 beforeDefaultRemarkPlugins：之後 Docusaurus 會把 ![]() 也轉成 <img>，那些已經有延遲載入。
 */
const TRUNCATE = /^\s*\/\*\s*truncate\s*\*\/\s*$/;

const isImg = (node) =>
  (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === 'img';
const isMarker = (node) => node.type === 'mdxFlowExpression' && TRUNCATE.test(node.value || '');

function remarkLazyImages() {
  return (tree) => {
    // 依文件順序列出手寫 <img> 與截斷標記
    const items = [];
    const walk = (node) => {
      if (isMarker(node)) items.push({marker: true});
      else if (isImg(node)) items.push({node});
      if (node.children) node.children.forEach(walk);
    };
    walk(tree);

    const hasMarker = items.some((i) => i.marker);
    let beforeFold = true; // 還在「首屏」（截斷標記前，或沒有標記時的第一張圖）
    let imgCount = 0;
    for (const item of items) {
      if (item.marker) {
        beforeFold = false;
        continue;
      }
      imgCount++;
      const eager = hasMarker ? beforeFold : imgCount === 1;
      if (eager) continue;
      const attrs = item.node.attributes || (item.node.attributes = []);
      const has = (name) => attrs.some((a) => a.type === 'mdxJsxAttribute' && a.name === name);
      if (has('loading')) continue;
      attrs.push({type: 'mdxJsxAttribute', name: 'loading', value: 'lazy'});
      if (!has('decoding')) attrs.push({type: 'mdxJsxAttribute', name: 'decoding', value: 'async'});
    }
  };
}

module.exports = {remarkLazyImages};
