import {
  MAX_PLAN_NAME_LENGTH,
  cloneCourse,
  cloneCourses,
  getPlanStats,
  isValidPlanId,
  normalizeCourse,
} from './planStore.js';

export const PLAN_EXPORT_FORMAT = 'psu-timetable-plan-json';
export const PLAN_EXPORT_VERSION = 1;
export const MAX_IMPORT_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMPORT_COURSES = 60;
export const MAX_SLOTS_PER_COURSE = 30;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getUtf8ByteLength(text) {
  if (typeof TextEncoder === 'function') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 2;
}

function sortCoursesDeterministically(list) {
  return [...list].sort((a, b) => {
    const codeA = String(a?.code ?? '');
    const codeB = String(b?.code ?? '');
    if (codeA !== codeB) {
      return codeA.localeCompare(codeB);
    }
    return String(a?.subjectId ?? '').localeCompare(String(b?.subjectId ?? ''));
  });
}

function toSafePlanMeta(plan, fallbackId = null) {
  const courses = Array.isArray(plan?.courses)
    ? plan.courses.map((item) => normalizeCourse(item)).filter(Boolean)
    : [];
  const id = isValidPlanId(plan?.id) ? plan.id : fallbackId;
  const name =
    typeof plan?.name === 'string' && plan.name.trim()
      ? plan.name.trim()
      : id
        ? `แผน ${id}`
        : 'แผนตารางเรียน';

  return {
    id,
    name,
    courses: cloneCourses(courses),
  };
}

/**
 * Compares two plans (basePlan vs targetPlan) and groups differences into:
 * - added: courses in targetPlan only
 * - removed: courses in basePlan only
 * - changedSection: courses in both plans with a different section (`sec`)
 * - unchanged: courses in both plans with the same section (`sec`)
 *
 * Safely handles unscheduled courses (`slots: []`, e.g., 961-101 Sec 01).
 *
 * @param {object} basePlan
 * @param {object} targetPlan
 * @returns {object}
 */
export function comparePlans(basePlan, targetPlan) {
  const safeBase = toSafePlanMeta(basePlan);
  const safeTarget = toSafePlanMeta(targetPlan);

  const baseMap = new Map(safeBase.courses.map((c) => [c.subjectId, c]));
  const targetMap = new Map(safeTarget.courses.map((c) => [c.subjectId, c]));

  const added = [];
  const removed = [];
  const changedSection = [];
  const unchanged = [];

  for (const [subjectId, baseCourse] of baseMap.entries()) {
    const targetCourse = targetMap.get(subjectId);
    if (!targetCourse) {
      removed.push(cloneCourse(baseCourse));
      continue;
    }

    if (baseCourse.sec !== targetCourse.sec) {
      changedSection.push({
        subjectId,
        code: targetCourse.code,
        nameTh: targetCourse.nameTh,
        nameEn: targetCourse.nameEn,
        creditNum: targetCourse.creditNum,
        fromSec: baseCourse.sec,
        toSec: targetCourse.sec,
        fromSection: cloneCourse(baseCourse).section,
        toSection: cloneCourse(targetCourse).section,
        fromCourse: cloneCourse(baseCourse),
        toCourse: cloneCourse(targetCourse),
      });
    } else {
      unchanged.push(cloneCourse(targetCourse));
    }
  }

  for (const [subjectId, targetCourse] of targetMap.entries()) {
    if (!baseMap.has(subjectId)) {
      added.push(cloneCourse(targetCourse));
    }
  }

  const sortedAdded = sortCoursesDeterministically(added);
  const sortedRemoved = sortCoursesDeterministically(removed);
  const sortedChanged = sortCoursesDeterministically(changedSection);
  const sortedUnchanged = sortCoursesDeterministically(unchanged);

  const baseStats = getPlanStats(safeBase);
  const targetStats = getPlanStats(safeTarget);

  const isSamePlan = Boolean(safeBase.id && safeTarget.id && safeBase.id === safeTarget.id);
  const hasDifferences =
    sortedAdded.length > 0 || sortedRemoved.length > 0 || sortedChanged.length > 0;

  return {
    basePlan: { id: safeBase.id, name: safeBase.name, stats: baseStats },
    targetPlan: { id: safeTarget.id, name: safeTarget.name, stats: targetStats },
    isSamePlan,
    hasDifferences,
    added: sortedAdded,
    removed: sortedRemoved,
    changedSection: sortedChanged,
    unchanged: sortedUnchanged,
    courseCountDelta: targetStats.courseCount - baseStats.courseCount,
    creditDelta: targetStats.totalCredits - baseStats.totalCredits,
    scheduledCountDelta: targetStats.scheduledCount - baseStats.scheduledCount,
    unscheduledCountDelta: targetStats.unscheduledCount - baseStats.unscheduledCount,
  };
}

