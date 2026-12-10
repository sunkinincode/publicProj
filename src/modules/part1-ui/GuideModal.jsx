import React, { useEffect, useState } from 'react';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const GUIDE_STEPS = [
  {
    num: 1,
    title: 'เลือกวิทยาเขตและเทอม',
    description: 'เลือกได้ครบ 5 วิทยาเขต (รวมภูเก็ต) และสลับภาคเรียนที่ต้องการได้ทันที',
  },
  {
    num: 2,
    title: 'ค้นหาวิชา หรือกดจัดอัตโนมัติ',
    description: 'พิมพ์ค้นหาแล้วกดเลือก Sec ระบบช่วยนับหน่วยกิตและเตือนเวลาชน/Sec สาขา',
  },
  {
    num: 3,
    title: 'ทำแผนสำรอง A/B/C และแชร์',
    description: 'สลับแผนสำรองได้ทันที แชร์ลิงก์/QR',
  },
  {
    num: 4,
    title: 'ใส่รูปพื้นหลังและเซฟใช้งาน',
    description: 'อัปโหลดรูปพื้นหลัง (จำถาวรไม่หายเมื่อรีเฟรช) แล้วเซฟเป็น PNG หรือปฏิทิน .ics',
  },
];

/**
 * คู่มือใช้งาน 4 ขั้นตอน — แสดงแบบ Modal กลางจอ (Desktop) และ Bottom Sheet (Mobile)
 */
export function GuideModal() {
  const { theme, isGuideModalOpen, guideDismissed, closeGuideModal } = usePart1Theme();
  const [dontShowAgain, setDontShowAgain] = useState(guideDismissed);

  useEffect(() => {
    if (isGuideModalOpen) {
      setDontShowAgain(guideDismissed);
    }
  }, [isGuideModalOpen, guideDismissed]);

  useEffect(() => {
    if (!isGuideModalOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeGuideModal();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGuideModalOpen, closeGuideModal]);

  if (!isGuideModalOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className="m1-modal-backdrop m1-guide-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeGuideModal();
        }
      }}
    >
      <div
        className="m1-modal-card m1-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-guide-title"
      >
        <div className="m1-sheet-drag-handle" aria-hidden="true" />

        <div className="m1-modal-header m1-guide-header">
          <div>
            <h2 id="m1-guide-title" className="m1-guide-title">
              คู่มือใช้งาน (4 ขั้นตอน)
            </h2>
            <p className="m1-guide-subtitle">
              แสดงอัตโนมัติครั้งแรกที่เข้าเว็บ · เปิดดูซ้ำได้ที่ปุ่ม วิธีใช้งาน
            </p>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={() => closeGuideModal()}
            aria-label="ปิดคู่มือใช้งาน"
          >
            <img
              src={isDark ? iconCloseDark : iconCloseLight}
              alt=""
              width={20}
              height={20}
              aria-hidden="true"
            />
          </button>
        </div>

        <ol className="m1-guide-steps">
          {GUIDE_STEPS.map((step) => (
            <li key={step.num} className="m1-guide-step">
              <span className="m1-guide-step-badge">{step.num}</span>
              <div className="m1-guide-step-copy">
                <div className="m1-guide-step-title">{step.title}</div>
                <div className="m1-guide-step-desc">{step.description}</div>
              </div>
            </li>
          ))}
        </ol>

        <div className="m1-guide-footer">
          <label className="m1-checkbox-row">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
            <span>ไม่ต้องแสดงอีกในครั้งถัดไป</span>
          </label>

          <button
            type="button"
            className="m1-btn-primary m1-btn-md m1-guide-confirm-btn"
            onClick={() => closeGuideModal(dontShowAgain)}
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>
  );
}
