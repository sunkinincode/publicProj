import React, { useEffect, useMemo, useState } from 'react';
import {
  COURSE_COLOR_SWATCHES,
  deriveCourseCardPalette,
  getDefaultCourseColor,
  hexToHue,
  hueToHex,
  normalizeHex,
  resolveSwatchHexForTheme,
} from './colorUtils';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';
import iconCheckmarkLight from './assets/icon-checkmark-light.svg';
import iconCheckmarkDark from './assets/icon-checkmark-dark.svg';

const POPOVER_WIDTH = 276;
const POPOVER_EST_HEIGHT = 312;

/**
 * หน้าต่างเปลี่ยนสีการ์ดวิชาบนตารางเรียน (8 สีแนะนำ + Color Picker + Hue Slider)
 * - Desktop: ลอยข้างการ์ดที่คลิกโดยไม่มีฉากมืดบังตาราง (ตรงตาม 01 Desktop ใน Figma)
 * - Mobile: แสดงกลางจอพร้อมปุ่มลบรายวิชา
 */
export function CourseColorPopover({ enrolledCourses = [], onRemoveCourse }) {
  const {
    theme,
    isColorPopoverOpen,
    activeColorCourseCode,
    colorPopoverAnchor,
    courseColors,
    setCourseColor,
    resetCourseColor,
    setActiveColorCourseCode,
    closeColorPopover,
  } = usePart1Theme();

  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const selectedCourse =
    courses.find((c) => c.code === activeColorCourseCode) || courses[0] || null;

  const isDark = theme === 'dark';
  const storedHex = selectedCourse ? courseColors[selectedCourse.code] : null;
  const activeHex = selectedCourse
    ? resolveSwatchHexForTheme(
        storedHex || getDefaultCourseColor(selectedCourse.code, theme),
        theme
      )
    : '#2d74b8';

  const [hexDraft, setHexDraft] = useState(activeHex.toUpperCase());

  useEffect(() => {
    setHexDraft(activeHex.toUpperCase());
  }, [activeHex, selectedCourse?.code]);

  useEffect(() => {
    if (!isColorPopoverOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeColorPopover();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isColorPopoverOpen, closeColorPopover]);

  const floatingStyle = useMemo(() => {
    if (
      !colorPopoverAnchor ||
      typeof window === 'undefined' ||
      window.innerWidth <= 820
    ) {
      return null;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 16;

    // วางให้อยู่เยื้องขวาล่างของการ์ดที่คลิก (เหมือน 01 Desktop ใน Figma) และไม่ล้นขอบจอ
    let left = colorPopoverAnchor.right + 12;
    if (left + POPOVER_WIDTH > vw - pad) {
      left = Math.max(pad, colorPopoverAnchor.left - POPOVER_WIDTH - 12);
    }
    if (left + POPOVER_WIDTH > vw - pad) {
      left = vw - POPOVER_WIDTH - pad;
    }

    let top = colorPopoverAnchor.top - 10;
    if (top + POPOVER_EST_HEIGHT > vh - pad) {
      top = Math.max(pad, vh - POPOVER_EST_HEIGHT - pad);
    }
    top = Math.max(68, top);

    return {
      position: 'fixed',
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      margin: 0,
    };
  }, [colorPopoverAnchor]);

  if (!isColorPopoverOpen || !selectedCourse) return null;

  const previewPalette = deriveCourseCardPalette(activeHex, theme);
  const currentHue = hexToHue(activeHex);

  function handleHexInputChange(event) {
    const raw = event.target.value;
    setHexDraft(raw.toUpperCase());
    const normalized = normalizeHex(raw);
    if (normalized) {
      setCourseColor(selectedCourse.code, normalized);
    }
  }

  function handleHexBlur() {
    setHexDraft(activeHex.toUpperCase());
  }

  const isAnchoredDesktop = Boolean(floatingStyle);

  return (
    <div
      className={isAnchoredDesktop ? 'm1-popover-clickaway' : 'm1-modal-backdrop m1-color-backdrop'}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeColorPopover();
      }}
    >
      <div
        className="m1-color-popover"
        style={floatingStyle || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-color-popover-title"
      >
        <div className="m1-color-header">
          <div className="m1-color-header-text">
            <h2 id="m1-color-popover-title" className="m1-color-title">
              เปลี่ยนสีการ์ดวิชา
            </h2>
            <div className="m1-color-subtitle">
              {selectedCourse.code} · {selectedCourse.nameTh}
            </div>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeColorPopover}
            aria-label="ปิดหน้าต่างเปลี่ยนสี"
          >
            <img
              src={isDark ? iconCloseDark : iconCloseLight}
              alt=""
              width={16}
              height={16}
              aria-hidden="true"
            />
          </button>
        </div>

        {!isAnchoredDesktop && courses.length > 1 && (
          <div className="m1-course-selector-row" role="tablist" aria-label="เลือกรายวิชา">
            {courses.map((course) => {
              const dotHex = resolveSwatchHexForTheme(
                courseColors[course.code] || getDefaultCourseColor(course.code, theme),
                theme
              );
              const isSelected = course.code === selectedCourse.code;
              return (
                <button
                  key={course.subjectId || course.code}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`m1-course-chip${isSelected ? ' is-active' : ''}`}
                  onClick={() => setActiveColorCourseCode(course.code)}
                  title={`${course.code} ${course.nameTh}`}
                >
                  <span
                    className="m1-course-chip-dot"
                    style={{ backgroundColor: dotHex }}
                    aria-hidden="true"
                  />
                  <span>{course.code}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="m1-color-section">
          <div className="m1-color-label">สีแนะนำ</div>
          <div className="m1-swatches-row">
            {COURSE_COLOR_SWATCHES.map((swatch) => {
              const swatchHex = isDark ? swatch.darkHex : swatch.lightHex;
              const isSelected = swatchHex === activeHex;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  className={`m1-color-swatch${isSelected ? ' is-selected' : ''}`}
                  style={{
                    backgroundColor: swatchHex,
                    '--m1-swatch-ring': isDark
                      ? 'rgba(91, 146, 196, 0.35)'
                      : 'rgba(45, 116, 184, 0.35)',
                  }}
                  onClick={() => setCourseColor(selectedCourse.code, swatchHex)}
                  aria-label={swatch.label}
                  aria-pressed={isSelected}
                  title={swatch.label}
                >
                  {isSelected && (
                    <img
                      src={isDark ? iconCheckmarkDark : iconCheckmarkLight}
                      alt=""
                      width={12}
                      height={12}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="m1-color-section">
          <div className="m1-color-label">เลือกสีเอง</div>
          <div className="m1-custom-color-row">
            <label className="m1-color-well-wrap" title="เลือกสีจากจานสี">
              <input
                type="color"
                value={activeHex}
                onChange={(e) => setCourseColor(selectedCourse.code, e.target.value)}
                className="m1-color-well-input"
                aria-label="เลือกสีการ์ดวิชา"
              />
              <span
                className="m1-color-well-swatch"
                style={{ backgroundColor: activeHex }}
              />
            </label>

            <input
              type="text"
              value={hexDraft}
              onChange={handleHexInputChange}
              onBlur={handleHexBlur}
              maxLength={7}
              spellCheck={false}
              className="m1-hex-input"
              aria-label="รหัสสี Hex"
            />

            <div
              className="m1-live-tint-preview"
              style={{
                backgroundColor: previewPalette.bg,
                borderColor: previewPalette.border,
              }}
            >
              <span
                className="m1-live-tint-bar"
                style={{ backgroundColor: previewPalette.accent }}
              />
              <span
                className="m1-live-tint-text"
                style={{ color: previewPalette.code }}
              >
                ตัวอย่าง
              </span>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={359}
            step={1}
            value={currentHue}
            onChange={(e) =>
              setCourseColor(selectedCourse.code, hueToHex(e.target.value, theme))
            }
            className="m1-hue-slider"
            aria-label="ปรับเฉดสี"
          />

          <p className="m1-color-helper">พื้นการ์ดจะปรับให้อ่อนกว่าแถบสีอัตโนมัติ</p>
        </div>

        <div className="m1-modal-divider" />

        <div className="m1-color-footer">
          <div className="m1-color-footer-left">
            <button
              type="button"
              className="m1-btn-ghost-sm"
              onClick={() => resetCourseColor(selectedCourse.code)}
            >
              คืนค่าเริ่มต้น
            </button>
            {onRemoveCourse && (
              <button
                type="button"
                className="m1-btn-danger-link"
                onClick={() => {
                  onRemoveCourse(selectedCourse.subjectId);
                  closeColorPopover();
                }}
              >
                ลบวิชา
              </button>
            )}
          </div>
          <button
            type="button"
            className="m1-btn-primary m1-btn-xs"
            onClick={closeColorPopover}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}
