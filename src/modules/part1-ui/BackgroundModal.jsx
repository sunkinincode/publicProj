import React, { useEffect, useRef, useState } from 'react';
import { formatFileSize, formatFileType } from './bgStorage';
import { WEB_BG_PRESETS } from './colorUtils';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';
import iconTrashLight from './assets/icon-trash-light.svg';
import iconTrashDark from './assets/icon-trash-dark.svg';
import iconCheckCircleLight from './assets/icon-check-circle-light.svg';
import iconCheckCircleDark from './assets/icon-check-circle-dark.svg';
import photoPlaceholderLight from './assets/photo-placeholder-light.svg';
import photoPlaceholderDark from './assets/photo-placeholder-dark.svg';

/**
 * เนื้อหาตั้งค่าพื้นหลังตารางเรียน (ใช้ร่วมกันทั้ง Modal บน Desktop และการ์ดตั้งค่าบน Mobile)
 */
export function BackgroundSettingsContent({ showHeader = false, showMobileReset = false }) {
  const {
    theme,
    bgPreset,
    bgOpacity,
    bgImage,
    bgSaving,
    bgError,
    setBgPreset,
    setBgOpacity,
    uploadBgImage,
    removeBgImage,
    resetBackground,
  } = usePart1Theme();

  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isDark = theme === 'dark';
  const hasCustomBackground = Boolean(bgImage) || bgPreset !== 'default' || bgOpacity !== 35;

  async function handleFiles(fileList) {
    const file = fileList && fileList[0];
    if (!file) return;
    await uploadBgImage(file);
  }

  function handleFileChange(event) {
    handleFiles(event.target.files);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragOver(false);
    handleFiles(event.dataTransfer?.files);
  }

  return (
    <div className="m1-bg-settings-body">
      {showHeader && (
        <div className="m1-inline-card-header">
          <div>
            <h2 className="m1-modal-title">พื้นหลังตารางเรียน</h2>
            <p className="m1-modal-subtitle">เลือกสีพื้นหลัง หรืออัปโหลดรูปจากเครื่อง</p>
          </div>
          {showMobileReset && hasCustomBackground && (
            <button
              type="button"
              className="m1-btn-ghost-sm"
              onClick={resetBackground}
            >
              คืนค่าเริ่มต้น
            </button>
          )}
        </div>
      )}

      {/* 1. สีพื้นหลังของเว็บ (5 Presets) */}
      <div className="m1-section">
        <div className="m1-section-label">สีพื้นหลังของเว็บ</div>
        <div className="m1-presets-row" role="radiogroup" aria-label="สีพื้นหลังของเว็บ">
          {WEB_BG_PRESETS.map((preset) => {
            const palette = isDark ? preset.dark : preset.light;
            const isActive = bgPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                className={`m1-preset-tile${isActive ? ' is-active' : ''}`}
                onClick={() => setBgPreset(preset.id)}
              >
                <span
                  className="m1-preset-swatch"
                  style={{
                    backgroundColor: palette.swatch,
                    borderColor: palette.border,
                  }}
                />
                <span className="m1-preset-label">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. รูปจากเครื่องของคุณ (IndexedDB Persistent Upload) */}
      <div className="m1-section">
        <div className="m1-photo-header-row">
          <span className="m1-section-label">รูปจากเครื่องของคุณ</span>
          {bgImage && <span className="m1-active-status-badge">✓ กำลังใช้งาน</span>}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="m1-sr-only"
          onChange={handleFileChange}
          aria-label="เลือกรูปภาพพื้นหลัง"
        />

        {bgImage ? (
          <div className="m1-active-photo-card">
            <img
              src={bgImage.url}
              alt={bgImage.name}
              width={56}
              height={42}
              className="m1-photo-thumb"
            />
            <div className="m1-photo-info">
              <div className="m1-photo-name" title={bgImage.name}>
                {bgImage.name}
              </div>
              <div className="m1-photo-meta">
                {formatFileType(bgImage.type, bgImage.name)} · {formatFileSize(bgImage.size)}
              </div>
            </div>
            <div className="m1-photo-actions">
              <button
                type="button"
                className="m1-photo-change-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={bgSaving}
              >
                {bgSaving ? 'กำลังบันทึก...' : 'เปลี่ยนรูป'}
              </button>
              <button
                type="button"
                className="m1-photo-delete-btn"
                onClick={removeBgImage}
                disabled={bgSaving}
                aria-label="ลบรูปพื้นหลัง"
                title="ลบรูปพื้นหลัง"
              >
                <img
                  src={isDark ? iconTrashDark : iconTrashLight}
                  alt=""
                  width={13}
                  height={13}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`m1-upload-dropzone${isDragOver ? ' is-drag-over' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            disabled={bgSaving}
          >
            <img
              src={isDark ? photoPlaceholderDark : photoPlaceholderLight}
              alt=""
              width={56}
              height={42}
              className="m1-upload-placeholder-icon"
              aria-hidden="true"
            />
            <div className="m1-upload-copy">
              <span className="m1-upload-title">
                {bgSaving ? 'กำลังบันทึกรูปภาพ...' : 'อัปโหลดรูปพื้นหลัง'}
              </span>
              <span className="m1-upload-hint">
                คลิกหรือลากไฟล์มาวาง · รองรับ JPG, PNG, WEBP สูงสุด 10 MB
              </span>
            </div>
          </button>
        )}

        {bgError && (
          <div className="m1-inline-error" role="alert">
            {bgError}
          </div>
        )}
      </div>

      {/* 3. ความจางของรูปพื้นหลัง (0–100%) */}
      <div className="m1-section">
        <div className="m1-slider-header">
          <label htmlFor="m1-bg-opacity-slider" className="m1-slider-label">
            ความจางของรูปพื้นหลัง
          </label>
          <span className="m1-slider-value">{bgOpacity}%</span>
        </div>
        <input
          id="m1-bg-opacity-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={bgOpacity}
          onChange={(e) => setBgOpacity(e.target.value)}
          className="m1-range-slider"
          style={{ '--m1-slider-pct': `${bgOpacity}%` }}
        />
        <p className="m1-slider-helper">
          ปรับให้จางลงเพื่อให้อ่านตัวหนังสือบนตารางได้ชัด
        </p>
      </div>

      {/* 4. Auto-Save Footnote */}
      <div className="m1-autosave-footnote">
        <img
          src={isDark ? iconCheckCircleDark : iconCheckCircleLight}
          alt=""
          width={13}
          height={13}
          aria-hidden="true"
        />
        <span>จำพื้นหลังไว้ในเครื่องอัตโนมัติ (รีเฟรชไม่หาย)</span>
      </div>
    </div>
  );
}

/**
 * หน้าต่าง Modal ตั้งค่าพื้นหลังตารางเรียนสำหรับ Desktop
 */
export function BackgroundModal() {
  const { theme, isBgModalOpen, closeBgModal, resetBackground } = usePart1Theme();

  useEffect(() => {
    if (!isBgModalOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeBgModal();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBgModalOpen, closeBgModal]);

  if (!isBgModalOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBgModal();
      }}
    >
      <div
        className="m1-modal-card m1-bg-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-bg-modal-title"
      >
        <div className="m1-modal-header">
          <div>
            <h2 id="m1-bg-modal-title" className="m1-modal-title">
              พื้นหลังตารางเรียน
            </h2>
            <p className="m1-modal-subtitle">
              เลือกสีพื้นหลังของเว็บ หรืออัปโหลดรูปจากเครื่อง
            </p>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeBgModal}
            aria-label="ปิดหน้าต่างพื้นหลัง"
          >
            <img
              src={isDark ? iconCloseDark : iconCloseLight}
              alt=""
              width={18}
              height={18}
              aria-hidden="true"
            />
          </button>
        </div>

        <BackgroundSettingsContent />

        <div className="m1-modal-divider" />

        <div className="m1-modal-footer">
          <button
            type="button"
            className="m1-btn-ghost"
            onClick={resetBackground}
          >
            คืนค่าเริ่มต้น
          </button>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm"
            onClick={closeBgModal}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}
