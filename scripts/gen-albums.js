const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const COVERS_DIR = path.join(ROOT_DIR, 'static/Music_Covers');
const SRC_JSON_FILE = path.join(ROOT_DIR, 'src/data/albumsData.json');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

// 讀回既有的 albumsData.json，保留手動修正過的歌手、專輯名稱
function loadExistingAlbums() {
  const map = new Map();
  if (!fs.existsSync(SRC_JSON_FILE)) return map;

  try {
    const list = JSON.parse(fs.readFileSync(SRC_JSON_FILE, 'utf8'));
    if (Array.isArray(list)) {
      for (const item of list) {
        if (item && item.filename && !map.has(item.filename)) {
          map.set(item.filename, {
            artist: String(item.artist || '').trim(),
            album: String(item.album || '').trim(),
            filename: item.filename,
          });
        }
      }
    }
  } catch (err) {
    console.warn(`[專輯資料] 警告：讀取 ${SRC_JSON_FILE} 失敗：`, err.message);
  }

  return map;
}

function generateAlbumsData() {
  if (!fs.existsSync(COVERS_DIR)) {
    console.error(`[專輯資料] 錯誤：找不到音樂封面目錄 ${COVERS_DIR}`);
    return;
  }

  const existingMap = loadExistingAlbums();
  const dirFiles = fs.readdirSync(COVERS_DIR);
  const diskImages = new Set();

  let addedCount = 0;
  let deletedCount = 0;

  dirFiles.forEach((file) => {
    const ext = path.extname(file).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) {
      return;
    }

    diskImages.add(file);

    if (!existingMap.has(file)) {
      const baseName = path.parse(file).name;
      let artist = 'Unknown';
      let album = baseName;

      if (baseName.includes(' - ')) {
        const sepIndex = baseName.indexOf(' - ');
        artist = baseName.substring(0, sepIndex).trim();
        album = baseName.substring(sepIndex + 3).trim();
      }

      existingMap.set(file, {
        artist,
        album,
        filename: file,
      });
      console.log(`[專輯資料] 新增：${artist} - ${album}（${file}）`);
      addedCount++;
    }
  });

  // 檢查是否有多餘的項目（檔案已被刪除）
  for (const [filename, item] of existingMap.entries()) {
    if (!diskImages.has(filename)) {
      existingMap.delete(filename);
      console.log(`[專輯資料] 移除：${item.artist} - ${item.album}（${filename} 已不存在）`);
      deletedCount++;
    }
  }

  // 排序：符合既有的 Unicode 字典序
  const albumsList = Array.from(existingMap.values()).sort((a, b) => {
    if (a.artist < b.artist) return -1;
    if (a.artist > b.artist) return 1;
    if (a.album < b.album) return -1;
    if (a.album > b.album) return 1;
    return 0;
  });

  const formattedJson = JSON.stringify(albumsList, null, 2) + '\n';

  // 寫入 src/data/albumsData.json
  const srcDir = path.dirname(SRC_JSON_FILE);
  if (!fs.existsSync(srcDir)) fs.mkdirSync(srcDir, { recursive: true });
  fs.writeFileSync(SRC_JSON_FILE, formattedJson, 'utf8');

  console.log(`[專輯資料] 完成：${albumsList.length} 張封面（新增 ${addedCount}、移除 ${deletedCount}）`);
}

if (require.main === module) {
  generateAlbumsData();
}

module.exports = { generateAlbumsData };
