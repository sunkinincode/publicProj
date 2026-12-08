import React, { useEffect, useState } from 'react';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const DAY_OPTIONS = [
  { day: 0, dayName: 'จันทร์' },
  { day: 1, dayName: 'อังคาร' },
  { day: 2, dayName: 'พุธ' },
  { day: 3, dayName: 'พฤหัสบดี' },
  { day: 4, dayName: 'ศุกร์' },
];

function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const parts = timeStr.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return h * 60 + m;
}

/**
 * หน้าต่างเพิ่มรายวิชาด้วยตัวเอง (เปิดจาก "+ เพิ่มวิชาด้วยตัวเอง" ใต้ช่องค้นหา)
 */
export function ManualCourseModal({ onAddManualCourse }) {
  const { theme, isManualAddModalOpen, closeManualAddModal } = usePart1Theme();
  const isDark = theme === 'dark';

  const [code, setCode] = useState('');
  const [nameTh, setNameTh] = useState('');
  const [creditNum, setCreditNum] = useState(3);
  const [sec, setSec] = useState('01');
  const [day, setDay] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [room, setRoom] = useState('');
  const [isOnline, setIsOnline] = useState(false);
  const [midterm, setMidterm] = useState('');
  const [finalExam, setFinalExam] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isManualAddModalOpen) {
      setError('');
      return undefined;
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') closeManualAddModal();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isManualAddModalOpen, closeManualAddModal]);

  if (!isManualAddModalOpen) return null;

  function handleSubmit(event) {
    event.preventDefault();
    const cleanCode = code.trim() || '000-000';
    const cleanName = nameTh.trim();
    if (!cleanName) {
      setError('กรุณากรอกชื่อรายวิชา');
      return;
    }

    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (startMin === null || endMin === null || endMin <= startMin) {
      setError('เวลาเลิกเรียนต้องมากกว่าเวลาเริ่มเรียน');
      return;
    }

    const dayInfo = DAY_OPTIONS.find((d) => d.day === Number(day)) || DAY_OPTIONS[0];
    const cleanSec = (sec.trim() || '01').padStart(2, '0');
    const cleanRoom = isOnline ? 'ONLINE' : room.trim() || 'อาคารเรียน';
    const timeText = `${startTime}–${endTime}`;

    const section = {
      sec: cleanSec,
      seats: '-',
      group: 'ทั่วไป',
      isRestrictedGroup: false,
      dayTime: `${dayInfo.dayName} ${timeText}`,
      room: cleanRoom,
      isOnline,
      instructors: ['เพิ่มด้วยตัวเอง'],
      midterm: midterm.trim() || '-',
      final: finalExam.trim() || '-',
      slots: [
        {
          day: dayInfo.day,
          dayName: dayInfo.dayName,
          start: startMin,
          end: endMin,
          timeText,
        },
      ],
    };

    const subjectId = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const course = {
      subjectId,
      code: cleanCode,
      nameTh: cleanName,
      nameEn: '',
      creditNum: Math.max(0, Math.min(12, Number(creditNum) || 0)),
      campus: 'วิทยาเขตหาดใหญ่',
      prerequisites: [],
      sec: cleanSec,
      section,
      isManual: true,
    };

    onAddManualCourse?.(course);
    setCode('');
    setNameTh('');
    setRoom('');
    setMidterm('');
    setFinalExam('');
    setError('');
    closeManualAddModal();
  }

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeManualAddModal();
      }}
    >
      <div
        className="m1-modal-card m1-manual-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-manual-modal-title"
      >
        <div className="m1-modal-header">
          <div>
            <h2 id="m1-manual-modal-title" className="m1-modal-title">
              เพิ่มรายวิชาด้วยตัวเอง
            </h2>
            <p className="m1-modal-subtitle">
              กรอกรายละเอียดวิชาที่ไม่พบในระบบเพื่อเพิ่มลงตารางเรียน
            </p>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeManualAddModal}
            aria-label="ปิดหน้าต่างเพิ่มวิชา"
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

        <form className="m1-manual-form" onSubmit={handleSubmit}>
          <div className="m1-manual-grid-2">
            <label className="m1-field">
              <span className="m1-field-label">รหัสวิชา</span>
              <input
                type="text"
                className="m1-input-sm"
                placeholder="เช่น 240-204"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>

            <label className="m1-field">
              <span className="m1-field-label">หน่วยกิต / Sec</span>
              <div className="m1-manual-inline-2">
                <input
                  type="number"
                  min={0}
                  max={12}
                  className="m1-input-sm"
                  value={creditNum}
                  onChange={(e) => setCreditNum(e.target.value)}
                  aria-label="หน่วยกิต"
                />
                <input
                  type="text"
                  maxLength={4}
                  className="m1-input-sm"
                  placeholder="01"
                  value={sec}
                  onChange={(e) => setSec(e.target.value)}
                  aria-label="Section"
                />
              </div>
            </label>
          </div>

          <label className="m1-field">
            <span className="m1-field-label">ชื่อรายวิชา *</span>
            <input
              type="text"
              className="m1-input-sm"
              placeholder="เช่น วิศวกรรมเว็บ"
              value={nameTh}
              onChange={(e) => setNameTh(e.target.value)}
              required
            />
          </label>

          <div className="m1-manual-grid-3">
            <label className="m1-field">
              <span className="m1-field-label">วันเรียน</span>
              <select
                className="m1-select-sm"
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
              >
                {DAY_OPTIONS.map((opt) => (
                  <option key={opt.day} value={opt.day}>
                    {opt.dayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="m1-field">
              <span className="m1-field-label">เริ่ม</span>
              <input
                type="time"
                className="m1-input-sm"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </label>

            <label className="m1-field">
              <span className="m1-field-label">สิ้นสุด</span>
              <input
                type="time"
                className="m1-input-sm"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </label>
          </div>

          <div className="m1-manual-room-row">
            <label className="m1-field m1-btn-grow">
              <span className="m1-field-label">ห้องเรียน / อาคาร</span>
              <input
                type="text"
                className="m1-input-sm"
                placeholder="เช่น ห้อง R201"
                value={isOnline ? 'ONLINE' : room}
                disabled={isOnline}
                onChange={(e) => setRoom(e.target.value)}
              />
            </label>
            <label className="m1-checkbox-row m1-manual-online-check">
              <input
                type="checkbox"
                checked={isOnline}
                onChange={(e) => setIsOnline(e.target.checked)}
              />
              <span>เรียนออนไลน์</span>
            </label>
          </div>

          <div className="m1-manual-grid-2">
            <label className="m1-field">
              <span className="m1-field-label">สอบกลางภาค (ถ้ามี)</span>
              <input
                type="text"
                className="m1-input-sm"
                placeholder="เช่น 16 ม.ค. 2570 09:00–12:00"
                value={midterm}
                onChange={(e) => setMidterm(e.target.value)}
              />
            </label>
            <label className="m1-field">
              <span className="m1-field-label">สอบปลายภาค (ถ้ามี)</span>
              <input
                type="text"
                className="m1-input-sm"
                placeholder="เช่น 12 มี.ค. 2570 09:00–12:00"
                value={finalExam}
                onChange={(e) => setFinalExam(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <div className="m1-inline-error" role="alert">
              {error}
            </div>
          )}

          <div className="m1-modal-divider" />

          <div className="m1-modal-footer">
            <button
              type="button"
              className="m1-btn-ghost"
              onClick={closeManualAddModal}
            >
              ยกเลิก
            </button>
            <button type="submit" className="m1-btn-primary m1-btn-sm">
              เพิ่มลงตาราง
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
