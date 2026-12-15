import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  assignDayLanes,
  computeVisibleGridConfig,
  detectClassClashes,
  detectExamClashes,
  detectPrerequisiteWarnings,
  getAlternativeSections,
  getCreditSummary,
  getRestrictedCourses,
} from '../part3-timetable/scheduleUtils';
import { usePointerSectionDrag } from '../part3-timetable/usePointerSectionDrag';
import { deriveCourseCardPalette, getDefaultCourseColor } from './colorUtils';
import { formatThaiShortDate } from './sampleCourses';
import { usePart1Theme } from './usePart1Theme';
import iconTrashLight from './assets/icon-trash-light.svg';
import iconTrashDark from './assets/icon-trash-dark.svg';
import iconCloseLight from './assets/icon-close-light.svg';
import iconCloseDark from './assets/icon-close-dark.svg';

const ALL_DAYS_META = [
  { day: 0, label: 'จันทร์', fullName: 'วันจันทร์', tab: 'จ', short: 'จ.', lightStripe: '#c99318', darkStripe: '#c79c3e' },
  { day: 1, label: 'อังคาร', fullName: 'วันอังคาร', tab: 'อ', short: 'อ.', lightStripe: '#c75882', darkStripe: '#c2708f' },
  { day: 2, label: 'พุธ', fullName: 'วันพุธ', tab: 'พ', short: 'พ.', lightStripe: '#2f8f60', darkStripe: '#529b74' },
  { day: 3, label: 'พฤหัส', fullName: 'วันพฤหัสบดี', tab: 'พฤ', short: 'พฤ.', lightStripe: '#ce6a32', darkStripe: '#c87e52' },
  { day: 4, label: 'ศุกร์', fullName: 'วันศุกร์', tab: 'ศ', short: 'ศ.', lightStripe: '#2d74b8', darkStripe: '#5b92c4' },
  { day: 5, label: 'เสาร์', fullName: 'วันเสาร์', tab: 'ส', short: 'ส.', lightStripe: '#7c4dff', darkStripe: '#9b7bff' },
  { day: 6, label: 'อาทิตย์', fullName: 'วันอาทิตย์', tab: 'อา', short: 'อา.', lightStripe: '#c93b4b', darkStripe: '#d96b77' },
];

const DAY_META_BY_ID = Object.fromEntries(ALL_DAYS_META.map((d) => [d.day, d]));

const MOBILE_HOUR_PX = 48;
const PASSED_PREREQS_KEY = 'psu-timetable-passed-prereqs';

