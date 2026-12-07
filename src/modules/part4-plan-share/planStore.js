/**
 * Pure state definitions, normalization, deep-cloning, and localStorage
 * persistence helpers for Multi-Plan management (Plans A, B, C).
 */

export const PLAN_IDS = ['A', 'B', 'C'];
export const DEFAULT_ACTIVE_PLAN_ID = 'A';
export const PLAN_STORAGE_KEY = 'psu-timetable:part4:multi-plan:v1';
export const PLAN_SCHEMA_VERSION = 1;
export const MAX_PLAN_NAME_LENGTH = 40;
export const MAX_PLAN_COURSES = 60;
export const MAX_SLOTS_PER_COURSE = 30;
export const MAX_PREREQUISITES_PER_COURSE = 20;

const SIS_URL_PREFIX = 'https://sis.psu.ac.th/';

export const DEFAULT_PLAN_NAMES = {
  A: 'แผน A (แผนหลัก)',
  B: 'แผน B (สำรอง 1)',
  C: 'แผน C (สำรอง 2)',
};

/**
 * Checks whether a plan ID is one of 'A', 'B', or 'C'.
 * @param {unknown} planId
 * @returns {boolean}
 */
export function isValidPlanId(planId) {
  return typeof planId === 'string' && PLAN_IDS.includes(planId);
}

function sanitizeSafeSisUrl(value) {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.startsWith(SIS_URL_PREFIX) ? trimmed : undefined;
}

function sanitizeSlot(slot) {
  if (!slot || typeof slot !== 'object' || Array.isArray(slot)) {
    return null;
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
    return null;
  }

  const sanitized = { day, start, end };
  if (typeof slot.dayName === 'string') {
    sanitized.dayName = slot.dayName;
  }
  if (typeof slot.timeText === 'string') {
    sanitized.timeText = slot.timeText;
  }
  return sanitized;
}

function sanitizeSection(rawSection, fallbackSec = '') {
  const secObj =
    rawSection && typeof rawSection === 'object' && !Array.isArray(rawSection) ? rawSection : {};
  const secValue =
    typeof secObj.sec === 'string' && secObj.sec.trim() ? secObj.sec.trim() : String(fallbackSec || '');
  const sanitized = {
    sec: secValue,
    slots: Array.isArray(secObj.slots)
      ? secObj.slots
          .slice(0, MAX_SLOTS_PER_COURSE)
          .map((slot) => sanitizeSlot(slot))
          .filter(Boolean)
      : [],
  };

  for (const field of ['seats', 'group', 'dayTime', 'room', 'midterm', 'final']) {
    if (typeof secObj[field] === 'string') {
      sanitized[field] = secObj[field];
    }
  }
  for (const flagField of ['isRestrictedGroup', 'isOnline']) {
    if (typeof secObj[flagField] === 'boolean') {
      sanitized[flagField] = secObj[flagField];
    }
  }
  return sanitized;
}

function buildAllowlistedCourse(raw, section) {
  const creditNum = Number(raw.creditNum);
  const out = {
    subjectId: typeof raw.subjectId === 'string' ? raw.subjectId.trim() : '',
    code: typeof raw.code === 'string' ? raw.code.trim() : '',
    creditNum: Number.isFinite(creditNum) && creditNum >= 0 ? creditNum : 0,
    prerequisites: Array.isArray(raw.prerequisites)
      ? raw.prerequisites
          .filter((p) => typeof p === 'string')
          .slice(0, MAX_PREREQUISITES_PER_COURSE)
      : [],
    sec:
      typeof raw.sec === 'string' && raw.sec.trim()
        ? raw.sec.trim()
        : section.sec,
    section,
  };

  for (const field of ['nameTh', 'nameEn', 'campus', 'campusCode', 'semester']) {
    if (typeof raw[field] === 'string') {
      out[field] = raw[field];
    }
  }
  const safeUrl = sanitizeSafeSisUrl(raw.url);
  if (safeUrl) {
    out.url = safeUrl;
  }
  return out;
}

/**
 * Deep-clones a single enrolled course object so plans never share mutable references.
 * Uses strict field allowlists to strip PII and untrusted properties.
 * @param {object} course
 * @returns {object}
 */
export function cloneCourse(course) {
  const safeCourse = course && typeof course === 'object' && !Array.isArray(course) ? course : {};
  const sanitizedSection = sanitizeSection(safeCourse.section, safeCourse.sec);
  return buildAllowlistedCourse(safeCourse, sanitizedSection);
}

