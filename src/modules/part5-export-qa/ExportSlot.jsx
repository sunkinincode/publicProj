import React, { useEffect, useMemo, useRef, useState } from 'react';
import iconCloseDark from '../part1-ui/assets/icon-close-dark.svg';
import iconCloseLight from '../part1-ui/assets/icon-close-light.svg';
import { usePart1Theme } from '../part1-ui/usePart1Theme';
import {
  CLASS_ALARM_OPTIONS,
  DEFAULT_SEMESTER_END,
  DEFAULT_SEMESTER_START,
  downloadIcsFile,
  EXAM_ALARM_OPTIONS,
  generateIcsContent,
} from './icsGenerator';
import { exportExamSchedulePng, exportTimetablePng, PNG_PRESETS } from './pngExporter';
import sampleIcsRaw from './sample-schedule.ics?raw';
import './exportSlot.css';

const PRESET_LIST = [
  PNG_PRESETS.desktop,
  PNG_PRESETS['ipad-landscape'],
  PNG_PRESETS['ipad-portrait'],
  PNG_PRESETS.mobile,
];

const PNG_KIND_OPTIONS = [
  { id: 'schedule', label: 'ตารางเรียน' },
  { id: 'exam', label: 'ตารางสอบ' },
];

const PNG_THEME_OPTIONS = [
  { id: 'auto', label: 'ตามหน้าเว็บ' },
  { id: 'light', label: 'สว่าง' },
  { id: 'dark', label: 'มืด' },
];

