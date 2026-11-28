import React from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import PaginatorNavLink from '@theme/PaginatorNavLink';
import Link from '@docusaurus/Link';
// 樣式放在獨立檔案，原因見 styles.css 開頭
import './styles.css';

export default function BlogPostPaginator(props) {
  const {nextItem, prevItem} = props;

  return (
    <>
      <nav
        className="docusaurus-mt-lg"
        aria-label={translate({
          id: 'theme.blog.post.paginator.navAriaLabel',
          message: 'Blog post page navigation',
          description: 'The ARIA label for the blog posts pagination',
        })}>
        
        <div className="custom-pagination-container">
          {/* 較新一篇 */}
          <div className="custom-pagination-item">
            {prevItem ? (
              <PaginatorNavLink
                {...prevItem}
                subLabel={
                  <Translate
                    id="theme.blog.post.paginator.newerPost"
                    message="較新一篇"
                  />
                }
              />
            ) : (
              /* 若無文章則保留透明佔位符，維持排版平衡 */
              <div style={{ border: '1px solid transparent', width: '100%' }} />
            )}
          </div>

          {/* 隨機閱讀 (中間按鈕) */}
          <div className="custom-pagination-item">
            <Link
              to="/random"
              className="pagination-nav__link custom-random-link"
            >
              {/* 直接使用 Docusaurus 內建的 class，保證字體大小與顏色 100% 相同 */}
              <div className="pagination-nav__sublabel">
                貼文扭蛋機
              </div>
              <div className="pagination-nav__label">
                隨機閱讀
              </div>
            </Link>
          </div>

          {/* 較舊一篇 */}
          <div className="custom-pagination-item">
            {nextItem ? (
              <PaginatorNavLink
                {...nextItem}
                subLabel={
                  <Translate
                    id="theme.blog.post.paginator.olderPost"
                    message="較舊一篇"
                  />
                }
                isNext
              />
            ) : (
              <div style={{ border: '1px solid transparent', width: '100%' }} />
            )}
          </div>
        </div>
      </nav>
    </>
  );
}