/**
 * Deep-clones an array of enrolled courses.
 * @param {unknown[]} courses
 * @returns {object[]}
 */
export function cloneCourses(courses) {
  if (!Array.isArray(courses)) {
    return [];
  }
  return courses.map(cloneCourse);
}

/**
 * Validates and normalizes a single enrolled course entry using a strict allowlist.
 * Drops malformed entries safely.
 * @param {unknown} item
 * @returns {object|null}
 */
export function normalizeCourse(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }

  const { subjectId, code, sec, section } = item;
  if (
    typeof subjectId !== 'string' ||
    !subjectId.trim() ||
    typeof code !== 'string' ||
    !code.trim() ||
    typeof sec !== 'string' ||
    !sec.trim() ||
    !section ||
    typeof section !== 'object' ||
    Array.isArray(section)
  ) {
    return null;
  }

  const sanitizedSection = sanitizeSection(section, sec.trim());
  return buildAllowlistedCourse(item, sanitizedSection);
}

/**
 * Normalizes an array of courses, removing duplicates by subjectId (keeping last),
 * capping total entries at MAX_PLAN_COURSES, and dropping malformed items.
 * @param {unknown} courses
 * @returns {object[]}
 */
function normalizeCoursesList(courses) {
  if (!Array.isArray(courses)) {
    return [];
  }
  const bySubject = new Map();
  for (const rawItem of courses) {
    const normalized = normalizeCourse(rawItem);
    if (normalized) {
      if (!bySubject.has(normalized.subjectId) && bySubject.size >= MAX_PLAN_COURSES) {
        continue;
      }
      bySubject.set(normalized.subjectId, normalized);
    }
  }
  return Array.from(bySubject.values());
}

/**
 * Builds a deterministic signature string for comparing two course lists.
 * Used by useMultiPlan to prevent redundant state updates and sync loops.
 * @param {unknown[]} courses
 * @returns {string}
 */
export function getCoursesSignature(courses) {
  if (!Array.isArray(courses) || courses.length === 0) {
    return '';
  }
  return courses
    .map((course) => {
      if (!course || typeof course !== 'object') {
        return '';
      }
      const slotsSig = Array.isArray(course.section?.slots)
        ? course.section.slots.map((s) => `${s?.day}:${s?.start}-${s?.end}`).join(',')
        : '';
      return `${course.subjectId ?? ''}@${course.sec ?? ''}[${slotsSig}]`;
    })
    .filter(Boolean)
    .sort()
    .join('|');
}

/**
 * Computes summary statistics for a plan.
 * @param {object} plan
 * @returns {{ courseCount: number, totalCredits: number, scheduledCount: number, unscheduledCount: number }}
 */
export function getPlanStats(plan) {
  const courses = Array.isArray(plan?.courses) ? plan.courses : [];
  let totalCredits = 0;
  let scheduledCount = 0;
  let unscheduledCount = 0;

  for (const course of courses) {
    totalCredits += Number.isFinite(Number(course?.creditNum)) ? Number(course.creditNum) : 0;
    const slots = course?.section?.slots;
    if (Array.isArray(slots) && slots.length > 0) {
      scheduledCount += 1;
    } else {
      unscheduledCount += 1;
    }
  }

  return {
    courseCount: courses.length,
    totalCredits,
    scheduledCount,
    unscheduledCount,
  };
}

/**
 * Creates a fresh default plan object for the given plan ID.
 * @param {'A'|'B'|'C'} id
 * @param {number} [now]
 * @returns {object}
 */
export function createDefaultPlan(id, now = Date.now()) {
  const safeId = isValidPlanId(id) ? id : DEFAULT_ACTIVE_PLAN_ID;
  return {
    id: safeId,
    name: DEFAULT_PLAN_NAMES[safeId],
    courses: [],
    updatedAt: now,
  };
}

/**
 * Creates the initial multi-plan state containing Plans A, B, and C.
 * @param {number} [now]
 * @returns {object}
 */
export function createDefaultPlansState(now = Date.now()) {
  return {
    version: PLAN_SCHEMA_VERSION,
    activePlanId: DEFAULT_ACTIVE_PLAN_ID,
    plans: {
      A: createDefaultPlan('A', now),
      B: createDefaultPlan('B', now),
      C: createDefaultPlan('C', now),
    },
  };
}

/**
 * Sanitizes a raw state object (e.g., from localStorage) into a valid plans state.
 * Repairs missing plans, invalid activePlanId, blank names, and corrupted course arrays.
 * @param {unknown} raw
 * @returns {object}
 */