function ExportPanelContent({
  courses,
  activePlan,
  titleId,
  onClose,
}) {
  const {
    theme,
    bgPreset,
    bgImage,
    bgOpacity,
    courseColors,
  } = usePart1Theme();

  const isDark = theme === 'dark';
  const hasCustomBg = Boolean(bgImage?.url) || bgPreset !== 'default';

  const [pngKind, setPngKind] = useState('schedule'); // 'schedule' | 'exam'
  const [pngThemeMode, setPngThemeMode] = useState('auto'); // 'auto' | 'light' | 'dark'
  const [includeBg, setIncludeBg] = useState(true);
  const [semesterStart, setSemesterStart] = useState(DEFAULT_SEMESTER_START);
  const [semesterEnd, setSemesterEnd] = useState(DEFAULT_SEMESTER_END);
  const [includeClasses, setIncludeClasses] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [classAlarmMinutes, setClassAlarmMinutes] = useState(15);
  const [examAlarmDays, setExamAlarmDays] = useState(1);
  const [exportingPreset, setExportingPreset] = useState(null);
  const [status, setStatus] = useState(null);

  const { totalCredits, unscheduledCount } = useMemo(() => {
    let credits = 0;
    let unscheduled = 0;
    courses.forEach((course) => {
      credits += Number(course?.creditNum) || 0;
      if (!course?.section?.slots || course.section.slots.length === 0) {
        unscheduled += 1;
      }
    });
    return { totalCredits: credits, unscheduledCount: unscheduled };
  }, [courses]);

  const effectivePngTheme = pngThemeMode === 'auto' ? theme : pngThemeMode;
  const dateInvalid = Boolean(semesterStart && semesterEnd && semesterEnd < semesterStart);
  const isExportingPng = Boolean(exportingPreset);
  const hasUnsetAlarm =
    (includeClasses && classAlarmMinutes === 0) ||
    (includeExams && examAlarmDays === 0);

  function handleDownloadIcs() {
    if (courses.length === 0) {
      setStatus({ type: 'error', text: 'กรุณาเลือกรายวิชาอย่างน้อย 1 วิชาก่อนส่งออก' });
      return;
    }
    if (!includeClasses && !includeExams) {
      setStatus({ type: 'error', text: 'กรุณาเลือกส่งออกอย่างน้อย 1 ประเภท (คาบเรียน หรือ วันสอบ)' });
      return;
    }

    try {
      const content = generateIcsContent(courses, {
        semesterStart,
        semesterEnd,
        includeClasses,
        includeExams,
        classAlarmMinutes,
        examAlarmDays,
      });
      downloadIcsFile(content, `psu-schedule-plan-${activePlan.toLowerCase()}.ics`);
      setStatus({
        type: 'ok',
        text: `ดาวน์โหลดไฟล์ปฏิทินแผน ${activePlan} เรียบร้อยแล้ว (${courses.length} วิชา)`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถสร้างไฟล์ปฏิทินได้ กรุณาตรวจสอบวันที่',
      });
    }
  }

  function handleDownloadSampleIcs() {
    try {
      downloadIcsFile(sampleIcsRaw, 'sample-schedule.ics');
      setStatus({
        type: 'ok',
        text: 'ดาวน์โหลดไฟล์ตัวอย่าง sample-schedule.ics เรียบร้อยแล้ว',
      });
    } catch {
      setStatus({ type: 'error', text: 'ไม่สามารถดาวน์โหลดไฟล์ตัวอย่างได้' });
    }
  }

  async function handleExportPng(presetId) {
    if (courses.length === 0 || exportingPreset) return;
    setExportingPreset(presetId);
    setStatus(null);
    try {
      const isExam = pngKind === 'exam';
      const exporter = isExam ? exportExamSchedulePng : exportTimetablePng;
      const result = await exporter(courses, {
        preset: presetId,
        activePlan,
        title: `แผน ${activePlan} · ${isExam ? 'ตารางสอบ' : 'ตารางเรียน'} ม.อ.`,
        theme: effectivePngTheme,
        bgPreset,
        bgImageUrl: bgImage?.url || null,
        bgOpacity,
        includeBg,
        courseColors,
      });
      const clashSuffix = isExam && result.hasAnyClash ? ' (พบวันสอบชน)' : '';
      setStatus({
        type: 'ok',
        text: `บันทึกรูปภาพ ${result.filename} (${result.width}×${result.height}px)${clashSuffix} แล้ว`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถบันทึกรูปภาพ PNG ได้',
      });
    } finally {
      setExportingPreset(null);
    }
  }

  return (
    <>
      <div className="m5-header">
        <div>
          <h3 id={titleId} className="m5-title">
            ส่งออกตารางเรียน (แผน {activePlan})
          </h3>
          <p className="m5-subtitle">
            {courses.length > 0
              ? `${courses.length} วิชา · ${totalCredits} หน่วยกิต${
                  unscheduledCount > 0 ? ` (ไม่ระบุเวลา ${unscheduledCount})` : ''
                }`
              : 'ยังไม่ได้เลือกรายวิชาในตาราง'}
          </p>
        </div>
        <button
          type="button"
          className="m5-icon-close-btn"
          onClick={onClose}
          aria-label="ปิดเมนูส่งออก"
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

      {courses.length === 0 && (
        <div className="m5-hint">
          เพิ่มรายวิชาลงตารางก่อนส่งออก หรือทดลองดาวน์โหลด <strong>ไฟล์ตัวอย่าง (.ics)</strong> ด้านล่าง
        </div>
      )}

      <div className="m5-divider" />

      {/* ส่วนที่ 1: บันทึกรูปภาพตารางเรียน / ตารางสอบ PNG 4 ขนาด */}
      <div className="m5-section">
        <div className="m5-section-head">
          <span>
            {pngKind === 'exam' ? '1. บันทึกรูปภาพตารางสอบ' : '1. บันทึกรูปภาพตารางเรียน'}
          </span>
          <span className="m5-tag">PNG · 2x HD</span>
        </div>

        <div className="m5-theme-row">
          <span className="m5-field-label">ประเภทภาพ</span>
          <div className="m5-segmented" role="group" aria-label="เลือกประเภทภาพ PNG">
            {PNG_KIND_OPTIONS.map((opt) => {
              const isActive = pngKind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`m5-seg-btn${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    setPngKind(opt.id);
                    setStatus(null);
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="m5-theme-row">
          <span className="m5-field-label">โหมดภาพ</span>
          <div className="m5-segmented" role="group" aria-label="เลือกโหมดสีของภาพ PNG">
            {PNG_THEME_OPTIONS.map((opt) => {
              const isActive = pngThemeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`m5-seg-btn${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    setPngThemeMode(opt.id);
                    setStatus(null);
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {hasCustomBg && (
          <label className="m5-checkbox-row m5-bg-toggle">
            <input
              type="checkbox"
              checked={includeBg}
              onChange={(e) => {
                setIncludeBg(e.target.checked);
                setStatus(null);
              }}
            />
            <span>รวมสี/รูปพื้นหลังที่แต่งไว้</span>
          </label>
        )}

        <div className="m5-grid-2x2">
          {PRESET_LIST.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="m5-btn-secondary m5-preset-btn"
              disabled={courses.length === 0 || isExportingPng}
              onClick={() => handleExportPng(preset.id)}
              title={`${preset.label} (${preset.width * 2}×${preset.height * 2}px)`}
            >
              {exportingPreset === preset.id ? 'กำลังสร้าง...' : preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="m5-divider" />

      {/* ส่วนที่ 2: ปฏิทินมือถือ (.ics) */}
      <div className="m5-section">
        <div className="m5-section-head">
          <span>2. ปฏิทินมือถือ (.ics)</span>
          <span className="m5-tag">Google / Apple</span>
        </div>

        <div className="m5-date-grid">
          <label className="m5-field">
            <span className="m5-field-label">วันเปิดเทอม</span>
            <input
              type="date"
              className="m5-input-sm"
              value={semesterStart}
              onChange={(e) => {
                setSemesterStart(e.target.value);
                setStatus(null);
              }}
            />
          </label>
          <label className="m5-field">
            <span className="m5-field-label">วันปิดเทอม</span>
            <input
              type="date"
              className="m5-input-sm"
              value={semesterEnd}
              onChange={(e) => {
                setSemesterEnd(e.target.value);
                setStatus(null);
              }}
            />
          </label>
        </div>

        <div className="m5-check-row">
          <label className="m5-checkbox-row">
            <input
              type="checkbox"
              checked={includeClasses}
              onChange={(e) => setIncludeClasses(e.target.checked)}
            />
            <span>คาบเรียนรายสัปดาห์</span>
          </label>
          <select
            className="m5-select-sm"
            aria-label="แจ้งเตือนก่อนเข้าเรียน"
            value={classAlarmMinutes}
            disabled={!includeClasses}
            onChange={(e) => {
              setClassAlarmMinutes(Number(e.target.value));
              setStatus(null);
            }}
          >
            {CLASS_ALARM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="m5-check-row">
          <label className="m5-checkbox-row">
            <input
              type="checkbox"
              checked={includeExams}
              onChange={(e) => setIncludeExams(e.target.checked)}
            />
            <span>วันสอบ Midterm / Final</span>
          </label>
          <select
            className="m5-select-sm"
            aria-label="แจ้งเตือนก่อนสอบ"
            value={examAlarmDays}
            disabled={!includeExams}
            onChange={(e) => {
              setExamAlarmDays(Number(e.target.value));
              setStatus(null);
            }}
          >
            {EXAM_ALARM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {hasUnsetAlarm && (
          <div className="m5-gcal-tip" role="note">
            <p>
              <strong>หมายเหตุ:</strong> Google Calendar จะใช้ค่าแจ้งเตือนเริ่มต้นของปฏิทินคุณ
              (โดยปกติ 10 นาที) แทน
            </p>
          </div>
        )}

        {dateInvalid && (
          <div className="m5-inline-error" role="alert">
            วันปิดเทอมต้องไม่น้อยกว่าวันเปิดเทอม
          </div>
        )}

        <div className="m5-btn-col">
          <button
            type="button"
            className="m5-btn-primary m5-btn-sm m5-btn-full"
            disabled={courses.length === 0 || (!includeClasses && !includeExams) || dateInvalid}
            onClick={handleDownloadIcs}
          >
            ดาวน์โหลดปฏิทิน (.ics)
          </button>
          <button
            type="button"
            className="m5-btn-secondary m5-btn-full"
            onClick={handleDownloadSampleIcs}
          >
            ลองไฟล์ตัวอย่าง (.ics)
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`m5-status${status.type === 'error' ? ' is-error' : ' is-ok'}`}
          role="status"
        >
          {status.text}
        </div>
      )}
    </>
  );
}

/**
 * ปุ่มส่งออกหลักบน Desktop Topbar ("เซฟรูป / .ics") พร้อม Popover ตัวเลือกครบชุด
 * โมดูลส่วนที่ 5 (คนที่ 5 - Export & QA Lead)
 */
export function ExportSlot({ enrolledCourses = [], activePlan = 'A' }) {
  const { isExportMenuOpen, setExportMenuOpen, toggleExportMenu } = usePart1Theme();
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!isExportMenuOpen) return undefined;

    function handleMouseDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setExportMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportMenuOpen, setExportMenuOpen]);

  return (
    <div className="m5-export-wrap" ref={wrapRef}>
      <button
        type="button"
        className="m5-trigger-btn"
        aria-expanded={isExportMenuOpen}
        aria-haspopup="dialog"
        onClick={toggleExportMenu}
        title="บันทึกตารางเรียนเป็นรูปภาพ PNG หรือปฏิทินมือถือ .ics"
      >
        เซฟรูป / .ics
      </button>

      {isExportMenuOpen && (
        <div className="m5-popover" role="dialog" aria-label="ส่งออกตารางเรียน">
          <ExportPanelContent
            courses={courses}
            activePlan={activePlan}
            onClose={() => setExportMenuOpen(false)}
          />
        </div>
      )}
    </div>
  );
}

/**
 * การ์ดส่งออกตารางเรียนบนมือถือ (แท็บ "แชร์"):
 * - ปุ่มส่งออกด่วน 2 ปุ่มตาม Figma (ปฏิทิน .ics + เซฟภาพ PNG มือถือ)
 * - ปุ่ม "ตั้งค่าส่งออกเพิ่มเติม" เปิด Bottom Sheet ที่มีตัวเลือกครบเหมือน Desktop
 */
export function MobileExportCard({ enrolledCourses = [], activePlan = 'A' }) {
  const { theme, bgPreset, bgImage, bgOpacity, courseColors } = usePart1Theme();
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];

  const [quickStatus, setQuickStatus] = useState(null);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => {
    if (!isSheetOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsSheetOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSheetOpen]);

  function handleQuickIcs() {
    if (courses.length === 0) {
      setQuickStatus({ type: 'error', text: 'กรุณาเพิ่มรายวิชาในตารางก่อนส่งออก' });
      return;
    }
    try {
      const ics = generateIcsContent(courses, { includeClasses: true, includeExams: true });
      downloadIcsFile(ics, `psu-schedule-plan-${activePlan.toLowerCase()}.ics`);
      setQuickStatus({
        type: 'ok',
        text: `บันทึกปฏิทินแผน ${activePlan} (.ics) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setQuickStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถสร้างไฟล์ .ics ได้',
      });
    }
  }

  async function handleQuickPng() {
    if (courses.length === 0) {
      setQuickStatus({ type: 'error', text: 'กรุณาเพิ่มรายวิชาในตารางก่อนเซฟรูป' });
      return;
    }
    if (isExportingPng) return;
    setIsExportingPng(true);
    setQuickStatus(null);
    try {
      const result = await exportTimetablePng(courses, {
        preset: 'mobile',
        activePlan,
        title: `แผน ${activePlan} · ตารางเรียน ม.อ.`,
        theme,
        bgPreset,
        bgImageUrl: bgImage?.url || null,
        bgOpacity,
        includeBg: true,
        courseColors,
      });
      setQuickStatus({
        type: 'ok',
        text: `บันทึกรูป ${result.filename} เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setQuickStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถสร้างรูปภาพ PNG ได้',
      });
    } finally {
      setIsExportingPng(false);
    }
  }

  return (
    <>
      <div className="m1-mobile-card m1-mobile-share-card">
        <div className="m1-mobile-qr-label">ส่งออกตารางเรียน</div>
        <div className="m1-mobile-export-row">
          <button
            type="button"
            className="m1-btn-secondary m1-btn-grow"
            onClick={handleQuickIcs}
          >
            ปฏิทิน (.ics)
          </button>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm-flat m1-btn-grow"
            onClick={handleQuickPng}
            disabled={isExportingPng}
          >
            {isExportingPng ? 'กำลังสร้าง...' : 'เซฟภาพ PNG'}
          </button>
        </div>

        <button
          type="button"
          className="m5-mobile-more-btn"
          aria-expanded={isSheetOpen}
          aria-haspopup="dialog"
          onClick={() => setIsSheetOpen(true)}
        >
          ตั้งค่าส่งออกเพิ่มเติม (PNG 4 ขนาด · แจ้งเตือน)
        </button>

        {quickStatus && (
          <div
            className={`m5-status${quickStatus.type === 'error' ? ' is-error' : ' is-ok'}`}
            role="status"
          >
            {quickStatus.text}
          </div>
        )}
      </div>

      {isSheetOpen && (
        <div
          className="m5-sheet-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSheetOpen(false);
          }}
        >
          <div
            className="m5-bottom-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="m5-mobile-export-sheet-title"
          >
            <div className="m5-sheet-handle" aria-hidden="true" />
            <ExportPanelContent
              courses={courses}
              activePlan={activePlan}
              titleId="m5-mobile-export-sheet-title"
              onClose={() => setIsSheetOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
