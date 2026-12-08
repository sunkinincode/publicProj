import React, { useEffect, useMemo } from 'react';
import { parseExamWindow } from '../part3-timetable/scheduleUtils';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

function getSectionClashPreview(section, otherCourses) {
  const classClashRefs = [];
  const examClashRefs = [];
  const seenClass = new Set();
  const seenExam = new Set();

  const slotsA = section?.slots || [];
  const midA = parseExamWindow(section?.midterm);
  const finA = parseExamWindow(section?.final);

  for (const other of otherCourses) {
    const slotsB = other?.section?.slots || [];
    for (const sA of slotsA) {
      for (const sB of slotsB) {
        if (sA.day === sB.day && sA.start < sB.end && sB.start < sA.end) {
          const ref = `${other.code} (Sec ${other.sec})`;
          if (!seenClass.has(ref)) {
            seenClass.add(ref);
            classClashRefs.push(ref);
          }
        }
      }
    }

    if (midA) {
      const midB = parseExamWindow(other?.section?.midterm);
      if (midB && midA.dateKey === midB.dateKey && midA.start < midB.end && midB.start < midA.end) {
        const ref = `กลางภาคชน ${other.code}`;
        if (!seenExam.has(ref)) {
          seenExam.add(ref);
          examClashRefs.push(ref);
        }
      }
    }

    if (finA) {
      const finB = parseExamWindow(other?.section?.final);
      if (finB && finA.dateKey === finB.dateKey && finA.start < finB.end && finB.start < finA.end) {
        const ref = `ปลายภาคชน ${other.code}`;
        if (!seenExam.has(ref)) {
          seenExam.add(ref);
          examClashRefs.push(ref);
        }
      }
    }
  }

  return { classClashRefs, examClashRefs };
}

/**
 * หน้าต่าง Modal แสดงรายละเอียดครบของรายวิชาและทุก Section ก่อนกดเลือกลงตาราง
 */
