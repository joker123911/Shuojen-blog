// @ts-check
import {themes as prismThemes} from 'prism-react-renderer';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import autoMeta from './plugins/auto-meta.js';
import wordCount from './plugins/word-count.js';
import lazyImages from './plugins/lazy-images.js';
import {EASTER_EGG_RESTORE_SCRIPT} from './src/components/EasterEggs/constants.js';
import {createBlogFeedFiles} from '@docusaurus/plugin-content-blog/lib/feed.js';

/**
 * RSS：frontmatter 有 rss_date 時，以它作為該篇的發布時間（兩個 blog 實例共用）
 * @param {any} params
 */
async function createFeedItemsWithRssDate(params) {
  const {blogPosts, defaultCreateFeedItems, ...rest} = params;
  // 草稿（draftPreview，見 parseFrontMatter）不進 RSS
  const localizedPosts = blogPosts
    .filter((/** @type {any} */ post) => !post.metadata?.frontMatter?.draftPreview)
    .map((/** @type {any} */ post) => {
      const customRssDate = post.metadata?.frontMatter?.rss_date;
      if (!customRssDate) return post;
      return {...post, metadata: {...post.metadata, date: new Date(customRssDate)}};
    });
  return defaultCreateFeedItems({blogPosts: localizedPosts, ...rest});
}

/**
 * 不阻斷畫面的外部樣式表（用於字型 CSS）：先以 media="print" 在背景下載，載完才改成 all 套用，
 * 頁面不必等它就能先畫出來（文字先用系統字型，字型到了再換上）。沒有 JavaScript 時由 <noscript> 正常載入。
 * @param {string} href
 */
