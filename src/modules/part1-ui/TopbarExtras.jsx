import React, { useEffect } from 'react';
import {
  initBackgroundHydration,
  openBgPanel,
  openGuide,
  openPrivacy,
  toggleBgPanel,
  toggleThemeMode,
  usePart1Appearance,
} from './themeStore';
import './part1.css';

function PhotoIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L6 19" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

/**
 * โมดูลส่วนที่ 1 (คนที่ 1 - UI Shell & Theme/Background Lead):
 * ปุ่มควบคุมบนแถบด้านบน:
 * - ปุ่ม "วิธีใช้งาน" เปิดคู่มือสอนใช้ 4 ขั้นตอน
 * - ปุ่ม "PDPA & แหล่งข้อมูล" เปิดหน้าต่างนโยบายคุ้มครองข้อมูลส่วนบุคคล
 * - ปุ่ม "รูปพื้นหลัง" เปิดหน้าต่างตั้งค่าพื้นหลังและสีธีม
 * - ปุ่ม "โหมดมืด / โหมดสว่าง" สลับธีม Light / Matte Dark
 */
export function TopbarExtras() {
  const { themeMode, bgImageUrl, bgPresetId, bgPanelOpen, guideOpen, privacyOpen } =
    usePart1Appearance();

  useEffect(() => {
    initBackgroundHydration();
  }, []);

  const hasCustomBg = Boolean(bgImageUrl) || bgPresetId !== 'default';
  const isDark = themeMode === 'dark';

  return (
    <div className="p1-topbar-actions" aria-label="เครื่องมือหน้าตาและคู่มือ">
      <button
        type="button"
        className={`p1-btn-guide${guideOpen ? ' is-active' : ''}`}
        onClick={openGuide}
        aria-haspopup="dialog"
        aria-expanded={guideOpen}
      >
        วิธีใช้งาน
      </button>

      <button
        type="button"
        className={`p1-btn-topbar${privacyOpen ? ' is-open' : ''}`}
        onClick={openPrivacy}
        aria-haspopup="dialog"
        aria-expanded={privacyOpen}
        title="นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) และแหล่งที่มาของข้อมูล"
      >
        <ShieldIcon />
        <span>PDPA &amp; แหล่งข้อมูล</span>
      </button>

      <button
        type="button"
        className={`p1-btn-topbar${bgPanelOpen ? ' is-open' : ''}`}
        onClick={bgPanelOpen ? toggleBgPanel : openBgPanel}
        aria-haspopup="dialog"
        aria-expanded={bgPanelOpen}
        title="เลือกสีพื้นหลัง ธีม หรืออัปโหลดรูปพื้นหลัง"
      >
        <PhotoIcon />
        <span>รูปพื้นหลัง</span>
        {hasCustomBg && <span className="p1-active-dot" aria-hidden="true" />}
      </button>

      <button
        type="button"
        className="p1-btn-topbar"
        onClick={toggleThemeMode}
        aria-pressed={isDark}
        title={isDark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืดถนอมสายตา'}
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
        <span>{isDark ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
      </button>
    </div>
  );
}
