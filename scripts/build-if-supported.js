// 在 Android（Termux）上略過完整建置，交給 Cloudflare 跑；其他平台照常 build。
// 也可以用環境變數 SKIP_BUILD=1 強制略過。
const { spawnSync } = require('child_process');

const skip = process.platform === 'android' || process.env.SKIP_BUILD;
const [cmd, args] = skip
  ? ['node', ['scripts/gen-chess-eval.js']]
  : ['npm', ['run', 'build']];

if (skip) console.log('[推送] 偵測到行動裝置，略過本機建置（Cloudflare 會負責 build）');

const res = spawnSync(cmd, args, { stdio: 'inherit', shell: true });
process.exit(res.status ?? 1);
