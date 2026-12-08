import React, { useEffect, useRef } from 'react';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const PRIVACY_ITEMS = [
  {
    title: 'เครื่องมือช่วยวางแผนโดยนักศึกษา (ไม่ใช่เว็บทางการของ ม.อ.)',
    desc: 'เว็บไซต์นี้พัฒนาขึ้นเพื่อช่วยนักศึกษา ม.อ. วางแผนจัดตารางเรียนล่วงหน้า ไม่ใช่ระบบลงทะเบียนอย่างเป็นทางการของมหาวิทยาลัยสงขลานครินทร์',
  },
  {
    title: 'แหล่งที่มาของข้อมูลและคำแนะนำก่อนลงทะเบียน',
    desc: 'ข้อมูลรหัสวิชา ชื่อวิชา หน่วยกิต เวลาเรียน ห้องเรียน และรหัสวิชาบังคับก่อน อ้างอิงจากหน้าค้นหารายวิชาสาธารณะของ sis.psu.ac.th กรุณากดลิงก์บนการ์ดวิชาเพื่อตรวจสอบชื่อผู้สอน คำอธิบายรายวิชา และที่นั่งล่าสุดก่อนลงทะเบียนจริง',
  },
  {
    title: 'คุ้มครองข้อมูลส่วนบุคคลตาม PDPA (Zero-PII)',
    desc: 'ชุดข้อมูลสาธารณะของเว็บนี้ไม่จัดเก็บและไม่เผยแพร่ชื่ออาจารย์ผู้สอนหรือข้อความคำอธิบายรายวิชาเต็ม รวมถึงไม่เชื่อมต่อไปยัง Google Fonts หรือตัวติดตามภายนอก เพื่อไม่ส่งต่อ IP และข้อมูลผู้ใช้งานออกนอกเครื่อง',
  },
  {
    title: 'ข้อมูลที่จัดเก็บเฉพาะในอุปกรณ์ของคุณ',
    desc: 'แผนสำรอง A/B/C วิชาที่ยืนยันผ่านเงื่อนไข ธีมสี (localStorage) และรูปพื้นหลัง (IndexedDB) ถูกเก็บไว้เฉพาะในเบราว์เซอร์ของคุณเท่านั้น ไม่มีการบันทึกข้อมูลผู้ใช้ไว้บนเซิร์ฟเวอร์กลาง',
  },
  {
    title: 'ข้อควรระวังเมื่อแชร์ลิงก์ QR หรือส่งออกไฟล์',
    desc: 'การสร้างลิงก์แชร์ QR Code และไฟล์ .json/.ics จะบรรจุรายวิชาและชื่อแผนที่คุณตั้งไว้ กรุณาหลีกเลี่ยงการใส่ชื่อ-นามสกุล หรือรหัสนักศึกษาลงในชื่อแผน',
  },
];

/**
 * หน้าต่างชี้แจงนโยบาย PDPA (Zero-PII) และแหล่งที่มาของข้อมูลรายวิชา
 */
export function PrivacyNoticeModal() {
  const { theme, isPrivacyModalOpen, closePrivacyModal } = usePart1Theme();
  const isDark = theme === 'dark';

  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const prevFocusedRef = useRef(null);

  useEffect(() => {
    if (!isPrivacyModalOpen) return undefined;

    prevFocusedRef.current = document.activeElement;
    closeBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePrivacyModal();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (prevFocusedRef.current && typeof prevFocusedRef.current.focus === 'function') {
        prevFocusedRef.current.focus();
      }
    };
  }, [isPrivacyModalOpen, closePrivacyModal]);

  if (!isPrivacyModalOpen) return null;

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePrivacyModal();
      }}
    >
      <div
        ref={dialogRef}
        className="m1-modal-card m1-privacy-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-privacy-modal-title"
      >
        <div className="m1-modal-header">
          <div>
            <h2 id="m1-privacy-modal-title" className="m1-modal-title">
              นโยบาย PDPA และแหล่งที่มาของข้อมูล
            </h2>
            <p className="m1-modal-subtitle">
              Zero-PII · ไม่ส่งข้อมูลออกนอกเครื่อง · อ้างอิงจากหน้าสาธารณะ sis.psu.ac.th
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="m1-icon-close-btn"
            onClick={closePrivacyModal}
            aria-label="ปิดหน้าต่างนโยบาย PDPA"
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

        <ul className="m1-privacy-list">
          {PRIVACY_ITEMS.map((item) => (
            <li key={item.title} className="m1-privacy-item">
              <div className="m1-privacy-item-title">{item.title}</div>
              <p className="m1-privacy-item-desc">{item.desc}</p>
            </li>
          ))}
        </ul>

        <div className="m1-modal-divider" />

        <div className="m1-modal-footer m1-privacy-footer">
          <a
            className="m1-btn-secondary"
            href="https://sis.psu.ac.th/explore/subject"
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดหน้าค้นหารายวิชา PSU SIS ↗
          </a>
          <button type="button" className="m1-btn-primary" onClick={closePrivacyModal}>
            รับทราบ
          </button>
        </div>
      </div>
    </div>
  );
}
