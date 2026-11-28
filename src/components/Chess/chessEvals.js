/**
 * 預先算好的 Stockfish 局面分數（src/data/chessEvals.json，由 npm run gen-chess 產生）。
 *
 * 用動態 import() 載入：webpack 會把它拆成全站共用的一支 chunk，瀏覽器只下載一次。
 * 不要改回 `import evals from '.../chessEvals.json'`：靜態 import 會讓每篇用到棋盤的文章
 * 各自打包一份完整副本（約 60 KB），列表頁一次載好幾篇就重複下載好幾次。
 */
let promise = null;

/** 回傳 Promise<{ [fen]: { cp, mate, winner } }>；載入失敗時回傳空物件（改用子力粗估）。 */
export function loadChessEvals() {
  if (!promise) {
    promise = import('@site/src/data/chessEvals.json').then(
      (m) => m.default || m,
      (err) => {
        console.error('[ChessGame] chessEvals.json 載入失敗，改用子力粗估：', err);
        promise = null; // 下次再試
        return {};
      },
    );
  }
  return promise;
}
