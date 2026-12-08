import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CLASS_ALARM_OPTIONS,
  DEFAULT_SEMESTER_END,
  DEFAULT_SEMESTER_START,
  downloadIcsFile,
  EXAM_ALARM_OPTIONS,
  generateIcsContent,
} from '../part5-export-qa/icsGenerator';
import { exportTimetablePng, PNG_PRESETS } from '../part5-export-qa/pngExporter';
import sampleIcsRaw from '../part5-export-qa/sample-schedule.ics?raw';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const PRESET_LIST = [
  PNG_PRESETS.desktop,
  PNG_PRESETS['ipad-landscape'],
  PNG_PRESETS['ipad-portrait'],
  PNG_PRESETS.mobile,
];

/**
 * ปุ่ม Primary "เซฟรูป / .ics" บนแถบด้านบน พร้อม Popover ส่งออกไฟล์ปฏิทิน (.ics) และรูปภาพ PNG (Part 5)
 */
export function ExportMenu({ enrolledCourses = [], activePlan = 'A' }) {
  const { theme, isExportMenuOpen, setExportMenuOpen, toggleExportMenu } = usePart1Theme();
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const isDark = theme === 'dark';

  const [semesterStart, setSemesterStart] = useState(DEFAULT_SEMESTER_START);
  const [semesterEnd, setSemesterEnd] = useState(DEFAULT_SEMESTER_END);
  const [includeClasses, setIncludeClasses] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [classAlarmMinutes, setClassAlarmMinutes] = useState(15);
  const [examAlarmDaysList, setExamAlarmDaysList] = useState([1]);
  const [exportingPreset, setExportingPreset] = useState(null);
  const [status, setStatus] = useState(null);

  const wrapRef = useRef(null);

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

  function toggleExamAlarmDay(days) {
    setExamAlarmDaysList((prev) =>
      prev.includes(days)
        ? prev.filter((item) => item !== days)
        : [...prev, days].sort((a, b) => a - b)
    );
    setStatus(null);
  }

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
        examAlarmDaysList,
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
      const result = await exportTimetablePng(courses, {
        preset: presetId,
        title: `แผน ${activePlan} · ตารางเรียน ม.อ.`,
      });
      setStatus({
        type: 'ok',
        text: `บันทึกรูปภาพ ${result.filename} (${result.width}×${result.height}px) แล้ว`,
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

  const dateInvalid = Boolean(semesterStart && semesterEnd && semesterEnd < semesterStart);
  const isExportingPng = Boolean(exportingPreset);

  return (
    <div className="m1-export-wrap" ref={wrapRef}>
      <button
        type="button"
        className="m1-btn-primary m1-btn-sm-flat"
        aria-expanded={isExportMenuOpen}
        aria-haspopup="dialog"
        onClick={() => {
          setStatus(null);
          toggleExportMenu();
        }}
        title="บันทึกตารางเรียนเป็นรูปภาพ PNG หรือปฏิทินมือถือ .ics"
      >
        เซฟรูป / .ics
      </button>

      {isExportMenuOpen && (
        <div className="m1-export-popover" role="dialog" aria-label="ส่งออกตารางเรียน">
          <div className="m1-export-header">
            <div>
              <h3 className="m1-export-title">ส่งออกตารางเรียน (แผน {activePlan})</h3>
              <p className="m1-export-subtitle">
                {courses.length > 0
                  ? `${courses.length} วิชา · ${totalCredits} หน่วยกิต${
                      unscheduledCount > 0 ? ` (ไม่ระบุเวลา ${unscheduledCount})` : ''
                    }`
                  : 'ยังไม่ได้เลือกรายวิชาในตาราง'}
              </p>
            </div>
            <button
              type="button"
              className="m1-icon-close-btn"
              onClick={() => setExportMenuOpen(false)}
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
            <div className="m1-export-hint">
              เพิ่มรายวิชาลงตารางก่อนส่งออก หรือทดลองดาวน์โหลด <strong>ไฟล์ตัวอย่าง (.ics)</strong> ด้านล่าง
            </div>
          )}

          <div className="m1-modal-divider" />

          <div className="m1-export-section">
            <div className="m1-export-section-head">
              <span>1. บันทึกรูปภาพตารางเรียน</span>
              <span className="m1-export-tag">PNG · 2x HD</span>
            </div>
            <div className="m1-export-grid-2x2">
              {PRESET_LIST.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="m1-btn-secondary m1-export-preset-btn"
                  disabled={courses.length === 0 || isExportingPng}
                  onClick={() => handleExportPng(preset.id)}
                >
                  {exportingPreset === preset.id ? 'กำลังสร้าง...' : preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="m1-modal-divider" />

          <div className="m1-export-section">
            <div className="m1-export-section-head">
              <span>2. ปฏิทินมือถือ (.ics)</span>
              <span className="m1-export-tag">Google / Apple</span>
            </div>

            <div className="m1-export-date-grid">
              <label className="m1-field">
                <span className="m1-field-label">วันเปิดเทอม</span>
                <input
                  type="date"
                  className="m1-input-sm"
                  value={semesterStart}
                  onChange={(e) => {
                    setSemesterStart(e.target.value);
                    setStatus(null);
                  }}
                />
              </label>
              <label className="m1-field">
                <span className="m1-field-label">วันปิดเทอม</span>
                <input
                  type="date"
                  className="m1-input-sm"
                  value={semesterEnd}
                  onChange={(e) => {
                    setSemesterEnd(e.target.value);
                    setStatus(null);
                  }}
                />
              </label>
            </div>

            <div className="m1-export-check-row">
              <label className="m1-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeClasses}
                  onChange={(e) => setIncludeClasses(e.target.checked)}
                />
                <span>คาบเรียนรายสัปดาห์</span>
              </label>
              <select
                className="m1-select-sm"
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

            <div className="m1-export-exam-block">
              <label className="m1-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeExams}
                  onChange={(e) => setIncludeExams(e.target.checked)}
                />
                <span>วันสอบ Midterm / Final</span>
              </label>
              <div className="m1-chip-row" role="group" aria-label="แจ้งเตือนวันสอบล่วงหน้า">
                {EXAM_ALARM_OPTIONS.map((opt) => {
                  const active = examAlarmDaysList.includes(opt.days);
                  return (
                    <button
                      key={opt.days}
                      type="button"
                      className={`m1-mini-chip${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      disabled={!includeExams}
                      onClick={() => toggleExamAlarmDay(opt.days)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {dateInvalid && (
              <div className="m1-inline-error" role="alert">
                วันปิดเทอมต้องไม่น้อยกว่าวันเปิดเทอม
              </div>
            )}

            <div className="m1-export-btn-col">
              <button
                type="button"
                className="m1-btn-primary m1-btn-sm m1-btn-full"
                disabled={courses.length === 0 || (!includeClasses && !includeExams) || dateInvalid}
                onClick={handleDownloadIcs}
              >
                ดาวน์โหลดปฏิทิน (.ics)
              </button>
              <button
                type="button"
                className="m1-btn-secondary m1-btn-full"
                onClick={handleDownloadSampleIcs}
              >
                ลองไฟล์ตัวอย่าง (.ics)
              </button>
            </div>
          </div>

          {status && (
            <div
              className={`m1-export-status${status.type === 'error' ? ' is-error' : ' is-ok'}`}
              role="status"
            >
              {status.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
