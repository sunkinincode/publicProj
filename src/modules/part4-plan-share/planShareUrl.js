import { MOCK_SUBJECTS } from '../../data/mockSubjects.js';
import {
  MAX_PLAN_NAME_LENGTH,
  cloneCourse,
  getPlanStats,
  normalizeCourse,
} from './planStore.js';

export const SHARE_PARAM_KEY = 'sharePlan';
export const SHARE_PAYLOAD_VERSION = 1;
export const MAX_SHARE_TOKEN_LENGTH = 4096;
export const MAX_SHARE_COURSES = 50;
export const DEFAULT_FALLBACK_BASE_URL = 'http://localhost:5173';
export const SHARE_BASE_URL_STORAGE_KEY = 'psu-timetable:part4:share-base-url:v1';

const CAMPUS_CODE_PATTERN = /^[0-9A-Za-z_-]{1,8}$/;

function sanitizeCampusCode(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  return CAMPUS_CODE_PATTERN.test(trimmed) ? trimmed : '';
}

function encodeBytesToBase64(bytes) {
  if (typeof Buffer === 'function') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64ToBytes(base64) {
  if (typeof Buffer === 'function') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeUtf8ToBase64Url(text) {
  const bytes =
    typeof TextEncoder === 'function'
      ? new TextEncoder().encode(text)
      : Uint8Array.from(unescape(encodeURIComponent(text)), (ch) => ch.charCodeAt(0));

  return encodeBytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function decodeBase64UrlToUtf8(token) {
  if (typeof token !== 'string' || !token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Invalid Base64URL token');
  }
  const padLen = (4 - (token.length % 4)) % 4;
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bytes = decodeBase64ToBytes(base64);

  if (typeof TextDecoder === 'function') {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(binary));
}

function stripTrailingSlashes(value) {
  return String(value ?? '').replace(/\/+$/, '');
}

/**
 * Returns the clean default base URL (`window.location.origin` without trailing `/`)
 * when running in a browser, or `http://localhost:5173` outside a browser (`window` undefined).
 * @returns {string}
 */
export function getDefaultShareBaseUrl() {
  if (typeof window !== 'undefined' && window?.location) {
    if (
      typeof window.location.origin === 'string' &&
      window.location.origin.trim() &&
      window.location.origin !== 'null'
    ) {
      return stripTrailingSlashes(window.location.origin.trim());
    }
    if (typeof window.location.href === 'string' && window.location.href.trim()) {
      try {
        const parsed = new URL(window.location.href);
        if (parsed.origin && parsed.origin !== 'null') {
          return stripTrailingSlashes(parsed.origin);
        }
      } catch {
        // fall through
      }
    }
  }
  return DEFAULT_FALLBACK_BASE_URL;
}

function resolveBaseUrlObject(optionsOrBaseUrl) {
  let raw = '';
  if (typeof optionsOrBaseUrl === 'string') {
    raw = optionsOrBaseUrl.trim();
  } else if (optionsOrBaseUrl && typeof optionsOrBaseUrl === 'object') {
    const candidate = optionsOrBaseUrl.baseUrl ?? optionsOrBaseUrl.origin ?? '';
    raw = typeof candidate === 'string' ? candidate.trim() : '';
  }

  const target = raw || getDefaultShareBaseUrl();
  const withProtocol = target.includes('://') ? target : `http://${target}`;
  const cleaned = stripTrailingSlashes(withProtocol);
  const urlObj = new URL(cleaned);
  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
    throw new Error('Invalid protocol');
  }
  if (!urlObj.hostname) {
    throw new Error('Missing hostname');
  }
  if (urlObj.pathname.length > 1) {
    urlObj.pathname = stripTrailingSlashes(urlObj.pathname) || '/';
  }
  return urlObj;
}

export function loadSavedShareBaseUrl() {
  try {
    if (typeof globalThis?.localStorage === 'undefined') {
      return '';
    }
    const saved = globalThis.localStorage.getItem(SHARE_BASE_URL_STORAGE_KEY);
    return typeof saved === 'string' ? stripTrailingSlashes(saved.trim()) : '';
  } catch {
    return '';
  }
}

export function saveShareBaseUrl(rawUrl) {
  try {
    if (typeof globalThis?.localStorage === 'undefined') {
      return;
    }
    const cleaned = typeof rawUrl === 'string' ? stripTrailingSlashes(rawUrl.trim()) : '';
    if (!cleaned || cleaned === getDefaultShareBaseUrl()) {
      globalThis.localStorage.removeItem(SHARE_BASE_URL_STORAGE_KEY);
      return;
    }
    globalThis.localStorage.setItem(SHARE_BASE_URL_STORAGE_KEY, cleaned);
  } catch {
    // ignore storage errors
  }
}

export function clearSavedShareBaseUrl() {
  try {
    if (typeof globalThis?.localStorage === 'undefined') {
      return;
    }
    globalThis.localStorage.removeItem(SHARE_BASE_URL_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function extractShareToken(urlOrSearch) {
  if (typeof urlOrSearch !== 'string' || !urlOrSearch.trim()) {
    return { found: false, token: null };
  }

  const input = urlOrSearch.trim();

  // Try full URL parsing first
  if (/^https?:\/\//i.test(input)) {
    try {
      const parsedUrl = new URL(input);
      if (parsedUrl.searchParams.has(SHARE_PARAM_KEY)) {
        return { found: true, token: parsedUrl.searchParams.get(SHARE_PARAM_KEY) ?? '' };
      }
      if (parsedUrl.hash) {
        const hashBody = parsedUrl.hash.replace(/^#/, '');
        const queryIdx = hashBody.indexOf('?');
        const hashQuery = queryIdx >= 0 ? hashBody.slice(queryIdx + 1) : hashBody;
        const hashParams = new URLSearchParams(hashQuery);
        if (hashParams.has(SHARE_PARAM_KEY)) {
          return { found: true, token: hashParams.get(SHARE_PARAM_KEY) ?? '' };
        }
      }
      return { found: false, token: null };
    } catch {
      return { found: false, token: null };
    }
  }

  // Handle search string (`?sharePlan=...`) or hash (`#sharePlan=...` / `#/?sharePlan=...`)
  let queryCandidate = input;
  if (queryCandidate.startsWith('#')) {
    const body = queryCandidate.slice(1);
    const qIdx = body.indexOf('?');
    queryCandidate = qIdx >= 0 ? body.slice(qIdx + 1) : body;
  } else if (queryCandidate.startsWith('?')) {
    queryCandidate = queryCandidate.slice(1);
  }

  const params = new URLSearchParams(queryCandidate);
  if (params.has(SHARE_PARAM_KEY)) {
    return { found: true, token: params.get(SHARE_PARAM_KEY) ?? '' };
  }

  return { found: false, token: null };
}

function buildEnrolledCourseFromCatalog(subject, section) {
  const coursePayload = {
    subjectId: subject.id,
    code: subject.code,
    nameTh: subject.nameTh,
    nameEn: subject.nameEn,
    creditNum: subject.creditNum,
    campus: subject.campus,
    prerequisites: subject.prerequisites,
    url: subject.url,
    sec: section.sec,
    section,
  };
  if (typeof subject.campusCode === 'string' && subject.campusCode.trim()) {
    coursePayload.campusCode = subject.campusCode.trim();
  }
  if (typeof subject.semester === 'string' && subject.semester.trim()) {
    coursePayload.semester = subject.semester.trim();
  }
  return cloneCourse(coursePayload);
}

/**
 * Encodes a plan (name + compact course tuples [subjectId, sec] or [subjectId, sec, campusCode])
 * into a compact Base64URL share link.
 *
 * @param {object} plan
 * @param {string|{ baseUrl?: string, origin?: string }} [optionsOrBaseUrl]
 * @returns {{ ok: boolean, url: string, token: string, error: string|null }}
 */
export function encodePlanToUrl(plan, optionsOrBaseUrl) {
  const rawCourses = Array.isArray(plan?.courses) ? plan.courses : [];
  if (rawCourses.length === 0) {
    return {
      ok: false,
      url: '',
      token: '',
      error: 'แผนนี้ยังไม่มีรายวิชา กรุณาเลือกวิชาอย่างน้อย 1 วิชาก่อนแชร์',
    };
  }

  const compactCourses = [];
  const seen = new Set();
  for (const item of rawCourses) {
    const id = typeof item?.subjectId === 'string' && item.subjectId.trim()
      ? item.subjectId.trim()
      : typeof item?.code === 'string'
        ? item.code.trim()
        : '';
    const sec = typeof item?.sec === 'string' ? item.sec.trim() : '';
    if (!id || !sec || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const campusCode = sanitizeCampusCode(item?.campusCode);
    compactCourses.push(campusCode ? [id, sec, campusCode] : [id, sec]);
  }

  if (compactCourses.length === 0) {
    return {
      ok: false,
      url: '',
      token: '',
      error: 'ไม่พบข้อมูลรายวิชาที่สามารถเข้ารหัสสำหรับแชร์ได้',
    };
  }

  const safeName =
    typeof plan?.name === 'string' && plan.name.trim()
      ? plan.name.trim().slice(0, MAX_PLAN_NAME_LENGTH)
      : 'แผนที่แชร์มา';

  const compactPayload = {
    v: SHARE_PAYLOAD_VERSION,
    n: safeName,
    c: compactCourses,
  };

  let urlObj;
  try {
    urlObj = resolveBaseUrlObject(optionsOrBaseUrl);
  } catch {
    return {
      ok: false,
      url: '',
      token: '',
      error: 'รูปแบบ Host / Base URL ไม่ถูกต้อง (ตัวอย่าง: http://192.168.1.10:5173)',
    };
  }

  try {
    const token = encodeUtf8ToBase64Url(JSON.stringify(compactPayload));
    urlObj.hash = '';
    urlObj.searchParams.delete(SHARE_PARAM_KEY);
    urlObj.searchParams.set(SHARE_PARAM_KEY, token);

    return {
      ok: true,
      url: urlObj.toString(),
      token,
      error: null,
    };
  } catch {
    return {
      ok: false,
      url: '',
      token: '',
      error: 'ไม่สามารถสร้างลิงก์แชร์จาก URL ปัจจุบันได้',
    };
  }
}

/**
 * Decodes and validates a shared plan payload from a URL, search string, or hash,
 * matching each course tuple against `catalogSubjects`.
 *
 * @param {string} [urlOrSearch]
 * @param {object[]} [catalogSubjects]
 * @returns {{
 *   hasShareParam: boolean,
 *   ok: boolean,
 *   data: {
 *     version: number,
 *     planName: string,
 *     courses: object[],
 *     missingCourses: Array<{ subjectKey: string, sec: string, reason: string }>,
 *     stats: { courseCount: number, totalCredits: number, scheduledCount: number, unscheduledCount: number }
 *   }|null,
 *   error: string|null
 * }}
 */
function parseSharePayload(urlOrSearch) {
  const source =
    typeof urlOrSearch === 'string'
      ? urlOrSearch
      : globalThis?.window?.location?.href || '';

  const extracted = extractShareToken(source);
  if (!extracted.found) {
    return {
      hasShareParam: false,
      ok: false,
      parsed: null,
      error: null,
    };
  }

  const token = extracted.token;
  if (!token || token.length > MAX_SHARE_TOKEN_LENGTH) {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: 'ลิงก์แชร์ไม่สมบูรณ์หรือมีขนาดยาวเกินกำหนด',
    };
  }

  let parsed;
  try {
    const jsonText = decodeBase64UrlToUtf8(token);
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: 'ลิงก์แชร์เสียหายหรือไม่สามารถถอดรหัสข้อมูลได้',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: 'โครงสร้างข้อมูลในลิงก์แชร์ไม่ถูกต้อง',
    };
  }

  if (parsed.v !== SHARE_PAYLOAD_VERSION) {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: `เวอร์ชันของลิงก์แชร์ไม่รองรับ (v: ${String(parsed.v)})`,
    };
  }

  if (!Array.isArray(parsed.c) || parsed.c.length === 0) {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: 'ไม่พบรายการรายวิชาในลิงก์แชร์นี้',
    };
  }

  if (parsed.c.length > MAX_SHARE_COURSES) {
    return {
      hasShareParam: true,
      ok: false,
      parsed: null,
      error: `จำนวนรายวิชาในลิงก์แชร์เกินขีดจำกัดที่รองรับ (สูงสุด ${MAX_SHARE_COURSES} วิชา)`,
    };
  }

  return {
    hasShareParam: true,
    ok: true,
    parsed,
    error: null,
  };
}

/**
 * Validates and inspects a shared plan URL without requiring the full course catalog,
 * returning referenced entries and deduplicated optional campus codes.
 *
 * @param {string} [urlOrSearch]
 * @returns {{
 *   hasShareParam: boolean,
 *   ok: boolean,
 *   error: string|null,
 *   planName: string|null,
 *   entries: Array<{ rawKey: string, rawSec: string, campusCode: string|null }>,
 *   campusCodes: string[]
 * }}
 */
export function inspectShareUrl(urlOrSearch) {
  const inspected = parseSharePayload(urlOrSearch);
  if (!inspected.hasShareParam || !inspected.ok) {
    return {
      hasShareParam: inspected.hasShareParam,
      ok: false,
      error: inspected.error,
      planName: null,
      entries: [],
      campusCodes: [],
    };
  }

  const parsed = inspected.parsed;
  const planName =
    typeof parsed.n === 'string' && parsed.n.trim()
      ? parsed.n.trim().slice(0, MAX_PLAN_NAME_LENGTH)
      : 'แผนที่เพื่อนแชร์มา';

  const entries = [];
  const campusSet = new Set();

  for (const entry of parsed.c) {
    if (!Array.isArray(entry) || entry.length < 2) {
      continue;
    }
    const rawKey = typeof entry[0] === 'string' ? entry[0].trim() : '';
    const rawSec = typeof entry[1] === 'string' ? entry[1].trim() : '';
    const rawCampus = sanitizeCampusCode(entry[2]) || null;
    if (rawKey && rawSec) {
      entries.push({ rawKey, rawSec, campusCode: rawCampus });
    }
    if (rawCampus) {
      campusSet.add(rawCampus);
    }
  }

  return {
    hasShareParam: true,
    ok: true,
    error: null,
    planName,
    entries,
    campusCodes: Array.from(campusSet),
  };
}

/**
 * Decodes and validates a shared plan payload from a URL, search string, or hash,
 * matching each course tuple against `catalogSubjects`.
 *
 * @param {string} [urlOrSearch]
 * @param {object[]} [catalogSubjects]
 * @returns {{
 *   hasShareParam: boolean,
 *   ok: boolean,
 *   data: {
 *     version: number,
 *     planName: string,
 *     courses: object[],
 *     matchedSubjects: object[],
 *     missingCourses: Array<{ subjectKey: string, sec: string, reason: string }>,
 *     stats: { courseCount: number, totalCredits: number, scheduledCount: number, unscheduledCount: number }
 *   }|null,
 *   error: string|null
 * }}
 */
export function decodePlanFromUrl(urlOrSearch, catalogSubjects = MOCK_SUBJECTS) {
  const inspected = parseSharePayload(urlOrSearch);
  if (!inspected.hasShareParam || !inspected.ok) {
    return {
      hasShareParam: inspected.hasShareParam,
      ok: false,
      data: null,
      error: inspected.error,
    };
  }

  const parsed = inspected.parsed;
  const catalogList = Array.isArray(catalogSubjects) ? catalogSubjects : [];
  const byId = new Map();
  const byCampusAndCode = new Map();
  const byCode = new Map();
  for (const subj of catalogList) {
    if (!subj || typeof subj !== 'object') {
      continue;
    }
    if (typeof subj.id === 'string' && subj.id) {
      byId.set(subj.id, subj);
    }
    if (typeof subj.code === 'string' && subj.code) {
      if (typeof subj.campusCode === 'string' && subj.campusCode.trim()) {
        byCampusAndCode.set(`${subj.campusCode.trim()}::${subj.code}`, subj);
      }
      if (!byCode.has(subj.code)) {
        byCode.set(subj.code, subj);
      }
    }
  }

  const resolvedMap = new Map();
  const matchedSubjectsMap = new Map();
  const missingCourses = [];

  for (const entry of parsed.c) {
    if (!Array.isArray(entry) || entry.length < 2) {
      missingCourses.push({
        subjectKey: String(entry ?? ''),
        sec: '-',
        reason: 'รูปแบบรหัสวิชาในลิงก์ไม่ถูกต้อง',
      });
      continue;
    }

    const rawKey = typeof entry[0] === 'string' ? entry[0].trim() : '';
    const rawSec = typeof entry[1] === 'string' ? entry[1].trim() : '';
    const entryCampusCode = sanitizeCampusCode(entry[2]);
    if (!rawKey || !rawSec) {
      missingCourses.push({
        subjectKey: rawKey || '(ไม่ระบุ)',
        sec: rawSec || '-',
        reason: 'ข้อมูลรหัสวิชาหรือ Section ไม่ครบถ้วน',
      });
      continue;
    }

    const subject =
      byId.get(rawKey) ||
      (entryCampusCode ? byCampusAndCode.get(`${entryCampusCode}::${rawKey}`) : undefined) ||
      byCode.get(rawKey);
    if (!subject) {
      missingCourses.push({
        subjectKey: rawKey,
        sec: rawSec,
        reason: 'ไม่พบรหัสวิชานี้ในฐานข้อมูลรายวิชา',
      });
      continue;
    }

    const sections = Array.isArray(subject.sections) ? subject.sections : [];
    const matchedSection = sections.find((s) => s?.sec === rawSec);
    if (!matchedSection) {
      missingCourses.push({
        subjectKey: subject.code || rawKey,
        sec: rawSec,
        reason: `ไม่พบ Sec ${rawSec} ของวิชา ${subject.code || rawKey}`,
      });
      continue;
    }

    const enrolled = normalizeCourse(buildEnrolledCourseFromCatalog(subject, matchedSection));
    if (enrolled) {
      resolvedMap.set(enrolled.subjectId, enrolled);
      if (typeof subject.id === 'string' && subject.id) {
        matchedSubjectsMap.set(subject.id, subject);
      }
    }
  }

  const courses = Array.from(resolvedMap.values());
  if (courses.length === 0) {
    return {
      hasShareParam: true,
      ok: false,
      data: null,
      error:
        missingCourses.length > 0
          ? `ไม่พบรายวิชาที่ตรงกับข้อมูลในระบบ (${missingCourses.length} รายการไม่ตรง)`
          : 'ไม่พบรายวิชาที่สามารถนำเข้าได้จากลิงก์นี้',
    };
  }

  const planName =
    typeof parsed.n === 'string' && parsed.n.trim()
      ? parsed.n.trim().slice(0, MAX_PLAN_NAME_LENGTH)
      : 'แผนที่เพื่อนแชร์มา';

  return {
    hasShareParam: true,
    ok: true,
    data: {
      version: parsed.v,
      planName,
      courses,
      matchedSubjects: Array.from(matchedSubjectsMap.values()),
      missingCourses,
      stats: getPlanStats({ courses }),
    },
    error: null,
  };
}

/**
 * Decodes a shared plan URL against `subjects`, targeted-lazy-loading referenced
 * campuses from `manifest` first, then falling back to remaining campuses for
 * legacy `v: 1` links without `campusCode`.
 *
 * @param {string} [urlOrSearch]
 * @param {{
 *   subjects?: object[],
 *   manifest?: object|null,
 *   semesterId?: string,
 *   activeCampusCode?: string,
 *   loadCampusCatalog?: (filePath: string) => Promise<{ subjects?: object[] }>
 * }} [options]
 */
export async function decodePlanFromUrlWithManifest(
  urlOrSearch,
  {
    subjects = [],
    manifest = null,
    semesterId = '2569-2',
    activeCampusCode = '',
    loadCampusCatalog,
  } = {}
) {
  const inspected = inspectShareUrl(urlOrSearch);
  if (!inspected.hasShareParam || !inspected.ok) {
    return {
      hasShareParam: inspected.hasShareParam,
      ok: false,
      data: null,
      error: inspected.error,
    };
  }

  const initialResult = decodePlanFromUrl(urlOrSearch, subjects);
  const initialMissingCount = initialResult.data?.missingCourses?.length ?? 0;
  if (initialResult.ok && initialMissingCount === 0) {
    return initialResult;
  }

  if (
    !manifest ||
    !Array.isArray(manifest.semesters) ||
    typeof loadCampusCatalog !== 'function'
  ) {
    return initialResult;
  }

  const activeSem =
    manifest.semesters.find((s) => s.id === semesterId) ||
    manifest.semesters.find((s) => s.id === manifest.defaultSemester) ||
    manifest.semesters[0];

  if (!activeSem || !Array.isArray(activeSem.campuses) || activeSem.campuses.length === 0) {
    return initialResult;
  }

  const combinedById = new Map();
  const addSubject = (subj, fallbackKey) => {
    if (!subj || typeof subj !== 'object') {
      return;
    }
    const key = typeof subj.id === 'string' && subj.id ? subj.id : fallbackKey;
    if (!combinedById.has(key)) {
      combinedById.set(key, subj);
    }
  };

  if (Array.isArray(subjects)) {
    subjects.forEach((subj, idx) => addSubject(subj, `initial-${idx}`));
  }

  const attemptedCodes = new Set();
  if (activeCampusCode && Array.isArray(subjects) && subjects.length > 0) {
    attemptedCodes.add(activeCampusCode);
  }

  let hadNetworkError = false;
  let currentResult = initialResult;

  const loadCampusesBatch = async (campusEntries, batchTag) => {
    if (!campusEntries.length) {
      return;
    }
    campusEntries.forEach((campus) => {
      if (campus?.code) {
        attemptedCodes.add(campus.code);
      }
    });

    const settled = await Promise.allSettled(
      campusEntries.map((campus) => loadCampusCatalog(campus?.file))
    );

    settled.forEach((entry, cIdx) => {
      if (entry.status !== 'fulfilled') {
        hadNetworkError = true;
        return;
      }
      if (!Array.isArray(entry.value?.subjects)) {
        return;
      }
      entry.value.subjects.forEach((subj, sIdx) =>
        addSubject(subj, `${batchTag}-${cIdx}-${sIdx}`)
      );
    });

    currentResult = decodePlanFromUrl(urlOrSearch, Array.from(combinedById.values()));
  };

  // Phase 1: Targeted lazy-load only campuses explicitly referenced in payload tuples
  if (inspected.campusCodes.length > 0) {
    const hintedSet = new Set(inspected.campusCodes);
    const targetedCampuses = activeSem.campuses.filter(
      (campus) => campus?.code && hintedSet.has(campus.code) && !attemptedCodes.has(campus.code)
    );
    await loadCampusesBatch(targetedCampuses, 'hint');
    if (currentResult.ok && (currentResult.data?.missingCourses?.length ?? 0) === 0) {
      return currentResult;
    }
  }

  // Phase 2: Fallback for legacy v:1 links (without campusCode) or unresolved courses
  const remainingCampuses = activeSem.campuses.filter(
    (campus) => !campus?.code || !attemptedCodes.has(campus.code)
  );
  await loadCampusesBatch(remainingCampuses, 'fallback');

  if (hadNetworkError && !currentResult.ok) {
    return {
      hasShareParam: true,
      ok: false,
      data: null,
      error: 'ไม่สามารถโหลดข้อมูลรายวิชาข้ามวิทยาเขตได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่',
      retryable: true,
    };
  }

  return currentResult;
}

/**
 * Removes `sharePlan` query/hash parameter from the browser URL using history.replaceState
 * so refreshing the page does not re-open the receiver dialog.
 */
export function clearShareParamFromUrl() {
  try {
    const win = globalThis?.window;
    if (!win?.location || !win?.history || typeof win.history.replaceState !== 'function') {
      return false;
    }

    const urlObj = new URL(win.location.href);
    let changed = false;

    if (urlObj.searchParams.has(SHARE_PARAM_KEY)) {
      urlObj.searchParams.delete(SHARE_PARAM_KEY);
      changed = true;
    }

    if (urlObj.hash && urlObj.hash.includes(`${SHARE_PARAM_KEY}=`)) {
      const hashBody = urlObj.hash.slice(1);
      const qIdx = hashBody.indexOf('?');
      if (qIdx >= 0) {
        const prefix = hashBody.slice(0, qIdx);
        const params = new URLSearchParams(hashBody.slice(qIdx + 1));
        if (params.has(SHARE_PARAM_KEY)) {
          params.delete(SHARE_PARAM_KEY);
          const nextQuery = params.toString();
          urlObj.hash = nextQuery ? `#${prefix}?${nextQuery}` : prefix ? `#${prefix}` : '';
          changed = true;
        }
      } else {
        const params = new URLSearchParams(hashBody);
        if (params.has(SHARE_PARAM_KEY)) {
          params.delete(SHARE_PARAM_KEY);
          const nextQuery = params.toString();
          urlObj.hash = nextQuery ? `#${nextQuery}` : '';
          changed = true;
        }
      }
    }

    if (changed) {
      const nextRelative = `${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
      win.history.replaceState(null, '', nextRelative);
    }

    return changed;
  } catch {
    return false;
  }
}
