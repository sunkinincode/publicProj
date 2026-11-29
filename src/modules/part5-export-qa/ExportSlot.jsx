import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SEMESTER_END,
  DEFAULT_SEMESTER_START,
  downloadIcsFile,
  generateIcsContent,
} from './icsGenerator';
import { exportTimetablePng } from './pngExporter';
import sampleIcsRaw from './sample-schedule.ics?raw';
import './exportSlot.css';

/**
 * โมดูลส่วนที่ 5 (คนที่ 5 - Export & QA Lead):
 * - ปุ่มส่งออกปฏิทินมือถือ (.ics) พร้อมวันเปิด–ปิดเทอมและการแจ้งเตือน
 * - ปุ่มบันทึกรูปภาพตารางเรียน PNG ความคมชัดสูง (แนวนอน / แนวตั้ง 9:16)
 * - ปุ่มดาวน์โหลดไฟล์ตัวอย่าง .ics สำหรับทดสอบในวันประชุม M1
 */
export function ExportSlot({ enrolledCourses = [] }) {
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];

  const [isOpen, setIsOpen] = useState(false);
  const [semesterStart, setSemesterStart] = useState(DEFAULT_SEMESTER_START);
  const [semesterEnd, setSemesterEnd] = useState(DEFAULT_SEMESTER_END);
  const [includeClasses, setIncludeClasses] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'ok' | 'error', text: string }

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

  // ปิด popover เมื่อคลิกนอกกรอบหรือกด Escape
  useEffect(() => {
    if (!isOpen) return undefined;

    function handleMouseDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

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
        classAlarmMinutes: 15,
        examAlarmDays: 1,
      });
      downloadIcsFile(content, 'psu-schedule.ics');
      setStatus({
        type: 'ok',
        text: `ดาวน์โหลด psu-schedule.ics เรียบร้อยแล้ว (${courses.length} วิชา)`,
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
        text: 'ดาวน์โหลดไฟล์ตัวอย่าง sample-schedule.ics แล้ว (ลองเปิดใน Google/Apple Calendar ได้เลย)',
      });
    } catch {
      setStatus({ type: 'error', text: 'ไม่สามารถดาวน์โหลดไฟล์ตัวอย่างได้' });
    }
  }

  async function handleExportPng(orientation) {
    if (courses.length === 0 || isExportingPng) return;

    setIsExportingPng(true);
    setStatus(null);
    try {
      const result = await exportTimetablePng(courses, { orientation });
      setStatus({
        type: 'ok',
        text: `บันทึกรูปภาพ ${result.filename} (${result.width}×${result.height}px) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถบันทึกรูปภาพ PNG ได้',
      });
    } finally {
      setIsExportingPng(false);
    }
  }

  const dateInvalid = Boolean(semesterStart && semesterEnd && semesterEnd < semesterStart);

  return (
    <div className="m5-export-wrap" ref={wrapRef}>
      <button
        type="button"
        className="m5-trigger-btn"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setStatus(null);
        }}
        title="ส่งออกตารางเรียนเป็นไฟล์ปฏิทิน (.ics) หรือรูปภาพ (.png)"
      >
        <span>ส่งออก</span>
        {courses.length > 0 && <span className="m5-count-badge">{courses.length}</span>}
        <span className="m5-caret" aria-hidden="true">
          {isOpen ? '▴' : '▾'}
        </span>
      </button>

      {isOpen && (
        <div className="m5-popover" role="dialog" aria-label="ตัวเลือกการส่งออกตารางเรียน">
          <div className="m5-popover-header">
            <div>
              <h3 className="m5-popover-title">ส่งออกตารางเรียน</h3>
              <p className="m5-summary">
                {courses.length > 0
                  ? `${courses.length} วิชา · ${totalCredits} หน่วยกิต${
                      unscheduledCount > 0 ? ` (ออนไลน์ไม่ระบุเวลา ${unscheduledCount})` : ''
                    }`
                  : 'ยังไม่ได้เลือกรายวิชาในตาราง'}
              </p>
            </div>
            <button
              type="button"
              className="m5-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="ปิดเมนูส่งออก"
            >
              ×
            </button>
          </div>

          {courses.length === 0 && (
            <div className="m5-hint-box">
              เลือกรายวิชาจากแถบด้านซ้ายก่อนเพื่อส่งออกตารางของคุณ หรือกด{' '}
              <strong>ลองไฟล์ตัวอย่าง (.ics)</strong> ด้านล่างเพื่อทดสอบนำเข้าปฏิทิน
            </div>
          )}

          <div className="m5-divider" />

          {/* ส่วนที่ 1: ส่งออกปฏิทินมือถือ (.ics) */}
          <div className="m5-section">
            <h4 className="m5-section-title">
              <span>1. ปฏิทินมือถือ</span>
              <span className="m5-tag">.ics · UTF-8</span>
            </h4>

            <div className="m5-date-grid">
              <label className="m5-field">
                <span className="m5-field-label">วันเปิดเทอม</span>
                <input
                  type="date"
                  className="m5-date-input"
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
                  className="m5-date-input"
                  value={semesterEnd}
                  onChange={(e) => {
                    setSemesterEnd(e.target.value);
                    setStatus(null);
                  }}
                />
              </label>
            </div>

            <div className="m5-check-list">
              <label className="m5-check-label">
                <input
                  type="checkbox"
                  checked={includeClasses}
                  onChange={(e) => setIncludeClasses(e.target.checked)}
                />
                <span>คาบเรียนรายสัปดาห์ (แจ้งเตือน 15 นาที)</span>
              </label>
              <label className="m5-check-label">
                <input
                  type="checkbox"
                  checked={includeExams}
                  onChange={(e) => setIncludeExams(e.target.checked)}
                />
                <span>วันสอบ Midterm / Final (แจ้งเตือน 1 วัน)</span>
              </label>
            </div>

            {dateInvalid && (
              <div className="m5-status m5-status--error" role="alert">
                วันปิดเทอมต้องไม่น้อยกว่าวันเปิดเทอม
              </div>
            )}

            <div className="m5-btn-col">
              <button
                type="button"
                className="m5-btn-primary"
                disabled={courses.length === 0 || (!includeClasses && !includeExams) || dateInvalid}
                onClick={handleDownloadIcs}
              >
                ดาวน์โหลดปฏิทิน (.ics)
              </button>
              <button
                type="button"
                className="m5-btn-secondary"
                onClick={handleDownloadSampleIcs}
              >
                ลองไฟล์ตัวอย่าง (.ics)
              </button>
            </div>
          </div>

          <div className="m5-divider" />

          {/* ส่วนที่ 2: บันทึกรูปภาพตารางเรียน (PNG) */}
          <div className="m5-section">
            <h4 className="m5-section-title">
              <span>2. รูปภาพตารางเรียน</span>
              <span className="m5-tag">PNG · 2x HD</span>
            </h4>

            <div className="m5-btn-row">
              <button
                type="button"
                className="m5-btn-secondary"
                disabled={courses.length === 0 || isExportingPng}
                onClick={() => handleExportPng('landscape')}
              >
                {isExportingPng ? 'กำลังสร้าง...' : 'แนวนอน (Desktop)'}
              </button>
              <button
                type="button"
                className="m5-btn-secondary"
                disabled={courses.length === 0 || isExportingPng}
                onClick={() => handleExportPng('portrait')}
              >
                {isExportingPng ? 'กำลังสร้าง...' : 'แนวตั้ง 9:16 (มือถือ)'}
              </button>
            </div>
          </div>

          {status && (
            <div
              className={`m5-status ${
                status.type === 'error' ? 'm5-status--error' : 'm5-status--ok'
              }`}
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
