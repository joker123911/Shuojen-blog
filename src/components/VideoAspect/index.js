import {useEffect} from 'react';
import {useLocation} from '@docusaurus/router';

// 文章內有控制列的影片預設是 16:9 框（見 custom.css）。
// 讀到影片的實際尺寸後，直式影片加上 is-portrait 並套用原比例，不再左右留黑邊。
function apply(video) {
  if (!video.matches?.('.markdown video[controls]')) return;
  const {videoWidth: w, videoHeight: h} = video;
  if (!w || !h) return;
  if (h > w) {
    video.style.aspectRatio = `${w} / ${h}`;
    video.classList.add('is-portrait');
  }
}

export default function VideoAspect() {
  const location = useLocation();

  useEffect(() => {
    // loadedmetadata 不會冒泡，用捕獲階段在 document 上一次接住所有影片
    const onMeta = (e) => e.target instanceof HTMLVideoElement && apply(e.target);
    document.addEventListener('loadedmetadata', onMeta, true);
    return () => document.removeEventListener('loadedmetadata', onMeta, true);
  }, []);

  // 掛載或換頁時，已經讀到尺寸的影片不會再觸發事件，補掃一次
  useEffect(() => {
    document.querySelectorAll('.markdown video[controls]').forEach((v) => {
      if (v.readyState >= 1) apply(v);
    });
  }, [location.pathname]);

  return null;
}