/**
 * Convenience helper to compare two plans inside `plans` map by ID.
 *
 * @param {Record<string, object>} plans
 * @param {'A'|'B'|'C'} basePlanId
 * @param {'A'|'B'|'C'} targetPlanId
 * @returns {object}
 */
export function comparePlansById(plans, basePlanId, targetPlanId) {
  const basePlan = plans?.[basePlanId] || { id: basePlanId, courses: [] };
  const targetPlan = plans?.[targetPlanId] || { id: targetPlanId, courses: [] };
  return comparePlans(basePlan, targetPlan);
}

/**
 * Builds a structured JSON export payload with metadata for a single plan.
 *
 * @param {object} plan
 * @returns {object}
 */
export function buildPlanExportPayload(plan) {
  const safePlan = toSafePlanMeta(plan);
  return {
    format: PLAN_EXPORT_FORMAT,
    version: PLAN_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    planId: safePlan.id,
    planName: safePlan.name,
    stats: getPlanStats(safePlan),
    courses: cloneCourses(safePlan.courses),
  };
}

/**
 * Serializes a plan into formatted JSON text ready for `.json` download.
 *
 * @param {object} plan
 * @returns {string}
 */
export function serializePlanToJson(plan) {
  return JSON.stringify(buildPlanExportPayload(plan), null, 2);
}

/**
 * Builds a safe `.json` filename for an exported plan.
 *
 * @param {object} plan
 * @param {Date} [now]
 * @returns {string}
 */
export function buildExportFilename(plan, now = new Date()) {
  const safeId = isValidPlanId(plan?.id) ? plan.id : 'plan';
  const datePart = Number.isNaN(now.getTime())
    ? 'export'
    : now.toISOString().slice(0, 10);
  return `psu-plan-${safeId}-${datePart}.json`;
}

/**
 * Strictly validates an individual course object from an imported JSON payload.
 * Returns `{ ok: true, course }` or `{ ok: false, error }`.
 */
function validateImportedCourse(rawCourse, index) {
  const rowLabel = `รายวิชาลำดับที่ ${index + 1}`;
  if (!isPlainObject(rawCourse)) {
    return { ok: false, error: `${rowLabel} ไม่ใช่อ็อบเจกต์ที่ถูกต้อง` };
  }

  if (typeof rawCourse.subjectId !== 'string' || !rawCourse.subjectId.trim()) {
    return { ok: false, error: `${rowLabel} ไม่มี subjectId ที่ถูกต้อง` };
  }

  if (typeof rawCourse.code !== 'string' || !rawCourse.code.trim()) {
    return { ok: false, error: `${rowLabel} ไม่มีรหัสวิชา (code) ที่ถูกต้อง` };
  }

  if (typeof rawCourse.sec !== 'string' || !rawCourse.sec.trim()) {
    return { ok: false, error: `${rowLabel} ไม่มีหมายเลข Section (sec) ที่ถูกต้อง` };
  }

  if (!isPlainObject(rawCourse.section)) {
    return { ok: false, error: `${rowLabel} ขาดข้อมูล section` };
  }

  if (rawCourse.creditNum !== undefined) {
    const num = Number(rawCourse.creditNum);
    if (!Number.isFinite(num) || num < 0) {
      return { ok: false, error: `${rowLabel} มีค่าหน่วยกิต (creditNum) ไม่ถูกต้อง` };
    }
  }

  if (
    rawCourse.prerequisites !== undefined &&
    (!Array.isArray(rawCourse.prerequisites) ||
      rawCourse.prerequisites.some((p) => typeof p !== 'string'))
  ) {
    return { ok: false, error: `${rowLabel} มีรูปแบบ prerequisites ไม่ถูกต้อง` };
  }

  if (
    rawCourse.section.instructors !== undefined &&
    (!Array.isArray(rawCourse.section.instructors) ||
      rawCourse.section.instructors.some((inst) => typeof inst !== 'string'))
  ) {
    return { ok: false, error: `${rowLabel} มีรูปแบบรายชื่อผู้สอน (instructors) ไม่ถูกต้อง` };
  }

  if (rawCourse.section.slots !== undefined) {
    if (!Array.isArray(rawCourse.section.slots)) {
      return { ok: false, error: `${rowLabel} มีรูปแบบ slots ไม่ใช่อาร์เรย์` };
    }
    if (rawCourse.section.slots.length > MAX_SLOTS_PER_COURSE) {
      return {
        ok: false,
        error: `${rowLabel} มีจำนวนคาบเรียนเกินขีดจำกัด (สูงสุด ${MAX_SLOTS_PER_COURSE} คาบ)`,
      };
    }
    for (let sIdx = 0; sIdx < rawCourse.section.slots.length; sIdx += 1) {
      const slot = rawCourse.section.slots[sIdx];
      if (!isPlainObject(slot)) {
        return { ok: false, error: `${rowLabel} มีข้อมูลคาบเรียน (slot ${sIdx + 1}) ไม่ถูกต้อง` };
      }
      const day = Number(slot.day);
      const start = Number(slot.start);
      const end = Number(slot.end);
      if (
        !Number.isInteger(day) ||
        day < 0 ||
        day > 6 ||
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        end > 1440 ||
        start > end
      ) {
        return {
          ok: false,
          error: `${rowLabel} มีเวลาเรียนใน slot ${sIdx + 1} ไม่ถูกต้อง`,
        };
      }
    }
  }

  const normalized = normalizeCourse(rawCourse);
  if (!normalized) {
    return { ok: false, error: `${rowLabel} ไม่ผ่านการตรวจสอบโครงสร้างรายวิชา` };
  }

  return { ok: true, course: cloneCourse(normalized) };
}

