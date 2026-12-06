// 提交並推送部落格變更。
//
// 只 stage 下列白名單路徑，避免 scratch/、暫存截圖、.env 之類的檔案被誤提交。
// 白名單外的變更會列出來提醒，但不會被提交；需要時請手動 git add。
// 確認 commit 訊息後，由 scripts/lib/publish-stamp.js 替新文章補上 rss_date（上線時間）。
//
// 用法：
//   npm run push         檢查 → 資料生成 → 提交 → 推送（不做本機建置，交給 Cloudflare）
//   npm run push:full    多跑一次本機完整建置，改了 src/ 程式時用
//   node scripts/push.js -m "訊息"   直接指定 commit 訊息
const fs = require('fs');
const { spawnSync } = require('child_process');
const readline = require('readline');
const { stampBeforeCommit } = require('./lib/publish-stamp');

const STAGE_PATHS = [
  'blog',
  'photoblog',
  'docs',
  'src',
  'static',
  'scripts',
  'plugins',
  '.github',
  'docusaurus.config.js',
  'sidebars.js',
  'package.json',
  'package-lock.json',
  'frontmatter.json',
  '.frontmatter',
  '.gitignore',
  '.env.example',
  '.gitattributes',
  '.node-version',
];

function git(args, { capture = false } = {}) {
  const res = spawnSync('git', args, {
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (res.status !== 0) {
    console.error(`[推送] 錯誤：git ${args.join(' ')} 失敗（結束代碼 ${res.status}）`);
    process.exit(res.status || 1);
  }
  return capture ? res.stdout : '';
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    let answered = false;
    rl.question(question, (ans) => { answered = true; rl.close(); resolve(ans.trim()); });
    // stdin 已關閉（非互動環境）時視為沒有輸入，避免程式卡住或無聲結束
    rl.on('close', () => { if (!answered) resolve(''); });
  });
}

// 回傳尚未推送到上游分支的 commit（oneline）；沒有設定上游分支時回傳 null
function listUnpushedCommits() {
  const res = spawnSync('git', ['log', '--oneline', '@{u}..HEAD'], { encoding: 'utf8' });
  if (res.status !== 0) return null;
  return res.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
}

function isWhitelisted(file) {
  return STAGE_PATHS.some((p) => file === p || file.startsWith(p + '/'));
}

// git status --porcelain=v1 -z：每筆為 "XY path"，rename 時後面多一筆原路徑
function listChanges() {
  const out = git(['status', '--porcelain=v1', '-z', '--untracked-files=all'], { capture: true });
  const entries = out.split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i < entries.length; i++) {
    const status = entries[i].slice(0, 2);
    files.push({ status, path: entries[i].slice(3) });
    if (status[0] === 'R' || status[0] === 'C') i++;
  }
  return files;
}

async function main() {
  const msgFlag = process.argv.indexOf('-m');
  let message = msgFlag !== -1 ? (process.argv[msgFlag + 1] || '').trim() : '';

  const changes = listChanges();
  // 已經手動 stage 的檔案會照常提交（下方「即將提交」清單會列出），這裡只提醒還沒 stage 的
  const outside = changes.filter(
    (c) => !isWhitelisted(c.path) && (c.status[0] === ' ' || c.status[0] === '?')
  );

  if (outside.length > 0) {
    console.log('\n[推送] 以下變更不在白名單內，不會提交：');
    for (const c of outside) console.log(`   ${c.status} ${c.path}`);
  }

  git(['add', '-A', '--', ...STAGE_PATHS.filter((p) => fs.existsSync(p) || isTracked(p))]);

  const staged = git(['diff', '--cached', '--name-status'], { capture: true }).trim();
  if (!staged) {
    // 沒有新變更，但可能有先前已 commit、還沒推送的 commit
    const unpushed = listUnpushedCommits();
    if (unpushed === null) {
      console.log('\n[推送] 沒有可提交的變更；目前分支未設定遠端追蹤分支，無法判斷是否需要推送。');
      return;
    }
    if (unpushed.length === 0) {
      console.log('\n[推送] 沒有可提交的變更，也沒有尚未推送的 commit。');
      return;
    }
    console.log(`\n[推送] 沒有新的變更，但有 ${unpushed.length} 個尚未推送的 commit：`);
    for (const line of unpushed) console.log(`   ${line}`);
    const ans = await ask('\n是否推送這些 commit？(y/N)：');
    if (!/^y(es)?$/i.test(ans)) {
      console.log('[推送] 已取消，未推送。');
      return;
    }
    git(['push']);
    console.log('\n[推送] 完成。');
    return;
  }

  console.log('\n[推送] 即將提交：');
  console.log(staged.split('\n').map((l) => '   ' + l).join('\n'));

  if (!message) message = await ask('\n請輸入 commit 訊息（留空則取消）：');
  if (!message) {
    console.log('[推送] 已取消。變更仍在暫存區，可用 git restore --staged . 撤銷。');
    process.exit(1);
  }

  // 確定要提交後才蓋發佈時間（取消時檔案不會被改動）
  const nameList = (filter) =>
    git(['diff', '--cached', '--name-only', '-z', `--diff-filter=${filter}`], { capture: true })
      .split('\0')
      .filter(Boolean);
  const stamped = stampBeforeCommit({ addedFiles: nameList('A'), changedFiles: nameList('AM') });
  if (stamped.length > 0) {
    console.log('\n[推送] 已加上發佈時間：');
    for (const s of stamped) if (!s.removed) console.log(`   ${s.file}（${s.note}）`);
    // 改名的資料夾：舊路徑（刪除）與新資料夾（含圖片）都要重新 stage
    const paths = stamped.flatMap((s) => (s.removed ? [s.file, s.to] : [s.file]));
    git(['add', '-A', '--', ...new Set(paths)]);
  }

  git(['commit', '-m', message]);
  git(['push']);
  console.log('\n[推送] 完成。');
}

function isTracked(p) {
  const res = spawnSync('git', ['ls-files', '--error-unmatch', p], { stdio: 'ignore' });
  return res.status === 0;
}

main();
