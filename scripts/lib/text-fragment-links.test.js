// 執行：npm test
const test = require('node:test');
const assert = require('assert/strict');
const { findTextFragmentLinks, rewriteTextFragmentLinks } = require('./text-fragment-links');

const OWN = ['shuojen.com', 'www.shuojen.com'];
const fix = (raw, masked = raw) => rewriteTextFragmentLinks(raw, findTextFragmentLinks(raw, masked, OWN));

test('站內 / 開頭的文字片段連結改寫成 <a href>，文字與網址原樣保留', () => {
  assert.equal(
    fix('我在[〈格友的部落格〉](/blog/2026/11/08/docusaurus#:~:text=Gou%20的)提到'),
    '我在<a href="/blog/2026/11/08/docusaurus#:~:text=Gou%20的">〈格友的部落格〉</a>提到'
  );
});

test('#標題:~:text= 也算', () => {
  assert.equal(
    fix('[入手 iPad ](/blog/2026/11/23/jottings#ipad:~:text=Apple)之後'),
    '<a href="/blog/2026/11/23/jottings#ipad:~:text=Apple">入手 iPad </a>之後'
  );
});

test('自有網域的完整網址順便去掉網域', () => {
  assert.equal(
    fix('[這篇](https://shuojen.com/blog/2026/11/08/docusaurus#:~:text=abc)'),
    '<a href="/blog/2026/11/08/docusaurus#:~:text=abc">這篇</a>'
  );
  assert.equal(fix('[這篇](https://www.shuojen.com/now#:~:text=abc)'), '<a href="/now#:~:text=abc">這篇</a>');
});

test('同一頁的 #:~:text= 也改寫', () => {
  assert.equal(fix('[上面](#:~:text=abc)'), '<a href="#:~:text=abc">上面</a>');
});

test('外站連結、沒有文字片段的站內連結、圖片都不動', () => {
  const untouched = [
    '[The 學](https://lq7.tw/music/#fnref:1:~:text=abc)',
    '[一般連結](/blog/2026/11/08/docusaurus)',
    '[標題錨點](/blog/2026/11/08/docusaurus#gou)',
    '![圖](/img/a.webp#:~:text=abc)',
    '<a href="/blog/x#:~:text=abc">已經是 a</a>',
  ];
  for (const s of untouched) assert.equal(fix(s), s, s);
});

test('同一行多個連結都改到，位置不會錯亂', () => {
  assert.equal(
    fix('[A](/a#:~:text=1)、[B](https://x.com/#:~:text=2)、[C](/c#:~:text=3)'),
    '<a href="/a#:~:text=1">A</a>、[B](https://x.com/#:~:text=2)、<a href="/c#:~:text=3">C</a>'
  );
});

test('被遮罩的程式碼區塊不改', () => {
  const raw = '`[A](/a#:~:text=1)` 與 [B](/b#:~:text=2)';
  const masked = ' '.repeat(raw.indexOf('與') - 1) + raw.slice(raw.indexOf('與') - 1);
  assert.equal(fix(raw, masked), '`[A](/a#:~:text=1)` 與 <a href="/b#:~:text=2">B</a>');
});

test('相對路徑（指向 md 檔）只回報、不改寫', () => {
  const raw = '[A](./other.md#:~:text=1) [B](/docs/x.md#:~:text=2)';
  const links = findTextFragmentLinks(raw, raw, OWN);
  assert.equal(links.length, 2);
  assert.ok(links.every((l) => l.replacement === null));
  assert.equal(rewriteTextFragmentLinks(raw, links), raw);
});

test('title 與角括號網址', () => {
  assert.equal(fix('[A](</a#:~:text=1> "說明 & 補充")'), '<a href="/a#:~:text=1" title="說明 &amp; 補充">A</a>');
  assert.equal(fix('[A](/a#:~:text=1 \'他說 "好"\')'), '<a href="/a#:~:text=1" title="他說 &quot;好&quot;">A</a>');
});

test('網址裡的雙引號編碼成 %22，不會切斷屬性', () => {
  assert.equal(fix('[A](/a#:~:text="x")'), '<a href="/a#:~:text=%22x%22">A</a>');
});