/**
 * Parses and strictly validates an imported plan JSON string.
 *
 * @param {string} rawText
 * @returns {{
 *   ok: boolean,
 *   data: {
 *     format: string,
 *     version: number,
 *     exportedAt: string|null,
 *     sourcePlanId: string|null,
 *     planName: string|null,
 *     courses: object[]
 *   }|null,
 *   error: string|null
 * }}
 */
export function parsePlanImportJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, data: null, error: 'ไฟล์ JSON ว่างเปล่าหรือไม่สามารถอ่านข้อความได้' };
  }

  if (getUtf8ByteLength(rawText) > MAX_IMPORT_JSON_BYTES) {
    return { ok: false, data: null, error: 'ขนาดไฟล์ JSON เกินขีดจำกัดที่รองรับ (2 MB)' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, data: null, error: 'ไฟล์ไม่ใช่รูปแบบ JSON ที่ถูกต้อง (JSON parse ล้มเหลว)' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, data: null, error: 'โครงสร้างข้อมูลหลักของ JSON ต้องเป็น Object' };
  }

  if (parsed.format !== undefined && parsed.format !== PLAN_EXPORT_FORMAT) {
    return {
      ok: false,
      data: null,
      error: `รูปแบบไฟล์ไม่รองรับ (format: ${String(parsed.format)})`,
    };
  }

  let version = PLAN_EXPORT_VERSION;
  if (parsed.version !== undefined) {
    if (
      typeof parsed.version !== 'number' ||
      !Number.isInteger(parsed.version) ||
      parsed.version < 1 ||
      parsed.version > PLAN_EXPORT_VERSION
    ) {
      return {
        ok: false,
        data: null,
        error: `เวอร์ชันไฟล์ไม่รองรับ (version: ${String(parsed.version)})`,
      };
    }
    version = parsed.version;
  }

  if (parsed.planName !== undefined && typeof parsed.planName !== 'string') {
    return { ok: false, data: null, error: 'ฟิลด์ planName ต้องเป็นข้อความ (string)' };
  }

  if (parsed.planId !== undefined && typeof parsed.planId !== 'string') {
    return { ok: false, data: null, error: 'ฟิลด์ planId ต้องเป็นข้อความ (string)' };
  }

  if (parsed.exportedAt !== undefined && typeof parsed.exportedAt !== 'string') {
    return { ok: false, data: null, error: 'ฟิลด์ exportedAt ต้องเป็นข้อความ (string)' };
  }

  if (!Array.isArray(parsed.courses)) {
    return { ok: false, data: null, error: 'ไม่พบรายการรายวิชา (courses) ในรูปแบบอาร์เรย์' };
  }

  if (parsed.courses.length > MAX_IMPORT_COURSES) {
    return {
      ok: false,
      data: null,
      error: `จำนวนรายวิชาในไฟล์เกินขีดจำกัดที่รองรับ (สูงสุด ${MAX_IMPORT_COURSES} วิชา)`,
    };
  }

  const bySubject = new Map();
  for (let i = 0; i < parsed.courses.length; i += 1) {
    const result = validateImportedCourse(parsed.courses[i], i);
    if (!result.ok) {
      return { ok: false, data: null, error: result.error };
    }
    bySubject.set(result.course.subjectId, result.course);
  }

  const trimmedName =
    typeof parsed.planName === 'string' && parsed.planName.trim()
      ? parsed.planName.trim().slice(0, MAX_PLAN_NAME_LENGTH)
      : null;

  return {
    ok: true,
    data: {
      format: parsed.format ?? PLAN_EXPORT_FORMAT,
      version,
      exportedAt: parsed.exportedAt ?? null,
      sourcePlanId: parsed.planId ?? null,
      planName: trimmedName,
      courses: Array.from(bySubject.values()),
    },
    error: null,
  };
}

