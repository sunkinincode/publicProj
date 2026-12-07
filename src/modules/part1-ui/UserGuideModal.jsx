import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  closeGuide,
  setHideGuideOnVisit,
  usePart1Appearance,
} from './themeStore';

const GUIDE_STEPS = [
  {
    step: '1',
    title: 'เลือกวิทยาเขตและเทอม',
    desc: 'เลือกได้ครบ 5 วิทยาเขต (รวมภูเก็ต) และสลับภาคเรียนที่ต้องการได้ทันที',
  },
  {
    step: '2',
    title: 'ค้นหาวิชา หรือกดจัดอัตโนมัติ',
    desc: 'พิมพ์ค้นหาแล้วกดเลือก Sec ระบบช่วยนับหน่วยกิตและเตือนเวลาชน/Sec สาขา',
  },
  {
    step: '3',
    title: 'ทำแผนสำรอง A/B/C และแชร์',
    desc: 'สลับแผนสำรองได้ทันที แชร์ลิงก์/QR',
  },
  {
    step: '4',
    title: 'ใส่รูปพื้นหลังและเซฟใช้งาน',
    desc: 'อัปโหลดรูปพื้นหลัง แล้วเซฟเป็น PNG หรือปฏิทิน .ics',
  },
];

export function UserGuideModal() {
  const { guideOpen, hideGuideOnVisit } = usePart1Appearance();

  useEffect(() => {
    if (!guideOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        closeGuide();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guideOpen]);

  if (!guideOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="p1-backdrop"
      role="presentation"
      onClick={closeGuide}
    >
      <div
        className="p1-modal p1-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="p1GuideTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="p1-modal-header">
          <div>
            <h2 id="p1GuideTitle" className="p1-modal-title">
              คู่มือใช้งาน (4 ขั้นตอน)
            </h2>
            <p className="p1-modal-subtitle">
              แสดงอัตโนมัติครั้งแรกที่เข้าเว็บ · เปิดดูซ้ำได้ที่ปุ่ม วิธีใช้งาน
            </p>
          </div>
          <button
            type="button"
            className="p1-close-btn"
            onClick={closeGuide}
            aria-label="ปิดคู่มือใช้งาน"
          >
            ×
          </button>
        </div>

        <ol className="p1-guide-list">
          {GUIDE_STEPS.map((item) => (
            <li key={item.step} className="p1-guide-step">
              <span className="p1-guide-badge" aria-hidden="true">
                {item.step}
              </span>
              <div className="p1-guide-content">
                <div className="p1-guide-step-title">{item.title}</div>
                <p className="p1-guide-step-desc">{item.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="p1-modal-footer p1-guide-footer">
          <label className="p1-checkbox-label">
            <input
              type="checkbox"
              checked={hideGuideOnVisit}
              onChange={(event) => setHideGuideOnVisit(event.target.checked)}
            />
            <span>ไม่ต้องแสดงอีกในครั้งถัดไป</span>
          </label>

          <button
            type="button"
            className="p1-btn-primary"
            onClick={closeGuide}
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
