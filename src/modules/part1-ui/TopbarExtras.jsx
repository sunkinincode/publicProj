import React from 'react';
import { ExportMenu } from './ExportMenu';
import { usePart1Theme } from './usePart1Theme';
import logoPsuLight from './assets/logo-psu-light.svg';
import logoPsuDark from './assets/logo-psu-dark.svg';
import iconSunLight from './assets/icon-sun-light.svg';
import iconSunDark from './assets/icon-sun-dark.svg';
import iconMoonLight from './assets/icon-moon-light.svg';
import iconMoonDark from './assets/icon-moon-dark.svg';
import './part1Theme.css';

const PLAN_IDS = ['A', 'B', 'C'];
const DEFAULT_PLAN_LABELS = {
  A: 'แผน A (แผนหลัก)',
  B: 'แผน B (สำรอง 1)',
  C: 'แผน C (สำรอง 2)',
};

/**
 * ปุ่มสลับโหมดสีสว่าง / สีมืดแบบ Segmented Pill (ใช้ร่วมกันทั้ง Header และตั้งค่าบนมือถือ)
 */
export function ThemeToggle({ className = '' }) {
  const { theme, setTheme } = usePart1Theme();
  const isLight = theme === 'light';

  return (
    <div
      className={`m1-theme-toggle${className ? ` ${className}` : ''}`}
      role="group"
      aria-label="เลือกโหมดสี"
    >
      <button
        type="button"
        className={`m1-theme-option${isLight ? ' is-active' : ''}`}
        onClick={() => setTheme('light')}
        aria-pressed={isLight}
      >
        <img
          src={isLight ? iconSunLight : iconSunDark}
          alt=""
          width={14}
          height={14}
          aria-hidden="true"
        />
        <span>สว่าง</span>
      </button>

      <button
        type="button"
        className={`m1-theme-option${!isLight ? ' is-active' : ''}`}
        onClick={() => setTheme('dark')}
        aria-pressed={!isLight}
      >
        <img
          src={isLight ? iconMoonLight : iconMoonDark}
          alt=""
          width={14}
          height={14}
          aria-hidden="true"
        />
        <span>มืด</span>
      </button>
    </div>
  );
}

/**
 * โลโก้แบรนด์ PSU Class Schedule และปุ่มเปิดคู่มือใช้งาน 4 ขั้นตอน
 */
export function TopbarBrand() {
  const { theme, openGuideModal } = usePart1Theme();

  return (
    <div className="m1-brand-wrap">
      <img
        src={theme === 'dark' ? logoPsuDark : logoPsuLight}
        alt="PSU Class Schedule"
        width={28}
        height={28}
        className="m1-brand-logo"
      />
      <h1 className="m1-brand-title">PSU Class Schedule</h1>
      <button
        type="button"
        className="m1-guide-pill"
        onClick={openGuideModal}
        title="เปิดคู่มือการใช้งาน 4 ขั้นตอน"
      >
        วิธีใช้งาน
      </button>
    </div>
  );
}

/**
 * ปุ่มควบคุมหน้าตาเว็บใน Topbar (รูปพื้นหลัง + โหมดสว่าง/มืด)
 */