function nonBlockingStylesheet(href) {
  return [
    {tagName: 'link', attributes: {rel: 'stylesheet', href, media: 'print', onload: "this.media='all'"}},
    {tagName: 'noscript', attributes: {}, innerHTML: `<link rel="stylesheet" href="${href}">`},
  ];
}

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "Shuo-Jen's Blog",
  staticDirectories: ['static', 'photoblog'],
  tagline: '電影、攝影與生活隨筆',
  favicon: 'img/favicon.ico',
  future: {
    v4: true,
    // Android（Termux）沒有 @docusaurus/faster 的原生套件，在手機上改用一般建置
    faster: process.platform === 'android' ? false : {
      swcJsLoader: true,
      swcJsMinimizer: true,
      swcHtmlMinimizer: true,
      lightningCssMinimizer: true,
      mdxCrossCompilerCache: true,
      ssgWorkerThreads: true,
      gitEagerVcs: true,
      rspackBundler: false,
      rspackPersistentCache: false,
    },
  },

  // 刪除線跨行修正：每次換頁後把折行的 <del> 拆成一行一段
  // 每頁瀏覽數：每次換頁後回報給 Worker（/stats 的頁面分佈）
  clientModules: ['./src/clientModules/strikeSplit.js', './src/clientModules/pageViews.js'],

  headTags: [
    {
      tagName: 'meta',
      attributes: {
        name: 'referrer',
        content: 'strict-origin-when-cross-origin',
      },
    },
    // 全站字型（jf 粉圓、Rock Salt）：用 <link> 讓瀏覽器一開始就平行下載，不放在 custom.css 的 @import
    // 預先連線：瀏覽器把 CORS 與非 CORS 請求分開連線，所以 font.emtech.cc 要兩條——
    // 不帶 crossorigin 的給字型 CSS（<link rel="stylesheet">），帶 crossorigin 的給 woff2 字型檔。
    // fonts.gstatic.com（Rock Salt 字型檔）不預先連線：只有少數頁面的大標題用到，其他頁面會白白多一條連線。
    { tagName: 'link', attributes: { rel: 'preconnect', href: 'https://font.emtech.cc' } },
    { tagName: 'link', attributes: { rel: 'preconnect', href: 'https://font.emtech.cc', crossorigin: 'anonymous' } },
    { tagName: 'link', attributes: { rel: 'preconnect', href: 'https://fonts.googleapis.com' } },
    // 粉圓直接連到實際的字型 CSS：https://font.emtech.cc/css/jfOpenHuninn 只有一行 @import 這個網址，多繞一層。
    // （若 emfont 改了網址結構，回頭看 /css/jfOpenHuninn 裡 @import 的是哪個網址。每個 @font-face 都已經是 font-display: swap。）
    ...nonBlockingStylesheet('https://font.emtech.cc/css/jfOpenHuninn/400'),
    ...nonBlockingStylesheet('https://fonts.googleapis.com/css2?family=Rock+Salt&display=swap'),
    // 彩蛋模式（src/components/EasterEggs）：重新整理時在繪製前還原模式，避免閃一下原樣式
    {
      tagName: 'script',
      attributes: {},
      innerHTML: EASTER_EGG_RESTORE_SCRIPT,
    },
  ],

  url: 'https://shuojen.com',
  baseUrl: '/',
  // 建議將 trailingSlash 設定為 false，避免產生帶有結尾斜線的重複 URL 或導致 RSS 解析路徑問題
  trailingSlash: false,

  // 有死連結時直接讓 build 失敗，避免壞連結被部署上線
  onBrokenLinks: 'throw',
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
    parseFrontMatter: async ({ filePath, fileContent, defaultParseFrontMatter }) => {
      const result = await defaultParseFrontMatter({ filePath, fileContent });
      
      // 僅在 blog 文章計算字數以加速編譯
      const normalizedPath = filePath.replace(/\\/g, '/');
      if (!/\/(blog|photoblog)\//.test(normalizedPath)) {
        return result;
      }
      autoMeta.fillSeoFrontMatter(result, filePath);

      // 正式建置時草稿不排除，當成一般文章建置並標上 draftPreview：
      // 站長（瀏覽器存有站長金鑰）看到的跟本機一樣；其他人在列表裡看不到、打開也只顯示找不到。
      // RSS 另外排除，頁面加 noindex（sitemap 會因此略過），站內搜尋索引本來就不收草稿。
      // 見 draft-index 外掛與 src/theme/BlogPostItem。
      if (process.env.NODE_ENV === 'production' && result.frontMatter.draft === true) {
        result.frontMatter.draft = false;
        result.frontMatter.draftPreview = true;
      }

      result.frontMatter.wordCount = wordCount.countWords(result.content);
      return result;
    },
  },

  i18n: {
    defaultLocale: 'zh-TW',
    locales: ['zh-TW'],
  },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          beforeDefaultRemarkPlugins: [lazyImages.remarkLazyImages],
        },
        blog: false, // 禁用預設 blog 以使用下方的多重 blog 外掛
        theme: {
          customCss: './src/css/custom.css',
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.5,
          ignorePatterns: ['/tags/**', '/search', '/drafts'],
          filename: 'sitemap.xml',
        },
      }),
    ],
  ],

  plugins: [
    // Web Worker（例如殘局庫 src/components/Chess/kqk.worker.js）正式建置後會一啟動就崩潰：
    // Docusaurus 的 ChunkAssetPlugin 會在每個 runtime chunk 開頭加一行 `__webpack_require__.gca = …`，
    // 但 worker 的程式碼全部內聯、用不到 webpack runtime，webpack 就不宣告 `__webpack_require__`，
    // 結果 ReferenceError，殘局庫只好退回主執行緒計算，整頁卡住好幾秒。
    // 這裡讓每個 runtime chunk 都宣告 `var __webpack_require__ = {}`（只多十幾個位元組）。
    function workerRuntimeScopePlugin() {
      return {
        name: 'worker-runtime-scope',
        configureWebpack() {
          return {
            plugins: [
              {
                apply(/** @type {any} */ compiler) {
                  const {RuntimeGlobals} = compiler.webpack;
                  compiler.hooks.thisCompilation.tap('WorkerRuntimeScope', (/** @type {any} */ compilation) => {
                    compilation.hooks.additionalTreeRuntimeRequirements.tap(
                      'WorkerRuntimeScope',
                      (/** @type {any} */ _chunk, /** @type {Set<string>} */ set) => {
                        set.add(RuntimeGlobals.requireScope);
                      },
                    );
                  });
                },
              },
            ],
          };
        },
      };
    },
    // 標籤頁要一次列出該標籤的「全部」文章標題（不受 postsPerPage 分頁限制），
    // 這裡把 blog 的文章整理成精簡索引放進 global data，供 src/theme/BlogTagsPostsPage 使用。
    function tagPostIndexPlugin() {
      return {
        name: 'tag-post-index',
        async allContentLoaded({allContent, actions}) {
          // 收集所有 blog 實例（default 與 photoblog）的文章；兩者的標籤 permalink 不會重複
          const blogPosts = Object.values(
            allContent['docusaurus-plugin-content-blog'] ?? {},
          ).flatMap((/** @type {any} */ c) => c?.blogPosts ?? []);
          /** @type {[string, string, string][]} [title, permalink, date] */
          const posts = [];
          /** @type {Record<string, number[]>} tag permalink → posts 的索引 */
          const tags = {};
          for (const {metadata} of blogPosts) {
            if (metadata.unlisted) continue;
            const idx = posts.length;
            posts.push([metadata.title, metadata.permalink, new Date(metadata.date).toISOString()]);
            for (const tag of metadata.tags) {
              (tags[tag.permalink] ??= []).push(idx);
            }
          }
          actions.setGlobalData({posts, tags});
        },
      };
    },
    // 草稿清單：正式站是 draftPreview，本機開發是 draft: true，供 /drafts 與隨機文章排除使用。
    // 另外在每頁 <head> 放：
    //   1. 一段小 script：瀏覽器存有站長金鑰就在 <html> 加 data-site-admin（在畫面出來前執行，不會閃一下）
    //   2. 一段 CSS：不是站長時，把連到草稿的側欄、列表、標籤頁、上一篇／下一篇項目藏起來
    function draftIndexPlugin() {
      /** @type {string[]} 正式站草稿的網址 */
      let previewPermalinks = [];
      return {
        name: 'draft-index',
        injectHtmlTags() {
          const hide = 'html:not([data-site-admin])';
          const selectors = previewPermalinks.flatMap((p) => [
            `${hide} li:has(> a[href="${p}"])`,
            `${hide} article:has(> header h2 a[href="${p}"])`,
          ]);
          const hidden = previewPermalinks.map((p) => `${hide} .custom-pagination-item > a[href="${p}"]`);
          const css = [
            selectors.length ? `${selectors.join(',')}{display:none!important}` : '',
            hidden.length ? `${hidden.join(',')}{visibility:hidden!important}` : '',
          ].join('');
          return {
            headTags: [
              {
                tagName: 'script',
                innerHTML:
                  "try{if(localStorage.getItem('guestbook_admin_key'))document.documentElement.setAttribute('data-site-admin','')}catch(e){}",
              },
              ...(css ? [{tagName: 'style', innerHTML: css}] : []),
            ],
          };
        },
        async allContentLoaded({allContent, actions}) {
          const blogPosts = Object.values(
            allContent['docusaurus-plugin-content-blog'] ?? {},
          ).flatMap((/** @type {any} */ c) => c?.blogPosts ?? []);
          /** @type {[string, string, string][]} [title, permalink, date] */
          previewPermalinks = blogPosts
            .filter(({metadata}) => metadata.frontMatter.draftPreview)
            .map(({metadata}) => metadata.permalink);
          const drafts = blogPosts
            .filter(({metadata}) => metadata.frontMatter.draftPreview || metadata.frontMatter.draft === true)
            .map(({metadata}) => [metadata.title, metadata.permalink, new Date(metadata.date).toISOString()]);
          actions.setGlobalData({drafts});
        },
      };
    },
    // 全站 RSS（/rss.xml）：貼文與攝影兩個 blog 的文章合併、依上線時間排序，
    // 再交給 Docusaurus 產生各自 feed 的同一支程式（createBlogFeedFiles），格式與內文處理都跟原本兩份一樣。
    // 不直接合併 /blog/rss.xml 與 /photoblog/rss.xml：各外掛的 postBuild 是同時跑的，讀的時候它們可能還沒寫完。
    function siteFeedPlugin(context) {
      const feedOptions = {
        type: /** @type {const} */ (['rss']),
        title: 'Shuo-jen 全站',
        description: '貼文與攝影的所有更新',
        copyright: `Copyright © ${new Date().getFullYear()} Shuo-jen Huang`,
        language: 'zh-TW',
        limit: 20,
        createFeedItems: createFeedItemsWithRssDate,
        xslt: {},
      };
      /** @param {any} post 有 rss_date 時以它為上線時間（同 createFeedItemsWithRssDate） */
      const publishedAt = (post) =>
        new Date(post.metadata.frontMatter.rss_date ?? post.metadata.date).getTime();
      /** @type {any[]} */
      let posts = [];
      return {
        name: 'site-feed',
        async allContentLoaded({allContent}) {
          // 草稿（draft、draftPreview）與 unlisted 不進 RSS；先排除再取前 limit 篇，才不會少於 limit
          posts = Object.values(allContent['docusaurus-plugin-content-blog'] ?? {})
            .flatMap((/** @type {any} */ c) => c?.blogPosts ?? [])
            .filter(({metadata}) => !metadata.frontMatter.draftPreview && !metadata.unlisted)
            .sort((a, b) => publishedAt(b) - publishedAt(a));
        },
        injectHtmlTags() {
          // 讓 RSS 閱讀器從任何一頁都能自動找到全站 feed（貼文、攝影的 feed 由 blog 外掛各自加）
          return {
            headTags: [
              {
                tagName: 'link',
                attributes: {
                  rel: 'alternate',
                  type: 'application/rss+xml',
                  href: `${context.siteConfig.baseUrl}rss.xml`,
                  title: `${feedOptions.title} RSS Feed`,
                },
              },
            ],
          };
        },
        async postBuild({outDir}) {
          await createBlogFeedFiles({
            blogPosts: posts,
            // routeBasePath 空字串 → 輸出到網站根目錄的 rss.xml
            options: /** @type {any} */ ({feedOptions, routeBasePath: ''}),
            siteConfig: context.siteConfig,
            outDir,
            locale: context.i18n.currentLocale,
            contentPaths: /** @type {any} */ (undefined),
          });
        },
      };
    },
    // 讓 MDX 可以直接 import Lichess 匯出的 .pgn 檔（以純文字字串載入）
    function pgnLoaderPlugin() {
      return {
        name: 'pgn-loader',
        configureWebpack() {
          return {
            module: { rules: [{ test: /\.pgn$/i, type: 'asset/source' }] },
          };
        },
      };
    },
    [
      '@docusaurus/plugin-content-blog',
      {
        id: 'default',
        routeBasePath: 'blog',
        path: './blog',
        showReadingTime: true,
        blogTitle: '貼文',
        blogDescription: '這裡是我的貼文與想法，歡迎訂閱 RSS！',
        // 側欄顯示全部貼文
        blogSidebarTitle: '全部貼文',
        blogSidebarCount: 'ALL',
        archiveBasePath: 'archive',
        // 數學公式（$…$）只有貼文用到，docs 與 photoblog 沒掛；要在那邊寫公式時再加回去
        remarkPlugins: [remarkMath],
        beforeDefaultRemarkPlugins: [autoMeta.remarkAutoAlt, lazyImages.remarkLazyImages],
        rehypePlugins: [rehypeKatex],
        feedOptions: {
          type: 'all',
          title: 'Shuo-jen Blog',
          description: '我專屬的人生博物館',
          copyright: `Copyright © ${new Date().getFullYear()} Shuo-jen Huang`,
          language: 'zh-TW',
          createFeedItems: createFeedItemsWithRssDate,
        },
        onInlineTags: 'warn',
        onInlineAuthors: 'warn',
        onUntruncatedBlogPosts: 'ignore',
      },
    ],
    [
      '@docusaurus/plugin-content-blog',
      {
        id: 'photoblog',
        routeBasePath: 'photoblog',
        path: './photoblog',
        showReadingTime: false,
        // 側欄只列最近 30 篇，完整列表見 /photoblog/photo-archive
        blogSidebarTitle: '最近作品',
        blogSidebarCount: 30,
        archiveBasePath: 'photo-archive',
        blogTitle: '攝影集',
        blogDescription: '日常紀錄。',
        beforeDefaultRemarkPlugins: [autoMeta.remarkAutoAlt, lazyImages.remarkLazyImages],
        feedOptions: {
          type: 'all',
          title: 'Shuo-jen Photography',
          description: '我專屬的人生影像紀錄',
          copyright: `Copyright © ${new Date().getFullYear()} Shuo-jen Huang`,
          language: 'zh-TW',
          createFeedItems: createFeedItemsWithRssDate,
        },
        onUntruncatedBlogPosts: 'ignore',
      },
    ],
    'docusaurus-plugin-image-zoom',
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'dark',
        disableSwitch: false,
        respectPrefersColorScheme: false,
      },
      zoom: {
        selector: '.markdown img, .markdown picture img',
        background: {
          light: 'rgba(255, 255, 255, 0.9)',
          dark: 'rgba(0, 0, 0, 0.9)',
        },
        config: {
          margin: 24,
          scrollOffset: 0,
        },
      },
      metadata: [
        {name: 'description', content: 'Shuo-jen 的個人部落格，分享電影動漫、攝影紀錄、小工具開發與生活隨筆。'},
        {name: 'keywords', content: 'Shuo-jen, 土木工程, 攝影, Docusaurus, 部落格, 台北, 西洋棋, 魔術方塊, 演唱會, 電影, 動漫'},
        {name: 'author', content: 'Shuo-jen Huang'},
        {name: 'robots', content: 'index, follow'},
      ],
      image: 'img/me.webp',
      navbar: {
        title: '',
        logo: {
          alt: 'My Site Logo',
          // 96×96 WebP（3 KB）：實際顯示約 34～36 px，高解析螢幕也清楚
          src: 'img/logo.webp',
          // 只用來讓瀏覽器預留正方形空間；實際大小跟著導覽列高度走（見 custom.css 的 .navbar__logo img）
          width: 36,
          height: 36,
        },
        items: [
          {
            type: 'docSidebar',
            sidebarId: 'tutorialSidebar',
            position: 'left',
            label: '興趣',
          },          
          {to: '/blog', label: '貼文', position: 'left'},
          {to: '/photography', label: '攝影集', position:'left'},
          {to: '/albums', label: '專輯牆', position: 'left'},
          {to: '/random', label: '隨機', position: 'left'},                    
          {
            type: 'dropdown',
            label: '歷年',
            position: 'left',
            items: [
              {to: '/blog/archive', label: '貼文列表'},
              {to: '/photoblog/photo-archive', label: '攝影列表'},
            ],
          },  
          {
            type: 'dropdown',
            label: '排名',
            position: 'left',
            items: [
              {to: '/docs/movie_list', label: '電影清單'},
              {to: '/docs/anime', label: '動漫清單'},
              {to: '/docs/series', label: '劇集清單'},         
              {to: '/docs/ramen', label: '拉麵清單'},   
              {to: '/docs/jinyung', label: '金庸清單'},                               
            ],
          },                                            
          {
            type: 'dropdown',
            label: '關於',
            position: 'left',
            items: [
              {to: '/about', label: '網站'},
              {to: '/now', label: '近況'},
              {to: '/use', label: '愛用'}, 
              {to: '/tool', label: '小工具'},                          
            ],
          }, 
          {to: '/blogroll', label: '部落卷', position: 'left'},
          {to: '/guestbook', label: '留言板', position: 'left'},
          // 站長入口：只有存了站長金鑰的瀏覽器看得到（<html data-site-admin>，見 custom.css 的 .navbar-admin）
          {
            type: 'dropdown',
            label: '站長',
            position: 'right',
            className: 'navbar-admin',
            items: [
              {to: '/drafts', label: '草稿'},
              {to: '/stats', label: '瀏覽數'},
            ],
          },
          // RSS 訂閱：右側最後一項，會排在日夜開關左邊
          {
            type: 'dropdown',
            position: 'right',
            className: 'navbar-rss',
            'aria-label': 'RSS 訂閱',
            html: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="19" r="2.2"/><path d="M3 10.5a10.5 10.5 0 0 1 10.5 10.5h-3A7.5 7.5 0 0 0 3 13.5z"/><path d="M3 3.5A17.5 17.5 0 0 1 20.5 21h-3A14.5 14.5 0 0 0 3 6.5z"/></svg>',
            items: [
              {href: 'https://shuojen.com/rss.xml', label: '全站 RSS'},
              {href: 'https://shuojen.com/blog/rss.xml', label: '貼文 RSS'},
              {href: 'https://shuojen.com/photoblog/rss.xml', label: '攝影 RSS'},
            ],
          },
        ],
      },
      footer: {
        style: 'light',
        // 瀏覽數徽章由 src/theme/Footer/Copyright 加在旁邊（自架計數，見 src/components/VisitCounter）
        copyright: `Copyright © ${new Date().getFullYear()} Shuo-jen Huang`,
      },
      prism: {
        theme: prismThemes.dracula,
        darkTheme: prismThemes.dracula,
      },
    }),
};

export default config;