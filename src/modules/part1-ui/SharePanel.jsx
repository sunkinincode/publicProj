import React, { useEffect, useMemo, useState } from 'react';
import {
  downloadIcsFile,
  generateIcsContent,
} from '../part5-export-qa/icsGenerator';
import { exportTimetablePng } from '../part5-export-qa/pngExporter';
import { getCreditSummary } from '../part3-timetable/scheduleUtils';
import { QrCodeSvg } from './qrCode';
import { encodeScheduleShareHash } from './sampleCourses';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const PLAN_IDS = ['A', 'B', 'C'];

function buildShareUrl(planId, courses) {
  const hash = encodeScheduleShareHash(planId, courses);
  if (typeof window === 'undefined') {
    return `http://localhost:5173/${hash}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${hash}`;
}

/**
 * หน้าต่างแชร์ตารางเรียนสำหรับ Desktop (เปิดจากปุ่ม "แชร์" บน Topbar)
 */
export function ShareModal({
  activePlan = 'A',
  plans = { A: [], B: [], C: [] },
  onSelectPlan,
  enrolledCourses = [],
}) {
  const { theme, isShareModalOpen, closeShareModal } = usePart1Theme();
  const [copied, setCopied] = useState(false);

  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const isDark = theme === 'dark';

  const shareUrl = useMemo(
    () => buildShareUrl(activePlan, courses),
    [activePlan, courses]
  );

  const summary = useMemo(() => getCreditSummary(courses), [courses]);

  useEffect(() => {
    if (!isShareModalOpen) {
      setCopied(false);
      return undefined;
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        closeShareModal();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isShareModalOpen, closeShareModal]);

  if (!isShareModalOpen) return null;

  async function handleCopyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', encodeScheduleShareHash(activePlan, courses));
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeShareModal();
      }}
    >
      <div
        className="m1-modal-card m1-share-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-share-modal-title"
      >
        <div className="m1-modal-header">
          <div>
            <h2 id="m1-share-modal-title" className="m1-modal-title">
              แชร์ตารางเรียน (แผน {activePlan})
            </h2>
            <p className="m1-modal-subtitle">
              รวม {summary.totalCredits} หน่วยกิต · {courses.length} วิชา · สแกน QR หรือส่งลิงก์ให้เพื่อนได้ทันที
            </p>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeShareModal}
            aria-label="ปิดหน้าต่างแชร์"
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

        <div className="m1-share-qr-card">
          <div className="m1-share-qr-frame">
            <QrCodeSvg value={shareUrl} size={132} />
          </div>
          <div className="m1-share-qr-copy">
            <div className="m1-share-qr-heading">สแกน QR Code เพื่อเปิดแผน {activePlan}</div>
            <p className="m1-share-qr-desc">
              ข้อมูลรายวิชาของแผน {activePlan} ถูกเข้ารหัสไว้ในลิงก์แล้ว เปิดบนมือถือหรือเครื่องอื่นได้โดยไม่ต้องล็อกอิน
            </p>
            <div className="m1-share-url-row">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="m1-share-url-input"
                aria-label="ลิงก์แชร์ตารางเรียน"
                onClick={(e) => e.currentTarget.select()}
              />
              <button
                type="button"
                className="m1-btn-primary m1-btn-sm-flat"
                onClick={handleCopyLink}
              >
                {copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกลิงก์'}
              </button>
            </div>
          </div>
        </div>

        <div className="m1-section">
          <div className="m1-section-label">แผนสำรองทั้งหมด</div>
          <div className="m1-share-plans-grid">
            {PLAN_IDS.map((planId) => {
              const planCourses = Array.isArray(plans?.[planId]) ? plans[planId] : [];
              const planSummary = getCreditSummary(planCourses);
              const isActive = planId === activePlan;
              return (
                <button
                  key={planId}
                  type="button"
                  className={`m1-share-plan-chip${isActive ? ' is-active' : ''}`}
                  onClick={() => onSelectPlan?.(planId)}
                >
                  <span>แผน {planId}</span>
                  <span className="m1-share-plan-meta">
                    {planCourses.length > 0
                      ? `${planSummary.totalCredits} นก. · ${planCourses.length} วิชา`
                      : 'ว่าง'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="m1-modal-divider" />

        <div className="m1-modal-footer">
          <span className="m1-modal-subtitle">
            {courses.length === 0 ? 'แนะนำให้เพิ่มรายวิชาก่อนแชร์' : 'ลิงก์พร้อมแชร์แล้ว'}
          </span>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm"
            onClick={closeShareModal}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * หน้า "แผน & แชร์" บนมือถือ (ตรงตาม 03 Mobile — แผน & แชร์ ใน Figma)
 */
export function MobileShareView({
  activePlan = 'A',
  plans = { A: [], B: [], C: [] },
  onSelectPlan,
  enrolledCourses = [],
}) {
  const [copied, setCopied] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const shareUrl = useMemo(
    () => buildShareUrl(activePlan, courses),
    [activePlan, courses]
  );

  async function handleCopyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', encodeScheduleShareHash(activePlan, courses));
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleExportIcs() {
    if (courses.length === 0) {
      setExportStatus({ type: 'error', text: 'กรุณาเพิ่มรายวิชาในตารางก่อนส่งออก' });
      return;
    }
    try {
      const ics = generateIcsContent(courses, { includeClasses: true, includeExams: true });
      downloadIcsFile(ics, `psu-schedule-plan-${activePlan.toLowerCase()}.ics`);
      setExportStatus({
        type: 'ok',
        text: `บันทึกปฏิทินแผน ${activePlan} (.ics) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setExportStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถสร้างไฟล์ .ics ได้',
      });
    }
  }

  async function handleExportPng() {
    if (courses.length === 0) {
      setExportStatus({ type: 'error', text: 'กรุณาเพิ่มรายวิชาในตารางก่อนเซฟรูป' });
      return;
    }
    if (isExportingPng) return;
    setIsExportingPng(true);
    setExportStatus(null);
    try {
      const result = await exportTimetablePng(courses, {
        preset: 'mobile',
        title: `แผน ${activePlan} · ตารางเรียน ม.อ.`,
      });
      setExportStatus({
        type: 'ok',
        text: `บันทึกรูป ${result.filename} เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setExportStatus({
        type: 'error',
        text: err?.message || 'ไม่สามารถสร้างรูปภาพ PNG ได้',
      });
    } finally {
      setIsExportingPng(false);
    }
  }

  return (
    <section className="m1-mobile-share" aria-label="แผนสำรองและแชร์ตารางเรียน">
      {/* การ์ด 1: แผนสำรอง (A / B / C) */}
      <div className="m1-mobile-card m1-mobile-share-card">
        <h2 className="m1-mobile-share-title">แผนสำรอง (A / B / C)</h2>

        {PLAN_IDS.map((planId) => {
          const planCourses = Array.isArray(plans?.[planId]) ? plans[planId] : [];
          const summary = getCreditSummary(planCourses);
          const isActive = planId === activePlan;

          if (isActive) {
            return (
              <button
                key={planId}
                type="button"
                className="m1-plan-row is-active"
                onClick={() => onSelectPlan?.(planId)}
              >
                <span className="m1-plan-row-name">แผน {planId} (ใช้งานอยู่)</span>
                <span className="m1-plan-row-meta">
                  {summary.totalCredits} นก. · {planCourses.length} วิชา
                </span>
              </button>
            );
          }

          if (planCourses.length === 0) {
            return (
              <button
                key={planId}
                type="button"
                className="m1-plan-row is-empty"
                onClick={() => onSelectPlan?.(planId)}
              >
                <span>+ แผน {planId}</span>
              </button>
            );
          }

          return (
            <button
              key={planId}
              type="button"
              className="m1-plan-row"
              onClick={() => onSelectPlan?.(planId)}
            >
              <span className="m1-plan-row-name">แผน {planId}</span>
              <span className="m1-plan-row-action">
                {summary.totalCredits} นก. · สลับใช้ ›
              </span>
            </button>
          );
        })}
      </div>

      {/* การ์ด 2: แชร์ (QR Code + คัดลอกลิงก์) */}
      <div className="m1-mobile-card m1-mobile-qr-card">
        <div className="m1-mobile-qr-box">
          <QrCodeSvg value={shareUrl} size={64} />
        </div>
        <div className="m1-mobile-qr-body">
          <div className="m1-mobile-qr-label">แชร์</div>
          <button
            type="button"
            className="m1-btn-secondary m1-btn-full"
            onClick={handleCopyLink}
          >
            {copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกลิงก์'}
          </button>
        </div>
      </div>

      {/* การ์ด 3: ส่งออกตารางเรียน */}
      <div className="m1-mobile-card m1-mobile-share-card">
        <div className="m1-mobile-qr-label">ส่งออกตารางเรียน</div>
        <div className="m1-mobile-export-row">
          <button
            type="button"
            className="m1-btn-secondary m1-btn-grow"
            onClick={handleExportIcs}
          >
            ปฏิทิน (.ics)
          </button>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm-flat m1-btn-grow"
            onClick={handleExportPng}
            disabled={isExportingPng}
          >
            {isExportingPng ? 'กำลังสร้าง...' : 'เซฟภาพ PNG'}
          </button>
        </div>

        {exportStatus && (
          <div
            className={`m1-export-status${
              exportStatus.type === 'error' ? ' is-error' : ' is-ok'
            }`}
            role="status"
          >
            {exportStatus.text}
          </div>
        )}
      </div>
    </section>
  );
}