export function normalizePlansState(raw) {
  const fallback = createDefaultPlansState();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const rawPlans = raw.plans && typeof raw.plans === 'object' ? raw.plans : {};
  const plans = {};

  for (const id of PLAN_IDS) {
    const candidate = rawPlans[id];
    const basePlan = fallback.plans[id];
    if (!candidate || typeof candidate !== 'object') {
      plans[id] = basePlan;
      continue;
    }

    const trimmedName = typeof candidate.name === 'string' ? candidate.name.trim() : '';
    const safeName = trimmedName
      ? trimmedName.slice(0, MAX_PLAN_NAME_LENGTH)
      : DEFAULT_PLAN_NAMES[id];

    const updatedAt =
      Number.isFinite(Number(candidate.updatedAt)) && Number(candidate.updatedAt) > 0
        ? Number(candidate.updatedAt)
        : basePlan.updatedAt;

    plans[id] = {
      id,
      name: safeName,
      courses: normalizeCoursesList(candidate.courses),
      updatedAt,
    };
  }

  return {
    version: PLAN_SCHEMA_VERSION,
    activePlanId: isValidPlanId(raw.activePlanId) ? raw.activePlanId : DEFAULT_ACTIVE_PLAN_ID,
    plans,
  };
}

/**
 * Safely reads and normalizes plans state from localStorage.
 * @param {string} [storageKey]
 * @returns {object}
 */
export function loadPlansState(storageKey = PLAN_STORAGE_KEY) {
  try {
    const storage = globalThis?.localStorage;
    if (!storage || typeof storage.getItem !== 'function') {
      return createDefaultPlansState();
    }
    const rawText = storage.getItem(storageKey);
    if (!rawText) {
      return createDefaultPlansState();
    }
    const parsed = JSON.parse(rawText);
    return normalizePlansState(parsed);
  } catch {
    return createDefaultPlansState();
  }
}

/**
 * Safely writes plans state to localStorage.
 * @param {object} state
 * @param {string} [storageKey]
 * @returns {{ ok: boolean, error: string|null }}
 */
