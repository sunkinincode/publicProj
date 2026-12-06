import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ACCENT_THEMES,
  BG_PRESETS,
  clearBgError,
  closeBgPanel,
  initBackgroundHydration,
  openBgPanel,
  removeBackgroundImage,
  resetAppearance,
  setAccentId,
  setBgOpacity,
  setBgPresetId,
  setMobileTab,
  uploadBackgroundFile,
  usePart1Appearance,
} from './themeStore';
import { PrivacyNoticeModal } from './PrivacyNoticeModal';
import { UserGuideModal } from './UserGuideModal';
import './part1.css';

function formatFileMeta(meta) {
  if (!meta) return '';
  const typeMap = {
    'image/jpeg': 'JPG',
    'image/png': 'PNG',
    'image/webp': 'WebP',
  };
  const typeLabel = typeMap[String(meta.type || '').toLowerCase()] || 'IMAGE';
  const bytes = Number(meta.size) || 0;
  if (bytes >= 1024 * 1024) {
    return `${typeLabel} · ${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${typeLabel} · ${kb} KB`;
}

function TrashIcon() {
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
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function CalendarNavIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <path d="M3 10h18" />
    </svg>
  );
}

function SearchNavIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function PaletteNavIcon() {
  return (
    <svg
      width="18"
      height="18"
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

/**
 * โมดูลส่วนที่ 1 (คนที่ 1 - UI Shell & IndexedDB Storage Lead):
 * - หน้าต่างตั้งค่า "พื้นหลังตารางเรียน" (5 สีพื้นหลัง + สีธีมหลัก + อัปโหลดรูปลง IndexedDB + ความจาง)
 * - คู่มือสอนใช้งาน 4 ขั้นตอน (UserGuideModal)
 * - แถบนำทางด้านล่างสำหรับมือถือ (ตารางเรียน / ค้นหาวิชา / รูปพื้นหลัง)
 */
export function ThemePanelSlot() {
  const {
    themeMode,
    accentId,
    bgPresetId,
    bgOpacity,
    bgImageUrl,
    bgImageMeta,
    bgLoading,
    bgError,
    bgPanelOpen,
    mobileTab,
  } = usePart1Appearance();

  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    initBackgroundHydration();
  }, []);

  useEffect(() => {
    if (!bgPanelOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        closeBgPanel();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bgPanelOpen]);

  async function handleFileSelected(file) {
    if (!file) return;
    await uploadBackgroundFile(file);
  }

  async function handleInputChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      await handleFileSelected(file);
    }
  }

  async function handleDrop(event) {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      await handleFileSelected(file);
    }
  }

  function triggerFilePicker() {
    clearBgError();
    fileInputRef.current?.click();
  }

  const isDark = themeMode === 'dark';

  return (
    <>
      {bgPanelOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="p1-backdrop"
            role="presentation"
            onClick={closeBgPanel}
          >
            <div
              className="p1-modal p1-bg-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="p1BgModalTitle"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="p1-modal-header">
                <div>
                  <h2 id="p1BgModalTitle" className="p1-modal-title">
                    พื้นหลังตารางเรียน
                  </h2>
                  <p className="p1-modal-subtitle">
                    เลือกสีพื้นหลังของเว็บ หรืออัปโหลดรูปจากเครื่อง
                  </p>
                </div>
                <button
                  type="button"
                  className="p1-close-btn"
                  onClick={closeBgPanel}
                  aria-label="ปิดหน้าต่างตั้งค่าพื้นหลัง"
                >
                  ×
                </button>
              </div>

              {/* 1. 5 สีพื้นหลังเรียบตา */}
              <div className="p1-section">
                <div className="p1-section-label">สีพื้นหลังของเว็บ</div>
                <div className="p1-swatch-grid" role="radiogroup" aria-label="เลือกสีพื้นหลังของเว็บ">
                  {BG_PRESETS.map((preset) => {
                    const active = bgPresetId === preset.id;
                    const swatchHex = isDark ? preset.dark : preset.light;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`p1-swatch-card${active ? ' is-active' : ''}`}
                        onClick={() => setBgPresetId(preset.id)}
                      >
                        <span
                          className="p1-swatch-box"
                          style={{ backgroundColor: swatchHex }}
                        >
                          {active && (
                            <span className="p1-swatch-check" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </span>
                        <span className="p1-swatch-name">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ตัวเลือกสีธีมหลัก (ค่าเริ่มต้น PSU Blue) */}
              <div className="p1-section">
                <div className="p1-section-label">สีธีมหลักของปุ่มและเน้นข้อความ</div>
                <div className="p1-accent-row" role="radiogroup" aria-label="เลือกสีธีมหลัก">
                  {ACCENT_THEMES.map((theme) => {
                    const active = accentId === theme.id;
                    const dotColor = isDark ? theme.swatchDark : theme.swatchLight;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`p1-accent-pill${active ? ' is-active' : ''}`}
                        onClick={() => setAccentId(theme.id)}
                      >
                        <span
                          className="p1-accent-dot"
                          style={{ backgroundColor: dotColor }}
                          aria-hidden="true"
                        />
                        <span>{theme.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. รูปจากเครื่องของคุณ (IndexedDB) */}
              <div className="p1-section">
                <div className="p1-section-head-row">
                  <span className="p1-section-label">รูปจากเครื่องของคุณ</span>
                  {bgImageUrl && (
                    <span className="p1-status-badge">✓ กำลังใช้งาน</span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="p1-hidden-input"
                  onChange={handleInputChange}
                  aria-label="เลือกไฟล์รูปพื้นหลัง"
                />

                {bgImageUrl ? (
                  <div className="p1-photo-card">
                    <img
                      src={bgImageUrl}
                      alt={bgImageMeta?.name || 'ภาพพื้นหลังที่เลือก'}
                      className="p1-photo-thumb"
                    />
                    <div className="p1-photo-info">
                      <div className="p1-photo-name" title={bgImageMeta?.name || ''}>
                        {bgImageMeta?.name || 'background-image'}
                      </div>
                      <div className="p1-photo-meta">
                        {formatFileMeta(bgImageMeta)}
                      </div>
                    </div>
                    <div className="p1-photo-actions">
                      <button
                        type="button"
                        className="p1-btn-secondary"
                        onClick={triggerFilePicker}
                        disabled={bgLoading}
                      >
                        {bgLoading ? 'กำลังบันทึก...' : 'เปลี่ยนรูป'}
                      </button>
                      <button
                        type="button"
                        className="p1-btn-danger-icon"
                        onClick={removeBackgroundImage}
                        disabled={bgLoading}
                        aria-label="ลบรูปพื้นหลัง"
                        title="ลบรูปพื้นหลัง"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`p1-upload-dropzone${isDragOver ? ' is-drag-over' : ''}`}
                    onClick={triggerFilePicker}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={handleDrop}
                    disabled={bgLoading}
                  >
                    <UploadIcon />
                    <span className="p1-upload-title">
                      {bgLoading ? 'กำลังบันทึกรูปลงเครื่อง...' : 'อัปโหลดรูปจากเครื่อง'}
                    </span>
                    <span className="p1-upload-hint">
                      รองรับ JPG, PNG, WebP · ขนาดไม่เกิน 5 MB
                    </span>
                  </button>
                )}

                {bgError && (
                  <div className="p1-error-alert" role="alert">
                    {bgError}
                  </div>
                )}
              </div>

              {/* 3. ความจางของรูปพื้นหลัง */}
              <div className="p1-section">
                <div className="p1-slider-head">
                  <label htmlFor="p1BgOpacityRange" className="p1-section-label">
                    ความจางของรูปพื้นหลัง
                  </label>
                  <span className="p1-opacity-value">{bgOpacity}%</span>
                </div>
                <input
                  id="p1BgOpacityRange"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={bgOpacity}
                  onChange={(event) => setBgOpacity(event.target.value)}
                  className="p1-opacity-slider"
                />
                <p className="p1-helper-text">
                  ปรับให้จางลงเพื่อให้อ่านตัวหนังสือบนตารางได้ชัด
                </p>
              </div>

              <div className="p1-persistence-note">
                จำพื้นหลังไว้ในเครื่องอัตโนมัติ (รีเฟรชไม่หาย)
              </div>

              <div className="p1-modal-footer">
                <button
                  type="button"
                  className="p1-btn-secondary"
                  onClick={resetAppearance}
                  disabled={bgLoading}
                >
                  คืนค่าเริ่มต้น
                </button>
                <button
                  type="button"
                  className="p1-btn-primary"
                  onClick={closeBgPanel}
                >
                  เสร็จสิ้น
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <UserGuideModal />
      <PrivacyNoticeModal />

      {typeof document !== 'undefined' &&
        createPortal(
          <nav className="p1-mobile-nav" aria-label="แถบนำทางบนมือถือ">
            <button
              type="button"
              className={`p1-mobile-nav-btn${
                mobileTab === 'timetable' && !bgPanelOpen ? ' is-active' : ''
              }`}
              onClick={() => setMobileTab('timetable')}
              aria-pressed={mobileTab === 'timetable' && !bgPanelOpen}
            >
              <CalendarNavIcon />
              <span>ตารางเรียน</span>
            </button>

            <button
              type="button"
              className={`p1-mobile-nav-btn${
                mobileTab === 'search' && !bgPanelOpen ? ' is-active' : ''
              }`}
              onClick={() => setMobileTab('search')}
              aria-pressed={mobileTab === 'search' && !bgPanelOpen}
            >
              <SearchNavIcon />
              <span>ค้นหาวิชา</span>
            </button>

            <button
              type="button"
              className={`p1-mobile-nav-btn${bgPanelOpen ? ' is-active' : ''}`}
              onClick={openBgPanel}
              aria-pressed={bgPanelOpen}
            >
              <PaletteNavIcon />
              <span>รูปพื้นหลัง</span>
            </button>
          </nav>,
          document.body
        )}
    </>
  );
}