export function CourseDetailModal({ enrolledCourses = [], onToggleCourseSec }) {
  const { theme, detailSubject, closeCourseDetail } = usePart1Theme();
  const isDark = theme === 'dark';

  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];

  useEffect(() => {
    if (!detailSubject) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        closeCourseDetail();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailSubject, closeCourseDetail]);

  const enrolledEntry = useMemo(() => {
    if (!detailSubject) return null;
    return courses.find((item) => item.subjectId === detailSubject.id) || null;
  }, [courses, detailSubject]);

  const otherCourses = useMemo(() => {
    if (!detailSubject) return courses;
    return courses.filter((item) => item.subjectId !== detailSubject.id);
  }, [courses, detailSubject]);

  if (!detailSubject) return null;

  const selectedSec = enrolledEntry?.sec || null;
  const facultyText =
    detailSubject.faculty && detailSubject.faculty !== '-'
      ? detailSubject.faculty
      : 'ไม่ระบุคณะ';
  const deptText =
    detailSubject.dept &&
    detailSubject.dept !== '-' &&
    detailSubject.dept !== detailSubject.faculty
      ? detailSubject.dept
      : '';

  const showEnName =
    detailSubject.nameEn &&
    detailSubject.nameEn.trim() &&
    detailSubject.nameEn.trim().toLowerCase() !==
      (detailSubject.nameTh || '').trim().toLowerCase();

  const prereqLabel =
    Array.isArray(detailSubject.prerequisites) && detailSubject.prerequisites.length > 0
      ? detailSubject.prerequisites.join(', ')
      : detailSubject.prerequisiteText && detailSubject.prerequisiteText !== '-'
        ? detailSubject.prerequisiteText
        : '';

  const sections = Array.isArray(detailSubject.sections) ? detailSubject.sections : [];
  const sisUrl =
    typeof detailSubject.url === 'string' && detailSubject.url.startsWith('https://sis.psu.ac.th/')
      ? detailSubject.url
      : '';

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCourseDetail();
      }}
    >
      <div
        className="m1-modal-card m1-course-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-detail-modal-title"
      >
        {/* Header ข้อมูลหลักของวิชา */}
        <div className="m1-detail-header">
          <div className="m1-detail-header-copy">
            <div className="m1-detail-badges">
              <span className="m1-code-badge">{detailSubject.code}</span>
              <span className="m1-detail-credit-pill">
                {detailSubject.credits || `${detailSubject.creditNum ?? 0} หน่วยกิต`}
              </span>
              {detailSubject.campus && (
                <span className="m1-detail-campus-pill">{detailSubject.campus}</span>
              )}
            </div>

            <h2 id="m1-detail-modal-title" className="m1-detail-title">
              {detailSubject.nameTh}
            </h2>

            {showEnName && <div className="m1-detail-name-en">{detailSubject.nameEn}</div>}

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

            {prereqLabel && (
              <div className="m1-detail-prereq-banner">
                <strong>วิชาบังคับก่อน:</strong> {prereqLabel}
              </div>
            )}
          </div>

          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeCourseDetail}
            aria-label="ปิดหน้าต่างรายละเอียดวิชา"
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

        {/* รายการ Section ทั้งหมดของวิชานี้ */}
        <div className="m1-detail-sec-head-row">
          <span className="m1-section-label">
            รายการ Section ที่เปิดสอน ({sections.length} Sec)
          </span>
          <span className="m1-detail-sec-hint">
            เลือกหรือสลับ Sec ได้ทันทีโดยไม่ต้องปิดหน้าต่าง
          </span>
        </div>

        <div className="m1-detail-sec-list">
          {sections.length === 0 ? (
            <div className="m1-dropdown-state">ไม่พบข้อมูล Section ของรายวิชานี้</div>
          ) : (
            sections.map((section) => {
              const isSelected = selectedSec === section.sec;
              const { classClashRefs, examClashRefs } = getSectionClashPreview(
                section,
                otherCourses
              );
              const hasClash = classClashRefs.length > 0 || examClashRefs.length > 0;
              const hasInstructors =
                Array.isArray(section.instructors) && section.instructors.length > 0;
              const midtermText =
                section.midterm && section.midterm !== '-'
                  ? section.midterm
                  : 'ไม่มีสอบ / รอประกาศ';
              const finalText =
                section.final && section.final !== '-'
                  ? section.final
                  : 'ไม่มีสอบ / รอประกาศ';
              const roomText =
                section.room || (section.isOnline ? 'ONLINE' : 'ไม่ระบุห้องเรียน');
              const seatGroupText = `${section.seats || '-'}${
                section.group ? ` · ${section.group}` : ''
              }`;

              return (
                <div
                  key={section.sec}
                  className={`m1-detail-sec-card${isSelected ? ' is-selected' : ''}${
                    hasClash ? ' has-clash' : ''
                  }`}
                >
                  <div className="m1-detail-sec-top">
                    <div className="m1-detail-sec-labels">
                      <span className="m1-detail-sec-num">Sec {section.sec}</span>
                      {section.isOnline && (
                        <span className="m1-course-tag is-violet">ONLINE</span>
                      )}
                      {section.isRestrictedGroup && (
                        <span className="m1-course-tag is-amber">เฉพาะกลุ่มผู้เรียน</span>
                      )}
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

                    <button
                      type="button"
                      className={
                        isSelected
                          ? 'm1-detail-select-btn is-selected'
                          : 'm1-detail-select-btn'
                      }
                      aria-pressed={isSelected}
                      onClick={() => onToggleCourseSec?.(detailSubject, section)}
                      title={
                        isSelected
                          ? 'คลิกเพื่อนำวิชานี้ออกจากตาราง'
                          : `เลือก Sec ${section.sec} ลงตารางเรียน`
                      }
                    >
                      {isSelected
                        ? '✓ เลือกอยู่'
                        : selectedSec
                          ? `สลับเป็น Sec ${section.sec}`
                          : `เลือก Sec ${section.sec}`}
                    </button>
                  </div>

                  <div className="m1-detail-sec-grid">
                    <div className="m1-detail-field">
                      <span className="m1-detail-field-label">วัน–เวลาเรียน</span>
                      <span className="m1-detail-field-value">
                        {section.dayTime || 'ไม่ระบุวัน-เวลา'}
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
                          section.instructors.join(', ')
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
                          section.isRestrictedGroup ? ' is-restricted' : ''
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
              );
            })
          )}
        </div>

        <div className="m1-modal-divider" />

        <div className="m1-modal-footer">
          <span className={`m1-detail-footer-status${selectedSec ? ' is-enrolled' : ''}`}>
            {selectedSec
              ? `✓ อยู่ในตารางแล้ว (Sec ${selectedSec}) · กดซ้ำเพื่อถอน หรือกด Sec อื่นเพื่อสลับ`
              : 'กดเลือก Sec ที่ต้องการเพื่อเพิ่มลงตารางเรียน'}
          </span>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm"
            onClick={closeCourseDetail}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}