export function savePlansState(state, storageKey = PLAN_STORAGE_KEY) {
  try {
    const storage = globalThis?.localStorage;
    if (!storage || typeof storage.setItem !== 'function') {
      return { ok: false, error: 'localStorage is unavailable' };
    }
    const normalized = normalizePlansState(state);
    storage.setItem(storageKey, JSON.stringify(normalized));
    return { ok: true, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save plans to localStorage';
    return { ok: false, error: message };
  }
}

/**
 * Switches the active plan ID if valid.
 * @param {object} state
 * @param {'A'|'B'|'C'} targetPlanId
 * @returns {object}
 */
export function switchActivePlan(state, targetPlanId) {
  if (!isValidPlanId(targetPlanId) || state?.activePlanId === targetPlanId) {
    return state;
  }
  return {
    ...state,
    activePlanId: targetPlanId,
  };
}

/**
 * Replaces the courses list for a given plan ID using deep-cloned normalized courses.
 * @param {object} state
 * @param {'A'|'B'|'C'} planId
 * @param {unknown[]} courses
 * @returns {object}
 */
export function setPlanCourses(state, planId, courses) {
  if (!isValidPlanId(planId) || !state?.plans?.[planId]) {
    return state;
  }

  const nextCourses = cloneCourses(normalizeCoursesList(courses));
  const currentPlan = state.plans[planId];

  if (getCoursesSignature(currentPlan.courses) === getCoursesSignature(nextCourses)) {
    return state;
  }

  return {
    ...state,
    plans: {
      ...state.plans,
      [planId]: {
        ...currentPlan,
        courses: nextCourses,
        updatedAt: Date.now(),
      },
    },
  };
}

/**
 * Renames a plan. Trims whitespace and caps at MAX_PLAN_NAME_LENGTH.
 * Returns state unchanged if the trimmed name is empty.
 * @param {object} state
 * @param {'A'|'B'|'C'} planId
 * @param {string} nextName
 * @returns {object}
 */
export function renamePlan(state, planId, nextName) {
  if (!isValidPlanId(planId) || !state?.plans?.[planId] || typeof nextName !== 'string') {
    return state;
  }

  const trimmed = nextName.trim().slice(0, MAX_PLAN_NAME_LENGTH);
  if (!trimmed) {
    return state;
  }

  const currentPlan = state.plans[planId];
  if (currentPlan.name === trimmed) {
    return state;
  }

  return {
    ...state,
    plans: {
      ...state.plans,
      [planId]: {
        ...currentPlan,
        name: trimmed,
        updatedAt: Date.now(),
      },
    },
  };
}

/**
 * Resets a plan's courses to empty, and optionally restores its default name.
 * @param {object} state
 * @param {'A'|'B'|'C'} planId
 * @param {{ resetName?: boolean }} [options]
 * @returns {object}
 */
export function resetPlan(state, planId, { resetName = false } = {}) {
  if (!isValidPlanId(planId) || !state?.plans?.[planId]) {
    return state;
  }

  const currentPlan = state.plans[planId];
  const nextName = resetName ? DEFAULT_PLAN_NAMES[planId] : currentPlan.name;

  return {
    ...state,
    plans: {
      ...state.plans,
      [planId]: {
        ...currentPlan,
        name: nextName,
        courses: [],
        updatedAt: Date.now(),
      },
    },
  };
}

/**
 * Clones or copies courses from sourcePlanId to targetPlanId.
 *
 * @param {object} state
 * @param {'A'|'B'|'C'} sourcePlanId
 * @param {'A'|'B'|'C'} targetPlanId
 * @param {{
 *   mode?: 'replace'|'merge',
 *   overwriteExisting?: boolean,
 *   subjectIds?: string[]|null,
 *   copyName?: boolean
 * }} [options]
 * @returns {object}
 */
export function clonePlan(
  state,
  sourcePlanId,
  targetPlanId,
  { mode = 'replace', overwriteExisting = true, subjectIds = null, copyName = false } = {}
) {
  if (
    !isValidPlanId(sourcePlanId) ||
    !isValidPlanId(targetPlanId) ||
    sourcePlanId === targetPlanId ||
    !state?.plans?.[sourcePlanId] ||
    !state?.plans?.[targetPlanId]
  ) {
    return state;
  }

  const sourcePlan = state.plans[sourcePlanId];
  const targetPlan = state.plans[targetPlanId];

  const filterSet = Array.isArray(subjectIds) ? new Set(subjectIds) : null;
  const selectedSourceCourses = filterSet
    ? sourcePlan.courses.filter((course) => filterSet.has(course.subjectId))
    : sourcePlan.courses;

  const clonedIncoming = cloneCourses(selectedSourceCourses);

  let nextCourses;
  if (mode === 'merge') {
    const mergedMap = new Map(
      cloneCourses(targetPlan.courses).map((course) => [course.subjectId, course])
    );
    for (const incoming of clonedIncoming) {
      if (mergedMap.has(incoming.subjectId) && !overwriteExisting) {
        continue;
      }
      mergedMap.set(incoming.subjectId, incoming);
    }
    nextCourses = Array.from(mergedMap.values());
  } else {
    nextCourses = clonedIncoming;
  }

  const nextName = copyName ? sourcePlan.name : targetPlan.name;

  return {
    ...state,
    plans: {
      ...state.plans,
      [targetPlanId]: {
        ...targetPlan,
        name: nextName,
        courses: nextCourses,
        updatedAt: Date.now(),
      },
    },
  };
}

/**
 * Merges an array of incoming courses into target planId by subjectId.
 *
 * @param {object} state
 * @param {'A'|'B'|'C'} planId
 * @param {unknown[]} incomingCourses
 * @param {{ overwriteExisting?: boolean }} [options]
 * @returns {object}
 */
export function mergePlanCourses(
  state,
  planId,
  incomingCourses,
  { overwriteExisting = true } = {}
) {
  if (!isValidPlanId(planId) || !state?.plans?.[planId]) {
    return state;
  }

  const currentPlan = state.plans[planId];
  const normalizedIncoming = cloneCourses(normalizeCoursesList(incomingCourses));
  const mergedMap = new Map(
    cloneCourses(currentPlan.courses).map((course) => [course.subjectId, course])
  );

  for (const incoming of normalizedIncoming) {
    if (mergedMap.has(incoming.subjectId) && !overwriteExisting) {
      continue;
    }
    mergedMap.set(incoming.subjectId, incoming);
  }

  const nextCourses = Array.from(mergedMap.values());
  if (getCoursesSignature(currentPlan.courses) === getCoursesSignature(nextCourses)) {
    return state;
  }

  return {
    ...state,
    plans: {
      ...state.plans,
      [planId]: {
        ...currentPlan,
        courses: nextCourses,
        updatedAt: Date.now(),
      },
    },
  };
}
