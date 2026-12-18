import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BlogrollGrid from '@site/src/components/Blogroll/BlogrollGrid';
import { blogrollLinks } from '@site/src/data/generated/blogrollData.js';

const blogrollTheme = {
  headerTitle: {
    fontSize: '3.5rem',
    fontWeight: '400',
    fontFamily: '"Rock Salt", cursive',
    letterSpacing: '2px',
    marginBottom: '0.8rem',
    color: 'var(--ifm-font-color-base)',
    whiteSpace: 'nowrap',
  },
  headerSub: {
    fontFamily: 'var(--ifm-font-family-base)',
    fontSize: '0.9rem',
    textTransform: 'uppercase',
    letterSpacing: '3px',
    fontWeight: '500',
    color: 'var(--ifm-color-content-secondary)',
    opacity: 0.85,
  }
};

export default function BlogrollPage() {
  return (
    <Layout title="部落卷" description="個人網頁名冊">
      <main className="container margin-vert--lg" style={{ maxWidth: '1200px', paddingLeft: '16px', paddingRight: '16px' }}>
        <style dangerouslySetInnerHTML={{__html: `
          .blogroll-intro-card {
            max-width: 820px;
            margin: 0 auto 2.5rem;
            padding: 2rem;
            border: 1px solid var(--ifm-color-emphasis-300);
            border-radius: 14px;
          }
          .blogroll-badge {
            display: flex;
            align-items: center;
            gap: 1.2rem;
            margin-top: 1.5rem;
            padding-top: 1.5rem;
            border-top: 1px solid var(--ifm-color-emphasis-200);
          }
          .blogroll-badge-link {
            flex-shrink: 0;
            line-height: 0;
          }
          .blogroll-badge img {
            border-radius: 0;
            flex-shrink: 0;
          }
          .blogroll-badge p {
            margin: 0 0 0.4rem;
            font-size: 0.85rem;
            color: var(--ifm-color-emphasis-600);
          }
          .blogroll-badge pre {
            display: inline-block;
            max-width: 100%;
            margin: 0;
            padding: 6px 14px;
            font-size: 0.85rem;
          }
          @media (max-width: 700px) {
            .blogroll-intro-card {
              padding: 1.6rem 1.2rem;
            }
            .blogroll-badge {
              flex-direction: column;
              align-items: flex-start;
            }
          }
          @media (max-width: 600px) {
            .blogroll-hero-title {
              font-size: 2.3rem !important;
            }
            .blogroll-code-block {
              max-width: 100%;
              overflow-x: auto;
              white-space: pre-wrap;
              word-break: break-all;
            }
          }
        `}} />
        <div style={{ textAlign: 'center', marginBottom: '2.5rem', marginTop: '1rem' }}>
          <h1 className="blogroll-hero-title" style={blogrollTheme.headerTitle}>
            Blogroll
          </h1>
          <p style={blogrollTheme.headerSub}>
            {blogrollLinks.length} Feeds • Oh My Web
          </p>
        </div>

        {/* 與 /about 開頭的名片同一個樣式（細框、圓角 14px） */}
        <div className="blogroll-intro-card">
          <p style={{ margin: 0 }}>
            本頁面自動同步我的 <Link to="/blog/2025/09/16/rss">RSS</Link> 訂閱名冊。來源就是到處在各個網站連來連去，只要看到有趣的就加進來；讀著讀著，那些令人驚豔的文章總會讓我不知不覺記住作者，然後忍不住也寫一篇帶原文連結的文章來表達支持，對我來說，這就是部落格最純粹、迷人之處吧。
          </p>

          {/* 部落格徽章 */}
          <div className="blogroll-badge">
            <Link to="/blog/2026/04/21/blogroll_logo" className="blogroll-badge-link" title="部落卷徽章">
              <img src="/img/blogroll_logo.png" alt="shuojen 的徽章" />
            </Link>
            <div style={{ minWidth: 0 }}>
              <p>我的部落格徽章，歡迎自行取用或直連：</p>
              <pre className="blogroll-code-block">
                <code>![shuojen的徽章](https://shuojen.com/logo.png)</code>
              </pre>
            </div>
          </div>
        </div>

        <BlogrollGrid />
      </main>
    </Layout>
  );
}