export function TopbarExtras() {
  const { theme, toggleTheme, bgImage, bgPreset, openBgModal, isBgModalOpen } = usePart1Theme();
  const hasCustomBg = Boolean(bgImage) || bgPreset !== 'default';

  return (
    <div className="m1-topbar-extras">
      <button
        type="button"
        className={`m1-btn-secondary m1-bg-trigger${hasCustomBg ? ' has-active-bg' : ''}`}
        onClick={openBgModal}
        aria-expanded={isBgModalOpen}
        aria-haspopup="dialog"
        title="เลือกสีพื้นหลังเว็บหรืออัปโหลดรูปภาพ (จำถาวรด้วย IndexedDB)"
      >
        {hasCustomBg && <span className="m1-active-dot" aria-hidden="true" />}
        <span>รูปพื้นหลัง</span>
      </button>

      <ThemeToggle className="m1-desktop-only" />

      <button
        type="button"
        className="m1-mobile-theme-btn"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
        title={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
      >
        <img
          src={theme === 'dark' ? iconSunLight : iconMoonLight}
          alt=""
          width={16}
          height={16}
          className={theme === 'dark' ? 'm1-icon-bright-dark' : undefined}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

/**
 * Topbar หลักตรงตาม Figma:
 * - Desktop: แบรนด์ + วิธีใช้งาน | แท็บ แผน A / แผน B / แผน C | แชร์ + รูปพื้นหลัง + สว่าง/มืด + เซฟรูป / .ics
 * - Mobile: โลโก้ + PSU Class Schedule | วิธีใช้งาน + ปุ่มสลับสว่าง/มืด
 */
export function FigmaTopbar({
  activePlan = 'A',
  plans = { A: [], B: [], C: [] },
  planNames = null,
  onSelectPlan,
  enrolledCourses = [],
  planActionsSlot = null,
  onOpenShare = null,
}) {
  const {
    theme,
    toggleTheme,
    bgImage,
    bgPreset,
    openGuideModal,
    openBgModal,
    openShareModal,
    isBgModalOpen,
    isShareModalOpen,
  } = usePart1Theme();

  const isDark = theme === 'dark';
  const hasCustomBg = Boolean(bgImage) || bgPreset !== 'default';

  return (
    <header className="m1-topbar" role="banner">
      {/* ฝั่งซ้าย: แบรนด์และคู่มือ (Desktop: รวมปุ่มวิธีใช้งานไว้ทางซ้าย) */}
      <div className="m1-topbar-left">
        <img
          src={isDark ? logoPsuDark : logoPsuLight}
          alt="PSU Class Schedule"
          width={28}
          height={28}
          className="m1-brand-logo"
        />
        <h1 className="m1-brand-title">PSU Class Schedule</h1>
        <button
          type="button"
          className="m1-guide-pill m1-desktop-only"
          onClick={openGuideModal}
          title="เปิดคู่มือการใช้งาน 4 ขั้นตอน"
        >
          วิธีใช้งาน
        </button>
      </div>

      {/* ตรงกลาง (Desktop): แท็บสลับแผน A / B / C + ปุ่มจัดการแผน */}
      <div className="part4-topbar-center">
        <nav className="m1-plan-tabs m1-desktop-only" aria-label="แผนตารางเรียน">
          {PLAN_IDS.map((planId) => {
            const isActive = activePlan === planId;
            const count = Array.isArray(plans?.[planId]) ? plans[planId].length : 0;
            const rawName = typeof planNames?.[planId] === 'string' ? planNames[planId].trim() : '';
            const isCustomName = Boolean(rawName && rawName !== DEFAULT_PLAN_LABELS[planId]);
            const displayLabel = isCustomName ? rawName : `แผน ${planId}`;
            const tooltipBase = rawName || `แผน ${planId}`;
            return (
              <button
                key={planId}
                type="button"
                className={`m1-plan-tab${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onSelectPlan?.(planId)}
                title={`${tooltipBase}${count > 0 ? ` (${count} วิชา)` : ''}`}
              >
                <span className="part4-topbar-plan-label">{displayLabel}</span>
              </button>
            );
          })}
        </nav>
        {planActionsSlot}
      </div>

      {/* ฝั่งขวา (Desktop): แชร์, รูปพื้นหลัง, สว่าง/มืด, เซฟรูป / .ics */}
      <div className="m1-topbar-right m1-desktop-only">
        <button
          type="button"
          className="m1-btn-secondary"
          onClick={onOpenShare || openShareModal}
          aria-expanded={onOpenShare ? undefined : isShareModalOpen}
          aria-haspopup="dialog"
          title="แชร์ตารางเรียนเป็นลิงก์หรือ QR Code"
        >
          แชร์
        </button>

        <button
          type="button"
          className={`m1-btn-secondary m1-bg-trigger${hasCustomBg ? ' has-active-bg' : ''}`}
          onClick={openBgModal}
          aria-expanded={isBgModalOpen}
          aria-haspopup="dialog"
          title="เลือกสีพื้นหลังเว็บหรืออัปโหลดรูปภาพ (จำถาวรด้วย IndexedDB)"
        >
          {hasCustomBg && <span className="m1-active-dot" aria-hidden="true" />}
          <span>รูปพื้นหลัง</span>
        </button>

        <ThemeToggle />

        <ExportMenu enrolledCourses={enrolledCourses} activePlan={activePlan} />
      </div>

      {/* ฝั่งขวา (Mobile): ปุ่มวิธีใช้งาน + ปุ่มสลับสว่าง/มืด */}
      <div className="m1-mobile-header-actions">
        <button
          type="button"
          className="m1-guide-pill"
          onClick={openGuideModal}
          title="เปิดคู่มือการใช้งาน 4 ขั้นตอน"
        >
          วิธีใช้งาน
        </button>

        <button
          type="button"
          className="m1-mobile-theme-btn"
          onClick={toggleTheme}
          aria-label={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
          title={isDark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
        >
          <img
            src={isDark ? iconSunLight : iconMoonLight}
            alt=""
            width={16}
            height={16}
            className={isDark ? 'm1-icon-bright-dark' : undefined}
            aria-hidden="true"
          />
        </button>
      </div>
    </header>
  );
}
