import React, {useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {useNavbarMobileSidebar, useThemeConfig} from '@docusaurus/theme-common/internal';
import {translate} from '@docusaurus/Translate';
import NavbarColorModeToggle from '@theme/Navbar/ColorModeToggle';
import IconClose from '@theme/Icon/Close';
import NavbarLogo from '@theme/Navbar/Logo';

// 手機側邊選單頂端：Logo、RSS 圖示、亮暗開關、關閉鈕
// RSS 的圖示與連結沿用 docusaurus.config.js 裡 className 為 navbar-rss 的那一項

function CloseButton() {
  const mobileSidebar = useNavbarMobileSidebar();
  return (
    <button
      type="button"
      aria-label={translate({
        id: 'theme.docs.sidebar.closeSidebarButtonAriaLabel',
        message: 'Close navigation bar',
        description: 'The ARIA label for close button of mobile sidebar',
      })}
      className="clean-btn navbar-sidebar__close"
      onClick={() => mobileSidebar.toggle()}>
      <IconClose color="var(--ifm-color-emphasis-600)" />
    </button>
  );
}

function RssMenu() {
  const {navbar} = useThemeConfig();
  const rss = navbar.items.find((item) => item.className === 'navbar-rss');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    // 用 pointerdown，避免打開的那一下 click 冒泡到 document 又馬上關掉
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  if (!rss) return null;

  return (
    <div ref={ref} className={clsx('dropdown navbar-rss-mobile', open && 'dropdown--show')}>
      <button
        type="button"
        className="clean-btn navbar-rss-mobile__button"
        aria-label={rss['aria-label']}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        dangerouslySetInnerHTML={{__html: rss.html}}
      />
      <ul className="dropdown__menu">
        {rss.items.map((item) => (
          <li key={item.href}>
            <a
              className="dropdown__link"
              href={item.href}
              target="_blank"
              rel="noopener noreferrer">
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function NavbarMobileSidebarHeader() {
  return (
    <div className="navbar-sidebar__brand">
      <NavbarLogo />
      <RssMenu />
      <NavbarColorModeToggle className="margin-right--md" />
      <CloseButton />
    </div>
  );
}
