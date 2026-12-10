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
import { getSectionClashPreview } from './sampleCourses';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';
import iconCheckmarkLight from './assets/icon-checkmark-light.svg';
import iconCheckmarkDark from './assets/icon-checkmark-dark.svg';

/**
 * หน้าต่างรายละเอียดรายวิชาที่ลงอยู่ในตาราง พร้อมแผงเปลี่ยนสีการ์ดแบบพับเปิด-ปิดภายในหน้าต่างเดียว
 * - Desktop: Centered Modal (กว้างสูงสุด 560px)
 * - Mobile: Bottom Sheet ขึ้นจากด้านล่างพร้อมจุดจับด้านบน
 */
export function CourseColorPopover({
  subjects = [],
  enrolledCourses = [],
  onRemoveCourse,
}) {
  const {
    theme,
    isColorPopoverOpen,
    activeColorCourseCode,
    courseColors,
    setCourseColor,
    resetCourseColor,
    closeColorPopover,
  } = usePart1Theme();

  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const selectedCourse =
    courses.find(
      (c) => c.code === activeColorCourseCode || c.subjectId === activeColorCourseCode
    ) ||
    courses[0] ||
    null;

  const isDark = theme === 'dark';
  const storedHex = selectedCourse ? courseColors[selectedCourse.code] : null;
  const activeHex = selectedCourse
    ? resolveSwatchHexForTheme(
        storedHex || getDefaultCourseColor(selectedCourse.code, theme),
        theme
      )
    : '#2d74b8';

  const [hexDraft, setHexDraft] = useState(activeHex.toUpperCase());
  const [isColorEditorOpen, setIsColorEditorOpen] = useState(false);

  useEffect(() => {
    setHexDraft(activeHex.toUpperCase());
  }, [activeHex, selectedCourse?.code]);

  // รีเซ็ตให้แผงเปลี่ยนสีพับเก็บไว้เสมอทุกครั้งที่เปิดการ์ดวิชาใหม่
  useEffect(() => {
    setIsColorEditorOpen(false);
  }, [isColorPopoverOpen, activeColorCourseCode]);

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

  const fullSubject = useMemo(() => {
    if (!selectedCourse) return null;
    const list = subjects || [];
    return (
      list.find((s) => s.id === selectedCourse.subjectId) ||
      list.find((s) => s.code === selectedCourse.code) ||
      null
    );
  }, [subjects, selectedCourse]);

  const mergedSection = useMemo(() => {
    if (!selectedCourse) return null;
    const liveSec =
      fullSubject?.sections?.find((sec) => sec.sec === selectedCourse.sec) || null;
    if (!liveSec) return selectedCourse.section || null;
    return {
      ...liveSec,
      ...(selectedCourse.section || {}),
      seats:
        selectedCourse.section?.seats && selectedCourse.section.seats !== '-'
          ? selectedCourse.section.seats
          : liveSec.seats,
      group:
        selectedCourse.section?.group && selectedCourse.section.group !== 'ทั่วไป'
          ? selectedCourse.section.group
          : liveSec.group || selectedCourse.section?.group,
      isRestrictedGroup:
        selectedCourse.section?.isRestrictedGroup ?? liveSec.isRestrictedGroup,
      midterm:
        selectedCourse.section?.midterm && selectedCourse.section.midterm !== '-'
          ? selectedCourse.section.midterm
          : liveSec.midterm,
      final:
        selectedCourse.section?.final && selectedCourse.section.final !== '-'
          ? selectedCourse.section.final
          : liveSec.final,
    };
  }, [selectedCourse, fullSubject]);

  const otherCourses = useMemo(() => {
    if (!selectedCourse) return [];
    return courses.filter((item) => item.subjectId !== selectedCourse.subjectId);
  }, [courses, selectedCourse]);

  const { classClashRefs, examClashRefs } = useMemo(() => {
    if (!mergedSection) return { classClashRefs: [], examClashRefs: [] };
    return getSectionClashPreview(mergedSection, otherCourses);
  }, [mergedSection, otherCourses]);

  if (!isColorPopoverOpen || !selectedCourse) return null;

  const previewPalette = deriveCourseCardPalette(activeHex, theme);
  const currentHue = hexToHue(activeHex);

  const courseCode = selectedCourse.code || fullSubject?.code || '';
  const nameTh = fullSubject?.nameTh || selectedCourse.nameTh || courseCode;
  const nameEn = (fullSubject?.nameEn || selectedCourse.nameEn || '').trim();
  const showEnName =
    nameEn && nameEn.toLowerCase() !== nameTh.trim().toLowerCase();

  const campusText = selectedCourse.campus || fullSubject?.campus || '';
  const rawCredits = fullSubject?.credits;
  const creditsText =
    rawCredits && rawCredits !== campusText && !String(rawCredits).startsWith('วิทยาเขต')
      ? rawCredits
      : `${selectedCourse.creditNum ?? fullSubject?.creditNum ?? 0} หน่วยกิต`;

  const facultyText =
    fullSubject?.faculty && fullSubject.faculty !== '-'
      ? fullSubject.faculty
      : selectedCourse.isManual
        ? 'รายวิชาที่เพิ่มเอง'
        : 'ไม่ระบุคณะ';
  const deptText =
    fullSubject?.dept &&
    fullSubject.dept !== '-' &&
    fullSubject.dept !== fullSubject.faculty
      ? fullSubject.dept
      : '';

  const prereqs =
    Array.isArray(fullSubject?.prerequisites) && fullSubject.prerequisites.length > 0
      ? fullSubject.prerequisites
      : Array.isArray(selectedCourse.prerequisites)
        ? selectedCourse.prerequisites
        : [];
  const prereqLabel =
    prereqs.length > 0
      ? prereqs.join(', ')
      : fullSubject?.prerequisiteText && fullSubject.prerequisiteText !== '-'
        ? fullSubject.prerequisiteText
        : '';

  const rawUrl = fullSubject?.url || selectedCourse?.url || '';
  const sisUrl =
    typeof rawUrl === 'string' && rawUrl.startsWith('https://sis.psu.ac.th/')
      ? rawUrl
      : '';

  const hasInstructors =
    Array.isArray(mergedSection?.instructors) && mergedSection.instructors.length > 0;
  const roomText =
    mergedSection?.room || (mergedSection?.isOnline ? 'ONLINE' : 'ไม่ระบุห้องเรียน');
  const seatGroupText = `${mergedSection?.seats || '-'}${
    mergedSection?.group ? ` · ${mergedSection.group}` : ''
  }`;
  const midtermText =
    mergedSection?.midterm && mergedSection.midterm !== '-'
      ? mergedSection.midterm
      : 'ไม่มีสอบ / รอประกาศ';
  const finalText =
    mergedSection?.final && mergedSection.final !== '-'
      ? mergedSection.final
      : 'ไม่มีสอบ / รอประกาศ';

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

  return (
    <div
      className="m1-modal-backdrop m1-enrolled-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeColorPopover();
      }}
    >
      <div
        className="m1-modal-card m1-enrolled-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-enrolled-detail-title"
      >
        <div
          className="m1-enrolled-accent-strip"
          style={{ backgroundColor: previewPalette.accent }}
          aria-hidden="true"
        />

        <div className="m1-enrolled-inner">
          <div className="m1-sheet-drag-handle" aria-hidden="true" />

          {/* Header ข้อมูลเต็มของรายวิชาที่อยู่ในตาราง */}
          <div className="m1-detail-header">
            <div className="m1-detail-header-copy">
              <div className="m1-detail-badges">
                <span
                  className="m1-code-badge"
                  style={{
                    backgroundColor: previewPalette.bg,
                    border: `1px solid ${previewPalette.border}`,
                    color: previewPalette.code,
                  }}
                >
                  {courseCode}
                </span>
                <span className="m1-enrolled-sec-badge">
                  Sec {selectedCourse.sec}
                </span>
                <span className="m1-detail-credit-pill">{creditsText}</span>
                {campusText && (
                  <span className="m1-detail-campus-pill">{campusText}</span>
                )}
                {mergedSection?.isOnline && (
                  <span className="m1-course-tag is-violet">ONLINE</span>
                )}
                {mergedSection?.isRestrictedGroup && (
                  <span className="m1-course-tag is-amber">เฉพาะกลุ่มผู้เรียน</span>
                )}
              </div>

              <h2 id="m1-enrolled-detail-title" className="m1-detail-title">
                {nameTh}
              </h2>

              {showEnName && <div className="m1-detail-name-en">{nameEn}</div>}

              <div className="m1-detail-faculty-line">
                <strong>คณะที่เปิดสอน:</strong> {facultyText}
                {deptText ? ` · ${deptText}` : ''}
              </div>

              {sisUrl && (
                <div className="m1-detail-sis-row">
                  <a
                    href={sisUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m1-detail-sis-link"
                  >
                    เปิดดูข้อมูลเต็มและชื่อผู้สอนบน PSU SIS ↗
                  </a>
                </div>
              )}
            </div>

            <button
              type="button"
              className="m1-icon-close-btn"
              onClick={closeColorPopover}
              aria-label="ปิดหน้าต่างรายละเอียดรายวิชา"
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

          <div className="m1-modal-divider" />

          {/* เนื้อหาหลักเลื่อนได้ */}
          <div className="m1-enrolled-detail-body">
            {prereqLabel && (
              <div className="m1-detail-prereq-banner">
                <strong>วิชาบังคับก่อน:</strong> {prereqLabel}
              </div>
            )}

            {(classClashRefs.length > 0 || examClashRefs.length > 0) && (
              <div className="m1-enrolled-clash-banner">
                {classClashRefs.length > 0 && (
                  <span className="m1-detail-clash-pill">
                    เวลาเรียนชน: {classClashRefs.join(', ')}
                  </span>
                )}
                {examClashRefs.length > 0 && (
                  <span className="m1-detail-clash-pill">
                    {examClashRefs.join(', ')}
                  </span>
                )}
              </div>
            )}

            {/* ตารางข้อมูลของ Sec ที่ลงอยู่ */}
            <div className="m1-enrolled-info-box">
              <div className="m1-detail-sec-grid">
                <div className="m1-detail-field">
                  <span className="m1-detail-field-label">วัน–เวลาเรียน</span>
                  <span className="m1-detail-field-value">
                    {mergedSection?.dayTime || 'ไม่ระบุวัน-เวลา'}
                  </span>
                </div>

                <div className="m1-detail-field">
                  <span className="m1-detail-field-label">ห้องเรียน</span>
                  <span className="m1-detail-field-value">{roomText}</span>
                </div>

                <div className="m1-detail-field is-full">
                  <span className="m1-detail-field-label">อาจารย์ผู้สอน</span>
                  <span className="m1-detail-field-value">
                    {hasInstructors ? (
                      mergedSection.instructors.join(', ')
                    ) : sisUrl ? (
                      <>
                        <a
                          href={sisUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="m1-detail-inline-link"
                        >
                          ตรวจสอบรายชื่อผู้สอนบน PSU SIS ↗
                        </a>
                        <span className="m1-detail-pdpa-note">
                          {' '}
                          (ไม่เก็บข้อมูลส่วนบุคคลตาม PDPA)
                        </span>
                      </>
                    ) : (
                      'ตรวจสอบรายชื่อผู้สอนบน PSU SIS'
                    )}
                  </span>
                </div>

                <div className="m1-detail-field is-full">
                  <span className="m1-detail-field-label">ที่นั่ง / กลุ่มผู้เรียน</span>
                  <span
                    className={`m1-detail-field-value${
                      mergedSection?.isRestrictedGroup ? ' is-restricted' : ''
                    }`}
                  >
                    {seatGroupText}
                  </span>
                </div>

                <div className="m1-detail-field">
                  <span className="m1-detail-field-label">สอบกลางภาค</span>
                  <span className="m1-detail-field-value">{midtermText}</span>
                </div>

                <div className="m1-detail-field">
                  <span className="m1-detail-field-label">สอบปลายภาค</span>
                  <span className="m1-detail-field-value">{finalText}</span>
                </div>
              </div>
            </div>

            {/* ปุ่มกดเปิด-ปิดแผงเปลี่ยนสีการ์ด */}
            <button
              type="button"
              className={`m1-color-toggle-btn${isColorEditorOpen ? ' is-open' : ''}`}
              aria-expanded={isColorEditorOpen}
              onClick={() => setIsColorEditorOpen((prev) => !prev)}
            >
              <span className="m1-color-toggle-left">
                <span
                  className="m1-color-toggle-dot"
                  style={{ backgroundColor: previewPalette.accent }}
                  aria-hidden="true"
                />
                <span>
                  {isColorEditorOpen ? 'ซ่อนแผงเปลี่ยนสีการ์ด' : 'เปลี่ยนสีการ์ด'}
                </span>
              </span>
              <span className="m1-color-toggle-right">
                <span className="m1-color-toggle-hex">{activeHex.toUpperCase()}</span>
                <span className="m1-color-toggle-chevron" aria-hidden="true">
                  {isColorEditorOpen ? '▴' : '▾'}
                </span>
              </span>
            </button>

            {isColorEditorOpen && (
              <div className="m1-inline-color-panel">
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
                        onChange={(e) =>
                          setCourseColor(selectedCourse.code, e.target.value)
                        }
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
                      setCourseColor(
                        selectedCourse.code,
                        hueToHex(e.target.value, theme)
                      )
                    }
                    className="m1-hue-slider"
                    aria-label="ปรับเฉดสี"
                  />

                  <div className="m1-inline-color-meta-row">
                    <p className="m1-color-helper">
                      พื้นการ์ดจะปรับให้อ่อนกว่าแถบสีอัตโนมัติ
                    </p>
                    <button
                      type="button"
                      className="m1-btn-ghost-sm"
                      onClick={() => resetCourseColor(selectedCourse.code)}
                    >
                      คืนค่าสีเริ่มต้น
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="m1-modal-divider" />

          <div className="m1-modal-footer m1-enrolled-footer">
            {onRemoveCourse ? (
              <button
                type="button"
                className="m1-btn-danger-outline"
                onClick={() => {
                  onRemoveCourse(selectedCourse.subjectId);
                  closeColorPopover();
                }}
              >
                ลบออกจากตาราง
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              className="m1-btn-primary m1-btn-sm"
              onClick={closeColorPopover}
            >
              เสร็จสิ้น
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