export const WEEKDAYS = [
  { id: 0, nameTh: 'จันทร์', shortTh: 'จ.' },
  { id: 1, nameTh: 'อังคาร', shortTh: 'อ.' },
  { id: 2, nameTh: 'พุธ', shortTh: 'พ.' },
  { id: 3, nameTh: 'พฤหัสบดี', shortTh: 'พฤ.' },
  { id: 4, nameTh: 'ศุกร์', shortTh: 'ศ.' },
  { id: 5, nameTh: 'เสาร์', shortTh: 'ส.' },
  { id: 6, nameTh: 'อาทิตย์', shortTh: 'อา.' },
];

export function formatMinutesToTime(minutes) {
  const safe = Math.max(0, Math.floor(Number(minutes) || 0));
  const hh = String(Math.floor(safe / 60)).padStart(2, '0');
  const mm = String(safe % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDurationThai(minutes) {
  const safe = Math.max(0, Math.floor(Number(minutes) || 0));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours > 0 && mins > 0) {
    return `${hours} ชม. ${mins} นาที`;
  }
  if (hours > 0) {
    return `${hours} ชม.`;
  }
  return `${mins} นาที`;
}

function extractPlanDaySlots(plan) {
  const safePlan = toSafePlanMeta(plan);
  const byDay = new Map();
  let unscheduledCount = 0;

  for (const course of safePlan.courses) {
    const rawSlots = Array.isArray(course.section?.slots) ? course.section.slots : [];
    const validSlots = [];

    for (const slot of rawSlots) {
      const day = Number(slot?.day);
      const start = Number(slot?.start);
      const end = Number(slot?.end);
      if (
        Number.isInteger(day) &&
        day >= 0 &&
        day <= 6 &&
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        end > start
      ) {
        validSlots.push({ day, start, end, course });
      }
    }

    if (validSlots.length === 0) {
      unscheduledCount += 1;
      continue;
    }

    for (const item of validSlots) {
      if (!byDay.has(item.day)) {
        byDay.set(item.day, []);
      }
      byDay.get(item.day).push(item);
    }
  }

  return { planMeta: safePlan, byDay, unscheduledCount };
}

function mergeIntervals(intervals) {
  if (!intervals.length) {
    return [];
  }
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [{ start: sorted[0].start, end: sorted[0].end }];

  for (let i = 1; i < sorted.length; i += 1) {
    const curr = sorted[i];
    const last = merged[merged.length - 1];
    if (curr.start <= last.end) {
      last.end = Math.max(last.end, curr.end);
    } else {
      merged.push({ start: curr.start, end: curr.end });
    }
  }
  return merged;
}

/**
 * Computes common free slots and overlapping class times between `myPlan` and `friendPlan`
 * across Mon-Fri (plus Sat/Sun when either plan has classes on those days).
 *
 * @param {object} myPlan
 * @param {object} friendPlan
 * @param {{ dayStart?: number, dayEnd?: number, minSlotMinutes?: number }} [options]
 * @returns {object}
 */
export function findCommonFreeSlots(myPlan, friendPlan, options = {}) {
  const dayStart = Number.isFinite(Number(options.dayStart)) ? Number(options.dayStart) : 480;
  const hasExplicitDayEnd = Number.isFinite(Number(options.dayEnd));
  const baseDayEnd = hasExplicitDayEnd ? Number(options.dayEnd) : 1260;
  const minSlotMinutes = Number.isFinite(Number(options.minSlotMinutes))
    ? Math.max(1, Number(options.minSlotMinutes))
    : 30;

  const myExtracted = extractPlanDaySlots(myPlan);
  const friendExtracted = extractPlanDaySlots(friendPlan);

  let effectiveDayEnd = baseDayEnd;
  if (!hasExplicitDayEnd) {
    let maxSlotEnd = baseDayEnd;
    for (const daySlots of [...myExtracted.byDay.values(), ...friendExtracted.byDay.values()]) {
      for (const item of daySlots) {
        if (item.end > maxSlotEnd) {
          maxSlotEnd = item.end;
        }
      }
    }
    if (maxSlotEnd > baseDayEnd) {
      effectiveDayEnd = Math.min(1440, Math.ceil(maxSlotEnd / 60) * 60);
    }
  }

  const activeDayIds = [0, 1, 2, 3, 4];
  for (const weekendId of [5, 6]) {
    if (myExtracted.byDay.has(weekendId) || friendExtracted.byDay.has(weekendId)) {
      activeDayIds.push(weekendId);
    }
  }

  let totalFreeSlots = 0;
  let totalFreeMinutes = 0;
  let totalConflicts = 0;
  let totalSharedClasses = 0;

  const days = activeDayIds.map((dayId) => {
    const dayInfo = WEEKDAYS[dayId];
    const myDaySlots = myExtracted.byDay.get(dayId) || [];
    const friendDaySlots = friendExtracted.byDay.get(dayId) || [];

    const clampedBusy = [...myDaySlots, ...friendDaySlots]
      .map((s) => ({
        start: Math.max(dayStart, s.start),
        end: Math.min(effectiveDayEnd, s.end),
      }))
      .filter((s) => s.end > s.start);

    const busyMerged = mergeIntervals(clampedBusy);
    const freeSlots = [];
    let cursor = dayStart;

    for (const busy of busyMerged) {
      if (busy.start - cursor >= minSlotMinutes) {
        const durationMinutes = busy.start - cursor;
        freeSlots.push({
          start: cursor,
          end: busy.start,
          durationMinutes,
          label: `${formatMinutesToTime(cursor)}–${formatMinutesToTime(busy.start)}`,
          durationLabel: formatDurationThai(durationMinutes),
        });
      }
      cursor = Math.max(cursor, busy.end);
    }

    if (effectiveDayEnd - cursor >= minSlotMinutes) {
      const durationMinutes = effectiveDayEnd - cursor;
      freeSlots.push({
        start: cursor,
        end: effectiveDayEnd,
        durationMinutes,
        label: `${formatMinutesToTime(cursor)}–${formatMinutesToTime(effectiveDayEnd)}`,
        durationLabel: formatDurationThai(durationMinutes),
      });
    }

    const overlaps = [];
    for (const mySlot of myDaySlots) {
      for (const friendSlot of friendDaySlots) {
        const overlapStart = Math.max(mySlot.start, friendSlot.start);
        const overlapEnd = Math.min(mySlot.end, friendSlot.end);
        if (overlapStart < overlapEnd) {
          const sameCourse =
            mySlot.course.subjectId === friendSlot.course.subjectId &&
            mySlot.course.sec === friendSlot.course.sec;
          overlaps.push({
            myCourse: mySlot.course,
            friendCourse: friendSlot.course,
            start: overlapStart,
            end: overlapEnd,
            durationMinutes: overlapEnd - overlapStart,
            label: `${formatMinutesToTime(overlapStart)}–${formatMinutesToTime(overlapEnd)}`,
            sameCourse,
          });
        }
      }
    }

    overlaps.sort(
      (a, b) =>
        a.start - b.start ||
        a.end - b.end ||
        String(a.myCourse?.code || '').localeCompare(String(b.myCourse?.code || ''))
    );

    const dayFreeMinutes = freeSlots.reduce((sum, item) => sum + item.durationMinutes, 0);
    const conflictCount = overlaps.filter((o) => !o.sameCourse).length;
    const sharedClassCount = overlaps.filter((o) => o.sameCourse).length;

    totalFreeSlots += freeSlots.length;
    totalFreeMinutes += dayFreeMinutes;
    totalConflicts += conflictCount;
    totalSharedClasses += sharedClassCount;

    return {
      dayId,
      nameTh: dayInfo.nameTh,
      shortTh: dayInfo.shortTh,
      freeSlots,
      freeMinutes: dayFreeMinutes,
      freeDurationLabel: formatDurationThai(dayFreeMinutes),
      myBusyCount: myDaySlots.length,
      friendBusyCount: friendDaySlots.length,
      overlaps,
      conflictCount,
      sharedClassCount,
    };
  });

  return {
    dayStart,
    dayEnd: effectiveDayEnd,
    dayWindowLabel: `${formatMinutesToTime(dayStart)}–${formatMinutesToTime(effectiveDayEnd)}`,
    minSlotMinutes,
    days,
    totalFreeSlots,
    totalFreeMinutes,
    totalFreeDurationLabel: formatDurationThai(totalFreeMinutes),
    totalConflicts,
    totalSharedClasses,
    myUnscheduledCount: myExtracted.unscheduledCount,
    friendUnscheduledCount: friendExtracted.unscheduledCount,
  };
}
