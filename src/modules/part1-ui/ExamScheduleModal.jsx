import React, { useEffect, useMemo } from 'react';
import { detectExamClashes } from '../part3-timetable/scheduleUtils';
import { usePart1Theme } from './usePart1Theme';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

/**
 * หน้าต่างสรุปตารางสอบกลางภาคและปลายภาค (เปิดจากปุ่ม "ตารางสอบ (N)")
 */
export function ExamScheduleModal({ enrolledCourses = [], activePlan = 'A' }) {
  const { theme, isExamModalOpen, closeExamModal } = usePart1Theme();
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const isDark = theme === 'dark';

  const examClashes = useMemo(() => detectExamClashes(courses), [courses]);

  const clashingSubjectIds = useMemo(() => {
    const ids = new Set();
    examClashes.forEach((clash) => {
      if (clash.courseA?.subjectId) ids.add(clash.courseA.subjectId);
      if (clash.courseB?.subjectId) ids.add(clash.courseB.subjectId);
    });
    return ids;
  }, [examClashes]);

  useEffect(() => {
    if (!isExamModalOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') closeExamModal();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExamModalOpen, closeExamModal]);

  if (!isExamModalOpen) return null;

  return (
    <div
      className="m1-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeExamModal();
      }}
    >
      <div
        className="m1-modal-card m1-exam-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m1-exam-modal-title"
      >
        <div className="m1-modal-header">
          <div>
            <h2 id="m1-exam-modal-title" className="m1-modal-title">
              ตารางสอบ · แผน {activePlan} ({courses.length} วิชา)
            </h2>
            <p className="m1-modal-subtitle">
              สรุปวันสอบกลางภาค (Midterm) และปลายภาค (Final) พร้อมตรวจวันสอบชน
            </p>
          </div>
          <button
            type="button"
            className="m1-icon-close-btn"
            onClick={closeExamModal}
            aria-label="ปิดหน้าต่างตารางสอบ"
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

        {examClashes.length > 0 && (
          <div className="m1-exam-clash-banner" role="alert">
            {examClashes.map((clash) => (
              <div key={clash.id}>
                <strong>{clash.typeLabel}:</strong> {clash.courseA.code} ชนกับ {clash.courseB.code} ({clash.dateKey} {clash.timeA})
              </div>
            ))}
          </div>
        )}

        {courses.length === 0 ? (
          <div className="m1-dropdown-state">
            ยังไม่มีรายวิชาในแผน {activePlan} เพิ่มรายวิชาเพื่อดูตารางสอบ
          </div>
        ) : (
          <div className="m1-exam-list">
            {courses.map((course) => {
              const hasClash = clashingSubjectIds.has(course.subjectId);
              const midterm = course.section?.midterm && course.section.midterm !== '-'
                ? course.section.midterm
                : 'ไม่มีสอบ / รอประกาศ';
              const finalExam = course.section?.final && course.section.final !== '-'
                ? course.section.final
                : 'ไม่มีสอบ / รอประกาศ';

              return (
                <div
                  key={course.subjectId}
                  className={`m1-exam-card${hasClash ? ' is-clash' : ''}`}
                >
                  <div className="m1-exam-card-head">
                    <span className="m1-code-badge">{course.code}</span>
                    <span className="m1-exam-card-title">{course.nameTh}</span>
                    <span className="m1-exam-sec">Sec {course.sec}</span>
                  </div>
                  <div className="m1-exam-dates">
                    <div className="m1-exam-date-row">
                      <span className="m1-exam-type">กลางภาค</span>
                      <span className="m1-exam-time">{midterm}</span>
                    </div>
                    <div className="m1-exam-date-row">
                      <span className="m1-exam-type">ปลายภาค</span>
                      <span className="m1-exam-time">{finalExam}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="m1-modal-divider" />

        <div className="m1-modal-footer">
          <span className="m1-modal-subtitle">
            {examClashes.length > 0
              ? `พบวันสอบชน ${examClashes.length} คู่`
              : courses.length > 0
                ? 'ไม่พบวันสอบชนกัน'
                : ''}
          </span>
          <button
            type="button"
            className="m1-btn-primary m1-btn-sm"
            onClick={closeExamModal}
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
