import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';

import commentsConfig from '@site/src/config/comments.json';

const SITE_KEY = commentsConfig.turnstileSiteKey;

// 留言表單捲到距離畫面這麼近時才載入 Turnstile（script 與 iframe 不小，只看文章的讀者不必下載）
const LOAD_MARGIN = '600px 0px';

const TurnstileWidget = forwardRef(({ onVerify, onExpire }, ref) => {
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [near, setNear] = useState(false);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onVerifyRef.current = onVerify;
    onExpireRef.current = onExpire;
  }, [onVerify, onExpire]);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current !== null && typeof window !== 'undefined' && window.turnstile) {
        try {
          window.turnstile.reset(widgetIdRef.current);
        } catch (e) {
          console.error('Turnstile reset error:', e);
        }
      }
    }
  }));

  // 1. 等表單接近畫面
  useEffect(() => {
    if (near) return undefined;
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: LOAD_MARGIN },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  // 2. 載入 Turnstile 並產生驗證元件
  useEffect(() => {
    if (!near) return undefined;
    let isMounted = true;

    const render = () => {
      if (typeof window === 'undefined' || !window.turnstile || !containerRef.current) return;
      if (widgetIdRef.current !== null) return;

      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          callback: (token) => {
            if (isMounted && onVerifyRef.current) onVerifyRef.current(token);
          },
          'expired-callback': () => {
            if (isMounted && onExpireRef.current) onExpireRef.current();
          },
          'error-callback': () => {
            if (isMounted && onExpireRef.current) onExpireRef.current();
          },
        });
      } catch (err) {
        console.error('Turnstile render error:', err);
      }
    };

    if (typeof window !== 'undefined') {
      if (window.turnstile) {
        render();
      } else {
        const existingScript = document.getElementById('cf-turnstile-script');
        if (!existingScript) {
          const script = document.createElement('script');
          script.id = 'cf-turnstile-script';
          script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          script.async = true;
          script.defer = true;
          script.onload = () => {
            if (isMounted) render();
          };
          document.head.appendChild(script);
        } else {
          const interval = setInterval(() => {
            if (window.turnstile) {
              clearInterval(interval);
              if (isMounted) render();
            }
          }, 100);
          return () => {
            isMounted = false;
            clearInterval(interval);
          };
        }
      }
    }

    return () => {
      isMounted = false;
      if (widgetIdRef.current !== null && typeof window !== 'undefined' && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch (e) {}
        widgetIdRef.current = null;
      }
    };
  }, [near]);

  return (
    <div ref={wrapperRef} style={{ margin: '10px 0', minHeight: '65px' }}>
      <div ref={containerRef} />
    </div>
  );
});

export default TurnstileWidget;
