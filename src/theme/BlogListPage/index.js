import React, { useEffect, useMemo } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { usePluginData } from '@docusaurus/useGlobalData';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import {
  PageMetadata,
  HtmlClassNameProvider,
  ThemeClassNames,
} from '@docusaurus/theme-common';
import BlogListPage from '@theme-original/BlogListPage';
import Layout from '@theme/Layout';
import BlogListPaginator from '@theme/BlogListPaginator';
import SearchMetadata from '@theme/SearchMetadata';
import BlogListPageStructuredData from '@theme/BlogListPage/StructuredData';
import styles from './styles.module.css';

/**
 * /blog 列表：時間軸排版（左邊大日期、中間標題與摘要、有圖時右邊圓形小圖），每年開頭一條年份分隔。
 * 縮圖來自 frontmatter 的 image（沒寫時由 plugins/auto-meta.js 取內文第一張圖）。
 * 左邊放「年份 ＋ 標籤」索引，取代跟右邊重複的標題清單；單篇文章頁的「全部貼文」側欄不變。
 * 攝影集（/photoblog）維持原本的列表。
 */
// 文章日期是 UTC 午夜，用 UTC 取年月日，伺服器與瀏覽器時區不同也一致
function dateParts(iso) {
  const d = new Date(iso);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

function Tags({ tags }) {
  if (!tags.length) return null;
  return (
    <span className={styles.tags}>
      {tags.map((t) => (
        <Link key={t.permalink} to={t.permalink} className={styles.tag}>
          #{t.label}
        </Link>
      ))}
    </span>
  );
}

function Meta({ metadata }) {
  const minutes = metadata.readingTime ? Math.max(1, Math.ceil(metadata.readingTime)) : null;
  const words = metadata.frontMatter.wordCount;
  const parts = [minutes && `${minutes} 分鐘`, words ? `${words} 字` : null].filter(Boolean);
  return (
    <span className={styles.meta}>
      {parts.map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span aria-hidden="true">·</span>}
          <span>{p}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

function PostRow({ content, index }) {
  // content.frontMatter 是摘要（truncate 之前）解析出來的，字數會少算；用 metadata 的完整版
  const { metadata, assets } = content;
  const { frontMatter } = metadata;
  const image = assets?.image;
  const thumb = typeof image === 'string' && !image.startsWith('./') ? image : null;
  const { m, d } = dateParts(metadata.date);

  return (
    <article className={clsx(styles.post, frontMatter.draftPreview && styles.draft)}>
      <div className={styles.date} aria-hidden="true">
        <span className={styles.day}>{d}</span>
        <span className={styles.month}>{m} 月</span>
      </div>
      <div className={styles.body}>
        <h2 className={styles.title}>
          <Link to={metadata.permalink} className={styles.titleLink}>
            {metadata.title}
          </Link>
        </h2>
        {metadata.description ? <p className={styles.excerpt}>{metadata.description}</p> : null}
        <div className={styles.foot}>
          <time dateTime={metadata.date} className={styles.srOnly}>
            {metadata.formattedDate}
          </time>
          <Tags tags={metadata.tags} />
          {frontMatter.draftPreview ? <span className={styles.draftBadge}>草稿</span> : null}
          <Meta metadata={metadata} />
        </div>
      </div>
      {thumb ? (
        <div className={styles.thumb}>
          <img src={thumb} alt="" loading={index < 3 ? 'eager' : 'lazy'} decoding="async" />
        </div>
      ) : null}
    </article>
  );
}

/** 時間軸本體：每年第一篇前面插一條年份分隔（每頁開頭也會有，方便知道現在在哪一年） */
function Timeline({ items }) {
  // 讓建置時的失效錨點檢查知道這頁有 #yYYYY（側欄的年份連結會指到這裡）
  const brokenLinks = useBrokenLinks();
  const rows = [];
  let lastYear = null;
  items.forEach(({ content }, i) => {
    const { y } = dateParts(content.metadata.date);
    if (y !== lastYear) {
      brokenLinks.collectAnchor(`y${y}`);
      rows.push(
        <h2 key={`y${y}`} id={`y${y}`} className={styles.year}>
          {y}
        </h2>,
      );
      lastYear = y;
    }
    rows.push(<PostRow key={content.metadata.permalink} content={content} index={i} />);
  });
  return <div className={styles.list}>{rows}</div>;
}

/** 側欄：年份（連到該年第一篇所在的分頁）與標籤 */
function IndexSidebar({ sidebar, metadata, items }) {
  const { tags: tagIndex } = usePluginData('tag-post-index');
  const basePath = metadata.permalink.replace(/\/page\/\d+\/?$/, '') || '/blog';
  const perPage = metadata.postsPerPage;
  const currentYears = new Set(items.map(({ content }) => dateParts(content.metadata.date).y));

  const years = useMemo(() => {
    const map = new Map();
    sidebar.items.forEach((item, i) => {
      if (!item.date) return;
      const { y } = dateParts(item.date);
      if (!map.has(y)) map.set(y, { y, count: 0, page: Math.floor(i / perPage) + 1 });
      map.get(y).count += 1;
    });
    return [...map.values()];
  }, [sidebar, perPage]);

  const tags = useMemo(
    () =>
      Object.entries(tagIndex)
        .filter(([permalink]) => permalink.startsWith(`${basePath}/tags/`))
        .map(([permalink, idx]) => ({
          permalink,
          label: decodeURIComponent(permalink.slice(`${basePath}/tags/`.length)),
          count: idx.length,
        }))
        .sort((a, b) => b.count - a.count),
    [tagIndex, basePath],
  );

  const pageUrl = (page) => (page === 1 ? basePath : `${basePath}/page/${page}`);

  return (
    <aside className={clsx('col col--3', styles.side)}>
      <nav className={styles.sideInner} aria-label="貼文索引">
        <div className={styles.sideTitle}>年份</div>
        <ul className={styles.yearList}>
          {years.map(({ y, count, page }) => (
            <li key={y}>
              <Link
                to={`${pageUrl(page)}#y${y}`}
                className={clsx(styles.yearLink, currentYears.has(y) && styles.yearCurrent)}>
                <span>{y}</span>
                <span className={styles.sideCount}>{count}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className={styles.sideTitle}>標籤</div>
        <div className={styles.tagCloud}>
          {tags.map((t) => (
            <Link key={t.permalink} to={t.permalink} className={styles.sideTag}>
              #{t.label}
              <span className={styles.sideCount}>{t.count}</span>
            </Link>
          ))}
        </div>

        <Link to={`${basePath}/archive`} className={styles.archiveLink}>
          完整文章列表 →
        </Link>
      </nav>
    </aside>
  );
}

function BlogListPageMetadata({ metadata }) {
  const {
    siteConfig: { title: siteTitle },
  } = useDocusaurusContext();
  const { blogDescription, blogTitle, permalink } = metadata;
  const title = permalink === '/' ? siteTitle : blogTitle;
  return (
    <>
      <PageMetadata title={title} description={blogDescription} />
      <SearchMetadata tag="blog_posts_list" />
    </>
  );
}

function PostList(props) {
  const { metadata, items, sidebar } = props;

  // 從別頁點年份進來時 Docusaurus 會捲到 #yYYYY；直接打開網址（重新整理）時補捲一次
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <HtmlClassNameProvider
      className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogListPage)}>
      <BlogListPageMetadata {...props} />
      <BlogListPageStructuredData {...props} />
      <Layout>
        <div className="container margin-vert--lg">
          <div className="row">
            {sidebar?.items?.length > 0 && (
              <IndexSidebar sidebar={sidebar} metadata={metadata} items={items} />
            )}
            <main className="col col--7">
              <Timeline items={items} />
              <BlogListPaginator metadata={metadata} />
            </main>
          </div>
        </div>
      </Layout>
    </HtmlClassNameProvider>
  );
}

export default function BlogListPageWrapper(props) {
  if (props.metadata.permalink.startsWith('/photoblog')) {
    return <BlogListPage {...props} />;
  }
  return <PostList {...props} />;
}