function loadPassedPrereqs() {
  try {
    const raw = window.localStorage.getItem(PASSED_PREREQS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function savePassedPrereqs(codes) {
  try {
    window.localStorage.setItem(PASSED_PREREQS_KEY, JSON.stringify(codes));
  } catch {
    // ignore storage errors
  }
}

let cachedPassedCodes = loadPassedPrereqs();
const passedCodeListeners = new Set();

function confirmPassedPrereqCode(reqCode) {
  if (!reqCode || cachedPassedCodes.includes(reqCode)) return;
  cachedPassedCodes = [...cachedPassedCodes, reqCode];
  savePassedPrereqs(cachedPassedCodes);
  passedCodeListeners.forEach((listener) => listener(cachedPassedCodes));
}

function usePassedPrereqs() {
  const [passedCodes, setPassedCodes] = useState(cachedPassedCodes);

  useEffect(() => {
    setPassedCodes(cachedPassedCodes);
    passedCodeListeners.add(setPassedCodes);
    return () => {
      passedCodeListeners.delete(setPassedCodes);
    };
  }, []);

  return [passedCodes, confirmPassedPrereqCode];
}

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function formatMinTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatGapDuration(mins) {
  const hrs = mins / 60;
  if (Number.isInteger(hrs)) return `${hrs} ชม.`;
  return `${hrs.toFixed(1)} ชม.`;
}

function TimetableAlertsList({
  classClashes,
  examClashes,
  restrictedCourses,
  prereqWarnings,
  onConfirmPassedPrereq,
}) {
  return (
    <div className="m1-alerts-stack" role="list" aria-label="รายการแจ้งเตือน">
      {classClashes.map((clash) => (
        <div key={clash.id} className="m1-alert-row is-danger" role="listitem">
          <span className="m1-alert-tag">เวลาเรียนชน</span>
          <span className="m1-alert-copy">
            วัน{clash.dayName}: {clash.courseA.code} (Sec {clash.courseA.sec} · {clash.timeA}) ชนกับ{' '}
            {clash.courseB.code} (Sec {clash.courseB.sec} · {clash.timeB})
          </span>
        </div>
      ))}
      {examClashes.map((clash) => (
        <div key={clash.id} className="m1-alert-row is-danger" role="listitem">
          <span className="m1-alert-tag">วันสอบชน</span>
          <span className="m1-alert-copy">
            {clash.typeLabel}: {clash.courseA.code} ชนกับ {clash.courseB.code} ({clash.dateKey})
          </span>
        </div>
      ))}
      {prereqWarnings.map((pw) => (
        <div key={pw.id} className="m1-alert-row is-warning" role="listitem">
          <span className="m1-alert-tag">บังคับก่อน</span>
          <span className="m1-alert-copy">{pw.message}</span>
          {pw.type === 'unverified' && (
            <button
              type="button"
              className="m1-alert-action-btn"
              onClick={() => onConfirmPassedPrereq?.(pw.reqCode)}
            >
              ยืนยันผ่านแล้ว
            </button>
          )}
        </div>
      ))}
      {restrictedCourses.map((rc) => (
        <div key={rc.subjectId} className="m1-alert-row is-warning" role="listitem">
          <span className="m1-alert-tag">เฉพาะกลุ่ม</span>
          <span className="m1-alert-copy">
            {rc.code} {rc.nameTh} (Sec {rc.sec}): {rc.group}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * ตารางเรียนหลักสำหรับ Desktop ตรงตาม 01 Desktop ใน Figma:
 * - แยก Swimlane ทีละวัน (จันทร์–ศุกร์) พร้อม Day Pill มีแถบสีด้านซ้าย
 * - การ์ดวิชาสีพาสเทล + แถบสีซ้าย 4px (คลิกเพื่อเปิด Popover เปลี่ยนสี, ลากเพื่อสลับ Sec)
 */
export function FigmaTimetable({
  subjects = [],
  enrolledCourses = [],
  activePlan = 'A',
  semesterLabel = '2/2569',
  campusShortName = 'หาดใหญ่',
  updatedAt = '',
  onToggleCourseSec,
  onRemoveCourse,
  onClearSchedule,
}) {
  const {
    theme,
    courseColors,
    isColorPopoverOpen,
    activeColorCourseCode,
    openColorPopover,
    openExamModal,
    openPrivacyModal,
  } = usePart1Theme();

  const isDark = theme === 'dark';
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];

  const [passedCodes, confirmPassedCode] = usePassedPrereqs();
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const alertsHeaderRef = useRef(null);
  const [justLanded, setJustLanded] = useState(null);
  const landedTimerRef = useRef(null);
  const wasDraggingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (landedTimerRef.current !== null) {
        window.clearTimeout(landedTimerRef.current);
      }
    };
  }, []);

  const creditSummary = useMemo(() => getCreditSummary(courses), [courses]);
  const { clashingSlotKeys, classClashes } = useMemo(
    () => detectClassClashes(courses),
    [courses]
  );
  const examClashes = useMemo(() => detectExamClashes(courses), [courses]);
  const restrictedCourses = useMemo(() => getRestrictedCourses(courses), [courses]);
  const { warnings: prereqWarnings, warningSubjectIds: prereqWarningSubjectIds } = useMemo(
    () => detectPrerequisiteWarnings(courses, subjects, passedCodes),
    [courses, subjects, passedCodes]
  );

  const subjectById = useMemo(() => {
    const map = new Map();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  function handleCommitSwitch(subjectId, targetSec) {
    if (!subjectId || !targetSec || !onToggleCourseSec) return;
    const subject = subjectById.get(subjectId);
    const targetSection = subject?.sections?.find((s) => s.sec === targetSec);
    if (!subject || !targetSection) return;

    const currentCourse = courses.find((c) => c.subjectId === subjectId);
    const alts = getAlternativeSections(subject, currentCourse?.sec, courses);
    const matchedAlt = alts.find((alt) => alt.section.sec === targetSec);
    const isClash = Boolean(matchedAlt && (matchedAlt.hasClassClash || matchedAlt.hasExamClash));

    onToggleCourseSec(subject, targetSection);
    if (landedTimerRef.current !== null) {
      window.clearTimeout(landedTimerRef.current);
    }
    setJustLanded({ subjectId, sec: targetSec, isClash });
    landedTimerRef.current = window.setTimeout(() => {
      landedTimerRef.current = null;
      setJustLanded(null);
    }, 600);
  }

  const { dragState, startPointerTracking } = usePointerSectionDrag({
    onCommitSwitch: handleCommitSwitch,
  });

  useEffect(() => {
    if (dragState?.phase === 'dragging') {
      wasDraggingRef.current = true;
    }
  }, [dragState?.phase]);

  const activeSubjectId = dragState?.subjectId || null;
  const switchedCourse = activeSubjectId
    ? courses.find((c) => c.subjectId === activeSubjectId) || null
    : null;
  const switchedSubject = switchedCourse ? subjectById.get(switchedCourse.subjectId) : null;
  const alternativeSections = useMemo(
    () =>
      switchedSubject && switchedCourse
        ? getAlternativeSections(switchedSubject, switchedCourse.sec, courses)
        : [],
    [switchedSubject, switchedCourse, courses]
  );

  // คำนวณวัน (จ.–ศ. และขยาย ส./อา. อัตโนมัติ) และช่วงเวลา (ค่าเริ่มต้น 08:00–20:00 ขยายอัตโนมัติ)
  const { visibleDays, hoursList, startMin, totalMin } = useMemo(() => {
    const config = computeVisibleGridConfig(courses, alternativeSections);
    const startHour = config.visibleHours[0];
    const lastHour = config.visibleHours[config.visibleHours.length - 1];
    const computedEndHour = Math.max(20, lastHour + 1);
    const count = computedEndHour - startHour;
    const hours = Array.from({ length: count }, (_, idx) => startHour + idx);
    return {
      visibleDays: config.visibleDays.map((d) => DAY_META_BY_ID[d.id]).filter(Boolean),
      hoursList: hours,
      startMin: startHour * 60,
      totalMin: count * 60,
    };
  }, [courses, alternativeSections]);

  const unscheduledCourses = useMemo(
    () => courses.filter((c) => !c.section?.slots || c.section.slots.length === 0),
    [courses]
  );

  const clashCount = classClashes.length + examClashes.length;
  const warningCount = restrictedCourses.length + prereqWarnings.length;
  const totalAlertCount = clashCount + warningCount;
  const hasClashes = clashCount > 0;
  const hasWarnings = warningCount > 0;

  useEffect(() => {
    if (totalAlertCount === 0 && isAlertsOpen) {
      setIsAlertsOpen(false);
    }
  }, [totalAlertCount, isAlertsOpen]);

  useEffect(() => {
    if (!isAlertsOpen) return undefined;
    function onPointerDown(e) {
      if (alertsHeaderRef.current && !alertsHeaderRef.current.contains(e.target)) {
        setIsAlertsOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setIsAlertsOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isAlertsOpen]);

  let statusPillClass = 'is-neutral';
  let statusPillText = 'ยังไม่มีรายวิชา';
  if (courses.length > 0) {
    if (hasClashes && hasWarnings) {
      statusPillClass = 'is-danger';
      statusPillText = `พบเวลา/สอบชน (${clashCount}) · เตือน (${warningCount})`;
    } else if (hasClashes) {
      statusPillClass = 'is-danger';
      statusPillText = `พบเวลา/สอบชน (${clashCount})`;
    } else if (hasWarnings) {
      statusPillClass = 'is-warn';
      statusPillText = `ตรวจสิทธิ์ Sec / บังคับก่อน (${warningCount})`;
    } else {
      statusPillClass = 'is-success';
      statusPillText = 'ไม่พบเวลาชน · สิทธิ์ Sec ครบ';
    }
  }

  const updatedLabel = formatThaiShortDate(updatedAt);
  const isDragActive = dragState?.phase === 'dragging';
  const hoveredDragAlt = dragState?.hoverSec
    ? alternativeSections.find((a) => a.section.sec === dragState.hoverSec) || null
    : null;

  return (
    <section className="m1-hero-card" aria-label="ตารางเรียน">
      {/* Summary Header + Floating Alerts Popover */}
      <div className="m1-hero-header" ref={alertsHeaderRef}>
        <div className="m1-hero-title-group">
          <h2 className="m1-hero-title">
            แผน {activePlan} · ตารางเรียน {semesterLabel}
          </h2>
          <span className="m1-hero-divider" aria-hidden="true" />
          <span className="m1-hero-credits">
            รวม {creditSummary.totalCredits} หน่วยกิต · {courses.length} วิชา
          </span>
          {totalAlertCount > 0 ? (
            <button
              type="button"
              className={`m1-hero-status-pill ${statusPillClass} is-clickable${isAlertsOpen ? ' is-open' : ''}`}
              aria-expanded={isAlertsOpen}
              aria-haspopup="dialog"
              onClick={() => setIsAlertsOpen((prev) => !prev)}
              title="คลิกเพื่อดูรายการแจ้งเตือนทั้งหมด"
            >
              <span>{statusPillText}</span>
              <span className="m1-status-caret" aria-hidden="true">
                {isAlertsOpen ? '▴' : '▾'}
              </span>
            </button>
          ) : (
            <span className={`m1-hero-status-pill ${statusPillClass}`}>
              {statusPillText}
            </span>
          )}
        </div>

        <div className="m1-hero-actions">
          <button
            type="button"
            className="m1-btn-secondary"
            onClick={openExamModal}
            title="ดูตารางสอบกลางภาคและปลายภาค"
          >
            ตารางสอบ ({courses.length})
          </button>

          <button
            type="button"
            className="m1-btn-clear"
            onClick={onClearSchedule}
            disabled={courses.length === 0}
            title="ล้างรายวิชาทั้งหมดในแผนปัจจุบัน"
          >
            <img
              src={isDark ? iconTrashDark : iconTrashLight}
              alt=""
              width={14}
              height={14}
              aria-hidden="true"
            />
            <span>ล้างตาราง</span>
          </button>
        </div>

        {isAlertsOpen && totalAlertCount > 0 && (
          <div
            className="m1-alerts-popover"
            role="dialog"
            aria-label="รายการแจ้งเตือนตารางเรียน"
          >
            <div className="m1-alerts-popover-head">
              <div className="m1-alerts-popover-title-wrap">
                <span className="m1-alerts-popover-title">
                  รายการแจ้งเตือน ({totalAlertCount})
                </span>
                <span className="m1-alerts-popover-summary">
                  {clashCount > 0 ? `ชน ${clashCount}` : ''}
                  {clashCount > 0 && warningCount > 0 ? ' · ' : ''}
                  {warningCount > 0 ? `ตรวจสิทธิ์/บังคับก่อน ${warningCount}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="m1-icon-close-btn m1-alerts-close-btn"
                onClick={() => setIsAlertsOpen(false)}
                aria-label="ปิดรายการแจ้งเตือน"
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
            <div className="m1-alerts-popover-body">
              <TimetableAlertsList
                classClashes={classClashes}
                examClashes={examClashes}
                restrictedCourses={restrictedCourses}
                prereqWarnings={prereqWarnings}
                onConfirmPassedPrereq={confirmPassedCode}
              />
            </div>
          </div>
        )}
      </div>

      {/* Time Ruler Header */}
      <div className="m1-time-ruler">
        <div className="m1-ruler-corner">วัน / เวลา</div>
        <div className="m1-ruler-track">
          {hoursList.map((hour, idx) => (
            <div
              key={hour}
              className="m1-ruler-tick-group"
              style={{ left: `${(idx / hoursList.length) * 100}%` }}
            >
              <span className="m1-ruler-time">{formatHourLabel(hour)}</span>
              <span className="m1-ruler-tick" aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>

      {/* Day Swimlanes (จันทร์–ศุกร์ และขยาย ส.–อา. อัตโนมัติเมื่อมีวิชา) */}
      <div className="m1-swimlanes-wrap">
        <div className="m1-swimlanes">
          {visibleDays.map((dayObj) => {
            const rawBlocks = [];
            const dayCourseIds = new Set();

            courses.forEach((course) => {
              const slots = course.section?.slots || [];
              slots.forEach((slot, slotIdx) => {
                if (slot.day !== dayObj.day) return;
                dayCourseIds.add(course.subjectId);
                rawBlocks.push({
                  key: `${course.subjectId}-${slotIdx}`,
                  course,
                  slot,
                  slotIdx,
                });
              });
            });

            const { laidOutBlocks, maxLanes } = assignDayLanes(rawBlocks);
            const laneMinHeight = maxLanes > 1 ? maxLanes * 86 + 12 : 0;
            const stripeColor = isDark ? dayObj.darkStripe : dayObj.lightStripe;

            return (
              <div
                key={dayObj.day}
                className="m1-swimlane"
                style={laneMinHeight ? { minHeight: `${laneMinHeight}px` } : undefined}
              >
                <div className="m1-swimlane-day-col">
                  <div className="m1-day-pill">
                    <span
                      className="m1-day-pill-stripe"
                      style={{ backgroundColor: stripeColor }}
                      aria-hidden="true"
                    />
                    <div className="m1-day-pill-body">
                      <span className="m1-day-pill-name">{dayObj.label}</span>
                      <span className="m1-day-pill-count">{dayCourseIds.size} วิชา</span>
                    </div>
                  </div>
                </div>

                <div className="m1-swimlane-track">
                  {/* เส้นชั่วโมงประ */}
                  {hoursList.map((hour, idx) => (
                    <span
                      key={hour}
                      className="m1-hour-guide"
                      style={{ left: `${(idx / hoursList.length) * 100}%` }}
                      aria-hidden="true"
                    />
                  ))}

                  {/* Drop Zones สำหรับลากการ์ดเพื่อสลับ Sec */}
                  {isDragActive &&
                    alternativeSections.map((alt) =>
                      (alt.section.slots || [])
                        .filter((slot) => slot.day === dayObj.day)
                        .map((slot, idx) => {
                          const leftPct = ((slot.start - startMin) / totalMin) * 100;
                          const widthPct = ((slot.end - slot.start) / totalMin) * 100;
                          const isHovered = dragState.hoverSec === alt.section.sec;
                          const isClashTarget = alt.hasClassClash || alt.hasExamClash;
                          return (
                            <div
                              key={`drop-${alt.section.sec}-${idx}`}
                              data-drop-sec={alt.section.sec}
                              className={`drop-zone-slot m1-drop-zone${isHovered ? ' is-drag-over' : ''}${isClashTarget ? ' is-clash-target' : ''}`}
                              style={{
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                              }}
                            >
                              <span className="m1-drop-sec-label">Sec {alt.section.sec}</span>
                              <span className="m1-drop-sec-room">
                                {slot.timeText || formatMinTime(slot.start)}
                              </span>
                            </div>
                          );
                        })
                    )}

                  {/* การ์ดรายวิชา */}
                  {laidOutBlocks.map(({ key, course, slot, laneIndex, laneCount }) => {
                    const leftPct = Math.max(0, ((slot.start - startMin) / totalMin) * 100);
                    const rawWidthPct = ((slot.end - slot.start) / totalMin) * 100;
                    const widthPct = Math.min(100 - leftPct, Math.max(6, rawWidthPct));

                    const isRestricted = course.section?.isRestrictedGroup === true;
                    const hasPrereqWarn = prereqWarningSubjectIds.has(course.subjectId);
                    const isDraggingThis =
                      isDragActive && dragState.subjectId === course.subjectId;
                    const isSelectedForColor =
                      isColorPopoverOpen && activeColorCourseCode === course.code;
                    const isJustLanded =
                      justLanded?.subjectId === course.subjectId && justLanded?.sec === course.sec;

                    const storedHex = courseColors[course.code] || getDefaultCourseColor(course.code, theme);
                    const palette = deriveCourseCardPalette(storedHex, theme);

                    const laneStyle =
                      laneCount > 1
                        ? {
                            top: `calc(${(laneIndex / laneCount) * 100}% + 5px)`,
                            height: `calc(${(1 / laneCount) * 100}% - 10px)`,
                          }
                        : undefined;

                    const cardStyle = {
                      left: `calc(${leftPct}% + 2px)`,
                      width: `calc(${widthPct}% - 4px)`,
                      ...laneStyle,
                      '--m1-card-accent': palette.accent,
                      '--m1-card-bg': palette.bg,
                      '--m1-card-border': palette.border,
                      '--m1-card-code': palette.code,
                    };

                    return (
                      <div
                        key={key}
                        data-subject-code={course.code}
                        style={cardStyle}
                        className={[
                          'm1-course-card',
                          isRestricted || hasPrereqWarn ? 'is-warning' : '',
                          isSelectedForColor ? 'is-color-selected' : '',
                          isDraggingThis ? 'is-dragging-source' : '',
                          isJustLanded ? 'is-just-landed' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onPointerDown={(e) => {
                          wasDraggingRef.current = false;
                          startPointerTracking(e, { course });
                        }}
                        onClick={(e) => {
                          if (wasDraggingRef.current) {
                            wasDraggingRef.current = false;
                            return;
                          }
                          openColorPopover(course.code);
                        }}
                        title={`${course.code} ${course.nameTh} · Sec ${course.sec} · ${slot.timeText || ''} (คลิกเพื่อดูรายละเอียดและเปลี่ยนสี · ลากเพื่อสลับ Sec)`}
                      >
                        <span className="m1-card-accent-bar" aria-hidden="true" />
                        <div className="m1-card-body">
                          <div className="m1-card-top">
                            <span className="m1-card-code">{course.code}</span>
                            <div className="m1-card-title">{course.nameTh}</div>
                          </div>
                          <div className="m1-card-meta">
                            Sec {course.sec} · {course.section?.room || '-'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="m1-card-remove-btn"
                          aria-label={`ลบวิชา ${course.code}`}
                          title="นำวิชานี้ออกจากตาราง"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveCourse?.(course.subjectId);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty State Prompt (ไม่บังเส้นกรอบตาราง และแนะนำการค้นหารายวิชา) */}
        {courses.length === 0 && (
          <div className="m1-empty-overlay">
            <div className="m1-empty-banner">
              <div className="m1-empty-copy">
                <strong>ยังไม่ได้เพิ่มรายวิชาลงในแผน {activePlan}</strong>
                <span>ค้นหารายวิชาเพื่อเพิ่มวิชา</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* รายวิชาออนไลน์ที่ไม่ระบุวัน-เวลา (ถ้ามี) */}
      {unscheduledCourses.length > 0 && (
        <div className="m1-unscheduled-row">
          <span className="m1-unscheduled-label">ออนไลน์ไม่ระบุเวลา:</span>
          {unscheduledCourses.map((c) => {
            const hex = courseColors[c.code] || getDefaultCourseColor(c.code, theme);
            const palette = deriveCourseCardPalette(hex, theme);
            return (
              <div
                key={c.subjectId}
                className="m1-unscheduled-pill"
                style={{
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  borderLeftColor: palette.accent,
                }}
              >
                <span className="m1-code-badge-inline" style={{ color: palette.code }}>
                  {c.code}
                </span>
                <span>{c.nameTh}</span>
                <span className="m1-unscheduled-sec">Sec {c.sec}</span>
                <button
                  type="button"
                  className="m1-unscheduled-remove"
                  aria-label={`ลบ ${c.code}`}
                  onClick={() => onRemoveCourse?.(c.subjectId)}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="m1-hero-footer">
        <span>
          ดึงข้อมูลล่าสุด: {updatedLabel} · โหลดเฉพาะวิทยาเขต{campusShortName} ·{' '}
          <button type="button" className="m1-footer-pdpa-link" onClick={openPrivacyModal}>
            นโยบาย PDPA
          </button>
        </span>
        <span>ลากการ์ดวิชาเพื่อสลับ Sec บนตารางได้</span>
      </div>

      {/* Floating Drag Ghost */}
      {dragState && (
        <div
          className={`m1-floating-drag${
            hoveredDragAlt
              ? hoveredDragAlt.hasClassClash || hoveredDragAlt.hasExamClash
                ? ' is-clash'
                : ' is-valid'
              : ''
          }`}
          style={{
            left: `${dragState.x}px`,
            top: `${dragState.y}px`,
            width: `${dragState.width}px`,
            height: `${dragState.height}px`,
            transform: `rotate(${dragState.tilt || 0}deg)`,
          }}
        >
          <div className="m1-floating-drag-code">{dragState.course.code}</div>
          <div className="m1-floating-drag-name">{dragState.course.nameTh}</div>
          <div className="m1-floating-drag-hint">
            {hoveredDragAlt
              ? `วางเพื่อสลับเป็น Sec ${hoveredDragAlt.section.sec}`
              : 'ลากไปวางบน Sec อื่น'}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * หน้าตารางเรียนสำหรับมือถือ (ตรงตาม 01 Mobile รายวัน และ 01b Mobile สัปดาห์ ใน Figma)
 */
export function MobileTimetableView({
  subjects = [],
  enrolledCourses = [],
  activePlan = 'A',
  onSelectPlan,
  onClearSchedule,
}) {
  const {
    theme,
    bgImage,
    courseColors,
    mobileTimetableView,
    setMobileTimetableView,
    mobileDay,
    setMobileDay,
    openColorPopover,
    openExamModal,
  } = usePart1Theme();

  const isDark = theme === 'dark';
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];

  const [passedCodes, confirmPassedCode] = usePassedPrereqs();
  const [isMobileAlertsOpen, setIsMobileAlertsOpen] = useState(false);

  const creditSummary = useMemo(() => getCreditSummary(courses), [courses]);
  const { clashingSlotKeys, classClashes } = useMemo(
    () => detectClassClashes(courses),
    [courses]
  );
  const examClashes = useMemo(() => detectExamClashes(courses), [courses]);
  const restrictedCourses = useMemo(() => getRestrictedCourses(courses), [courses]);
  const { warnings: prereqWarnings } = useMemo(
    () => detectPrerequisiteWarnings(courses, subjects, passedCodes),
    [courses, subjects, passedCodes]
  );

  // รายการคาบเรียน + ช่วงว่างในวันทีเลือก (โหมดรายวัน)
  const dailyTimeline = useMemo(() => {
    const blocks = [];
    courses.forEach((course) => {
      (course.section?.slots || []).forEach((slot, slotIdx) => {
        if (slot.day !== mobileDay) return;
        blocks.push({
          key: `${course.subjectId}-${slotIdx}`,
          course,
          slot,
          isClash: clashingSlotKeys.has(`${course.subjectId}-${slotIdx}`),
        });
      });
    });

    blocks.sort((a, b) => a.slot.start - b.slot.start);
    if (blocks.length === 0) return [];

    const items = [];
    let cursor = 9 * 60; // 09:00
    for (const blk of blocks) {
      if (blk.slot.start - cursor >= 60) {
        items.push({
          type: 'gap',
          key: `gap-${cursor}-${blk.slot.start}`,
          start: cursor,
          end: blk.slot.start,
        });
      }
      items.push({ type: 'course', ...blk });
      cursor = Math.max(cursor, blk.slot.end);
    }
    return items;
  }, [courses, mobileDay, clashingSlotKeys]);

  // วันและชั่วโมงสำหรับมือถือ (ขยาย ส.–อา. และคาบเช้ากว่า 08:00 อัตโนมัติ)
  const { mobileDayObjs, weeklyHours, mobileStartMin } = useMemo(() => {
    const config = computeVisibleGridConfig(courses);
    const startHour = config.visibleHours[0];
    let maxHour = 18;
    courses.forEach((c) => {
      (c.section?.slots || []).forEach((s) => {
        if (typeof s.end === 'number') {
          maxHour = Math.max(maxHour, Math.ceil(s.end / 60));
        }
      });
    });
    const endHour = Math.min(22, Math.max(18, maxHour));
    return {
      mobileDayObjs: config.visibleDays.map((d) => DAY_META_BY_ID[d.id]).filter(Boolean),
      weeklyHours: Array.from(
        { length: endHour - startHour + 1 },
        (_, idx) => startHour + idx
      ),
      mobileStartMin: startHour * 60,
    };
  }, [courses]);

  const activeDayObj = mobileDayObjs.find((d) => d.day === mobileDay) || mobileDayObjs[0];
  const activeDayStripe = isDark ? activeDayObj.darkStripe : activeDayObj.lightStripe;
  const clashCount = classClashes.length + examClashes.length;
  const warningCount = restrictedCourses.length + prereqWarnings.length;
  const totalAlertCount = clashCount + warningCount;
  const hasClash = clashCount > 0;
  const mobileGridColStyle =
    mobileDayObjs.length > 5
      ? { gridTemplateColumns: `repeat(${mobileDayObjs.length}, minmax(0, 1fr))` }
      : undefined;

  useEffect(() => {
    if (totalAlertCount === 0 && isMobileAlertsOpen) {
      setIsMobileAlertsOpen(false);
    }
  }, [totalAlertCount, isMobileAlertsOpen]);

  useEffect(() => {
    if (!isMobileAlertsOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setIsMobileAlertsOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileAlertsOpen]);

  return (
    <section className="m1-mobile-timetable" aria-label="ตารางเรียนมือถือ">
      {/* Row 1: Toggle รายวัน/สัปดาห์ + แผน A + Status Pill */}
      <div className="m1-mobile-status-row">
        <div className="m1-view-toggle" role="group" aria-label="มุมมองตารางเรียน">
          <button
            type="button"
            className={`m1-view-toggle-btn${mobileTimetableView === 'daily' ? ' is-active' : ''}`}
            onClick={() => setMobileTimetableView('daily')}
          >
            รายวัน
          </button>
          <button
            type="button"
            className={`m1-view-toggle-btn${mobileTimetableView === 'weekly' ? ' is-active' : ''}`}
            onClick={() => setMobileTimetableView('weekly')}
          >
            สัปดาห์
          </button>
        </div>

        <div className="m1-mobile-status-right">
          <label className="m1-mobile-plan-pill" title="สลับแผนตารางเรียน">
            <span>แผน {activePlan} ▾</span>
            <select
              aria-label="เลือกแผนตารางเรียน"
              value={activePlan}
              onChange={(e) => onSelectPlan?.(e.target.value)}
              className="m1-native-select-overlay"
            >
              <option value="A">แผน A</option>
              <option value="B">แผน B</option>
              <option value="C">แผน C</option>
            </select>
          </label>

          {totalAlertCount > 0 ? (
            <button
              type="button"
              className={`m1-mobile-credit-badge is-clickable ${hasClash ? 'is-danger' : 'is-warn'}`}
              aria-expanded={isMobileAlertsOpen}
              aria-haspopup="dialog"
              onClick={() => setIsMobileAlertsOpen(true)}
            >
              <span>
                {creditSummary.totalCredits} นก. · {hasClash ? `ชน (${clashCount})` : `เตือน (${warningCount})`}
              </span>
              <span className="m1-status-caret" aria-hidden="true">▾</span>
            </button>
          ) : (
            <span className="m1-mobile-credit-badge">
              {creditSummary.totalCredits} นก. · ไม่ชน
            </span>
          )}
        </div>
      </div>

      {/* โหมดรายวัน (01 Mobile) */}
      {mobileTimetableView === 'daily' ? (
        <>
          <div
            className="m1-mobile-day-tabs"
            role="tablist"
            aria-label="เลือกวัน"
            style={mobileGridColStyle}
          >
            {mobileDayObjs.map((d) => {
              const isSelected = d.day === mobileDay;
              return (
                <button
                  key={d.day}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`m1-mobile-day-tab${isSelected ? ' is-active' : ''}`}
                  onClick={() => setMobileDay(d.day)}
                >
                  {d.tab}
                </button>
              );
            })}
          </div>

          <div className="m1-mobile-sheet m1-sheet-surface">
            <div className="m1-mobile-sheet-head">
              <div className="m1-mobile-day-title-group">
                <span
                  className="m1-mobile-day-stripe"
                  style={{ backgroundColor: activeDayStripe }}
                  aria-hidden="true"
                />
                <h2 className="m1-mobile-day-title">{activeDayObj.fullName}</h2>
              </div>

              {bgImage && (
                <span className="m1-mobile-bg-badge">มีรูปพื้นหลัง (จำถาวร)</span>
              )}

              <button
                type="button"
                className="m1-btn-clear is-mobile-sm"
                onClick={onClearSchedule}
                disabled={courses.length === 0}
              >
                <img
                  src={isDark ? iconTrashDark : iconTrashLight}
                  alt=""
                  width={13}
                  height={13}
                  aria-hidden="true"
                />
                <span>ล้างตาราง</span>
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="m1-mobile-empty-box">
                <p className="m1-mobile-empty-title">ยังไม่มีรายวิชาในแผน {activePlan}</p>
                <p className="m1-mobile-empty-hint">ค้นหารายวิชาเพื่อเพิ่มวิชา</p>
              </div>
            ) : dailyTimeline.length === 0 ? (
              <div className="m1-mobile-gap-card">
                <div className="m1-mobile-gap-time">ทั้งวัน</div>
                <div className="m1-mobile-gap-text">ไม่มีคาบเรียนใน{activeDayObj.fullName}</div>
              </div>
            ) : (
              <div className="m1-mobile-daily-list">
                {dailyTimeline.map((item) => {
                  if (item.type === 'gap') {
                    return (
                      <div key={item.key} className="m1-mobile-gap-card">
                        <div className="m1-mobile-gap-time">
                          {formatMinTime(item.start)} – {formatMinTime(item.end)}
                        </div>
                        <div className="m1-mobile-gap-text">
                          ว่าง ({formatGapDuration(item.end - item.start)} · ไม่มีคาบเรียน)
                        </div>
                      </div>
                    );
                  }

                  const { course, slot } = item;
                  const hex = courseColors[course.code] || getDefaultCourseColor(course.code, theme);
                  const palette = deriveCourseCardPalette(hex, theme);

                  return (
                    <button
                      key={item.key}
                      type="button"
                      className="m1-mobile-course-item"
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                        '--m1-card-accent': palette.accent,
                        '--m1-card-code': palette.code,
                      }}
                      onClick={() => openColorPopover(course.code)}
                    >
                      <span className="m1-mobile-item-bar" aria-hidden="true" />
                      <span className="m1-mobile-item-body">
                        <span className="m1-mobile-item-time">
                          {formatMinTime(slot.start)} – {formatMinTime(slot.end)}
                        </span>
                        <span className="m1-mobile-item-title">
                          {course.code} · {course.nameTh}
                        </span>
                        <span className="m1-mobile-item-meta">
                          Sec {course.sec} · {course.section?.room || '-'} · {course.creditNum} นก.
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="m1-mobile-sheet-footer-right">
              <button
                type="button"
                className="m1-link-btn"
                onClick={openExamModal}
              >
                ตารางสอบ ({courses.length}) ›
              </button>
            </div>
          </div>
        </>
      ) : (
        /* โหมดสัปดาห์ (01b Mobile) */
        <div className="m1-mobile-weekly-card m1-sheet-surface">
          <div className="m1-mobile-weekly-head">
            <h2 className="m1-mobile-weekly-title">ภาพรวมสัปดาห์ (จ.–ศ.)</h2>
            <button
              type="button"
              className="m1-btn-clear is-mobile-xs"
              onClick={onClearSchedule}
              disabled={courses.length === 0}
            >
              <img
                src={isDark ? iconTrashDark : iconTrashLight}
                alt=""
                width={12}
                height={12}
                aria-hidden="true"
              />
              <span>ล้างตาราง</span>
            </button>
          </div>

          <div className="m1-weekly-scroll-viewport">
            <div className="m1-weekly-scroll-inner">
              <div className="m1-weekly-col-headers">
                <span className="m1-weekly-corner">เวลา</span>
                <div className="m1-weekly-day-pills" style={mobileGridColStyle}>
                  {mobileDayObjs.map((d) => (
                    <div key={d.day} className="m1-weekly-day-pill">
                      <span
                        className="m1-weekly-day-top"
                        style={{ backgroundColor: isDark ? d.darkStripe : d.lightStripe }}
                        aria-hidden="true"
                      />
                      <span className="m1-weekly-day-label">{d.short}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="m1-weekly-grid-body"
                style={{ height: `${weeklyHours.length * MOBILE_HOUR_PX}px` }}
              >
                {/* เส้นชั่วโมงแนวนอน + ตัวเลขเวลาด้านซ้าย */}
                {weeklyHours.map((hour, idx) => (
                  <div
                    key={hour}
                    className="m1-weekly-hour-row"
                    style={{ top: `${idx * MOBILE_HOUR_PX}px` }}
                  >
                    <span className="m1-weekly-hour-label">{formatHourLabel(hour)}</span>
                    {idx > 0 && <span className="m1-weekly-hour-line" aria-hidden="true" />}
                  </div>
                ))}

                {/* คอลัมน์รายวัน (จ.–ศ. หรือขยาย ส.–อา. อัตโนมัติ) */}
                <div className="m1-weekly-columns" style={mobileGridColStyle}>
                  {mobileDayObjs.map((d) => {
                    const dayBlocks = [];
                    courses.forEach((course) => {
                      (course.section?.slots || []).forEach((slot, slotIdx) => {
                        if (slot.day !== d.day) return;
                        dayBlocks.push({
                          key: `${course.subjectId}-${slotIdx}`,
                          course,
                          slot,
                          isClash: clashingSlotKeys.has(`${course.subjectId}-${slotIdx}`),
                        });
                      });
                    });

                    const { laidOutBlocks } = assignDayLanes(dayBlocks);

                    return (
                      <div key={d.day} className="m1-weekly-lane">
                        {laidOutBlocks.map(({ key, course, slot, laneIndex, laneCount }) => {
                          const topPx = ((slot.start - mobileStartMin) / 60) * MOBILE_HOUR_PX + 2;
                          const heightPx = Math.max(
                            34,
                            ((slot.end - slot.start) / 60) * MOBILE_HOUR_PX - 4
                          );
                          const hex =
                            courseColors[course.code] || getDefaultCourseColor(course.code, theme);
                          const palette = deriveCourseCardPalette(hex, theme);

                          const widthPct = laneCount > 1 ? 100 / laneCount : 100;
                          const leftPct = laneCount > 1 ? laneIndex * widthPct : 0;

                          return (
                            <button
                              key={key}
                              type="button"
                              className="m1-weekly-card"
                              style={{
                                top: `${topPx}px`,
                                height: `${heightPx}px`,
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                                backgroundColor: palette.bg,
                                borderColor: palette.border,
                                '--m1-card-accent': palette.accent,
                                '--m1-card-code': palette.code,
                              }}
                              onClick={() => openColorPopover(course.code)}
                            >
                              <span className="m1-weekly-card-bar" aria-hidden="true" />
                              <span className="m1-weekly-card-body">
                                <span className="m1-weekly-card-top">
                                  <span className="m1-weekly-card-code">{course.code}</span>
                                  <span className="m1-weekly-card-name">{course.nameTh}</span>
                                </span>
                                <span className="m1-weekly-card-room">
                                  {course.section?.room || '-'}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="m1-mobile-weekly-footer">
            <span className="m1-mobile-weekly-hint">
              {courses.length === 0
                ? 'ค้นหารายวิชาเพื่อเพิ่มวิชา'
                : 'แตะวิชาเพื่อดูรายละเอียด / เปลี่ยนสี'}
            </span>
            <button
              type="button"
              className="m1-link-btn is-sm"
              onClick={openExamModal}
            >
              ตารางสอบ ({courses.length}) ›
            </button>
          </div>
        </div>
      )}

      {isMobileAlertsOpen && totalAlertCount > 0 && (
        <div
          className="m1-alerts-sheet-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsMobileAlertsOpen(false);
            }
          }}
        >
          <div
            className="m1-alerts-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="รายการแจ้งเตือนตารางเรียน"
          >
            <div className="m1-sheet-drag-handle" aria-hidden="true" />
            <div className="m1-alerts-popover-head">
              <div className="m1-alerts-popover-title-wrap">
                <span className="m1-alerts-popover-title">
                  รายการแจ้งเตือน ({totalAlertCount})
                </span>
                <span className="m1-alerts-popover-summary">
                  {clashCount > 0 ? `ชน ${clashCount}` : ''}
                  {clashCount > 0 && warningCount > 0 ? ' · ' : ''}
                  {warningCount > 0 ? `ตรวจสิทธิ์/บังคับก่อน ${warningCount}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="m1-icon-close-btn m1-alerts-close-btn"
                onClick={() => setIsMobileAlertsOpen(false)}
                aria-label="ปิดรายการแจ้งเตือน"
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
            <div className="m1-alerts-popover-body">
              <TimetableAlertsList
                classClashes={classClashes}
                examClashes={examClashes}
                restrictedCourses={restrictedCourses}
                prereqWarnings={prereqWarnings}
                onConfirmPassedPrereq={confirmPassedCode}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
