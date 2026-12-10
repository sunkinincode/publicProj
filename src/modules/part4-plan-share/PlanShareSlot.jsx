import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadCampusCatalog } from '../../data/catalogLoader.js';
import {
  comparePlansById,
  findCommonFreeSlots,
  parsePlanImportJson,
} from './planDiffAndJson.js';
import {
  clearSavedShareBaseUrl,
  clearShareParamFromUrl,
  decodePlanFromUrlWithManifest,
  encodePlanToUrl,
  getDefaultShareBaseUrl,
  inspectShareUrl,
  loadSavedShareBaseUrl,
  saveShareBaseUrl,
} from './planShareUrl.js';
import { generateQrPathData } from './qrCodeSvg.js';
import { DEFAULT_PLAN_NAMES } from './planStore.js';
import { useMultiPlan } from './useMultiPlan.js';
import './planShare.css';

const TAB_TITLES = {
  manage: 'จัดการแผนสำรอง A/B/C',
  diff: 'เปรียบเทียบความต่างระหว่างแผน',
  json: 'สำรองไฟล์และแชร์แผน',
};

function formatSlotHint(course) {
  const slots = course?.section?.slots;
  if (!Array.isArray(slots) || slots.length === 0) {
    return 'ออนไลน์ไม่ระบุเวลา';
  }
  return course.section.dayTime || `${slots.length} คาบ`;
}

const DEFAULT_DAY_START_MINUTES = 8 * 60;
const DEFAULT_DAY_END_MINUTES = 21 * 60;

function formatHourShort(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function buildGridHours(dayStart = DEFAULT_DAY_START_MINUTES, dayEnd = DEFAULT_DAY_END_MINUTES) {
  const startHour = Math.max(0, Math.floor((Number(dayStart) || DEFAULT_DAY_START_MINUTES) / 60));
  const endHour = Math.max(21, Math.min(24, Math.ceil((Number(dayEnd) || DEFAULT_DAY_END_MINUTES) / 60)));
  const hours = [];
  for (let h = startHour; h < endHour; h += 1) {
    hours.push(h);
  }
  return hours;
}

function isLocalDevHost() {
  if (typeof window === 'undefined') {
    return false;
  }
  const host = String(window.location?.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

function collectDayHits(courses, dayId, cellStart, cellEnd) {
  const hits = [];
  const seen = new Set();
  for (const course of Array.isArray(courses) ? courses : []) {
    const slots = Array.isArray(course?.section?.slots) ? course.section.slots : [];
    for (const slot of slots) {
      if (Number(slot?.day) !== dayId) {
        continue;
      }
      const start = Number(slot?.start);
      const end = Number(slot?.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        continue;
      }
      if (Math.max(start, cellStart) < Math.min(end, cellEnd)) {
        const key = `${course.subjectId}@${course.sec}`;
        if (!seen.has(key)) {
          seen.add(key);
          hits.push(course);
        }
      }
    }
  }
  return hits;
}

function buildWeeklyComparisonGrid(
  myPlan,
  friendPlan,
  days,
  { dayStart = DEFAULT_DAY_START_MINUTES, dayEnd = DEFAULT_DAY_END_MINUTES } = {}
) {
  if (!friendPlan || !Array.isArray(days) || days.length === 0) {
    return null;
  }

  const myCourses = myPlan?.courses || [];
  const friendCourses = friendPlan?.courses || [];
  const gridHours = buildGridHours(dayStart, dayEnd);

  const rows = gridHours.map((hour) => {
    const cellStart = hour * 60;
    const cellEnd = (hour + 1) * 60;
    const timeLabel = formatHourShort(hour);
    const rangeLabel = `${timeLabel}–${formatHourShort(hour + 1)}`;

    const cells = days.map((day) => {
      const myHits = collectDayHits(myCourses, day.dayId, cellStart, cellEnd);
      const friendHits = collectDayHits(friendCourses, day.dayId, cellStart, cellEnd);

      let status = 'free';
      let statusLabel = 'ว่างตรงกัน';
      let detailText = 'ว่างตรงกันทั้งคู่';

      if (myHits.length > 0 && friendHits.length > 0) {
        const allSame = myHits.every((m) =>
          friendHits.some((f) => f.subjectId === m.subjectId && f.sec === m.sec)
        ) &&
          friendHits.every((f) =>
            myHits.some((m) => m.subjectId === f.subjectId && m.sec === f.sec)
          );

        if (allSame) {
          status = 'shared';
          statusLabel = 'เรียนตรงกัน';
          detailText = myHits
            .map((c) => `${c.code} (Sec ${c.sec})${c.nameTh ? ` ${c.nameTh}` : ''}`)
            .join(', ');
        } else {
          status = 'conflict';
          statusLabel = 'เวลาชนกัน';
          const myTxt = myHits.map((c) => `${c.code} (Sec ${c.sec})`).join(', ');
          const frTxt = friendHits.map((c) => `${c.code} (Sec ${c.sec})`).join(', ');
          detailText = `เรา: ${myTxt} · เพื่อน: ${frTxt}`;
        }
      } else if (myHits.length > 0) {
        status = 'my-busy';
        statusLabel = 'เรามีเรียน';
        detailText = `เรา: ${myHits.map((c) => `${c.code} (Sec ${c.sec})`).join(', ')}`;
      } else if (friendHits.length > 0) {
        status = 'friend-busy';
        statusLabel = 'เพื่อนมีเรียน';
        detailText = `เพื่อน: ${friendHits.map((c) => `${c.code} (Sec ${c.sec})`).join(', ')}`;
      }

      const tooltip = `วัน${day.nameTh} ${rangeLabel} · ${statusLabel}${
        status === 'free' ? '' : ` (${detailText})`
      }`;

      return {
        key: `${day.dayId}-${hour}`,
        dayId: day.dayId,
        dayNameTh: day.nameTh,
        hour,
        rangeLabel,
        status,
        statusLabel,
        detailText,
        tooltip,
      };
    });

    return { hour, timeLabel, cells };
  });

  return { days, rows };
}

/**
 * โมดูลส่วนที่ 4 (Phase 1 + Phase 2):
 * - แถบสลับแผน A / B / C บน Topbar
 * - Popover 3 แท็บ: "แผนของฉัน" / "เทียบแผน" / "สำรองไฟล์"
 */
export function PlanShareSlot({
  enrolledCourses = [],
  onReplaceSchedule,
  activePlanId: externalActivePlanId = null,
  onSyncPlansState = null,
  showQuickTabs = true,
  triggerLabel = 'จัดการแผน A/B/C',
  splitShareMode = false,
  externalOpenRequest = null,
  subjects = [],
  manifest = null,
  semesterId = '2569-2',
  campusCode = '',
  loadingCampus = false,
  catalogLoadError = null,
  onRetryCatalog = null,
  onRegisterKnownSubjects = null,
}) {
  const {
    planIds,
    activePlanId,
    plans,
    planList,
    storageError,
    switchPlan,
    renamePlan,
    resetPlan,
    clonePlan,
    copyCoursesToPlan,
    exportPlanJson,
    importPlanJson,
  } = useMultiPlan({
    enrolledCourses,
    onReplaceSchedule,
    externalActivePlanId,
    onSyncPlansState,
  });

  const [isOpen, setIsOpen] = useState(false);
  const [popoverMode, setPopoverMode] = useState('manage'); // 'manage' | 'share'
  const [activeTab, setActiveTab] = useState('manage'); // 'manage' | 'diff' | 'json'

  // Tab 1: Plan cards + collapsible cross-plan copy
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [draftName, setDraftName] = useState('');
  const [confirmResetPlanId, setConfirmResetPlanId] = useState(null);
  const [isCopyOpen, setIsCopyOpen] = useState(false);
  const [sourcePlanId, setSourcePlanId] = useState(activePlanId);
  const [targetPlanId, setTargetPlanId] = useState(activePlanId === 'A' ? 'B' : 'A');
  const [copyScope, setCopyScope] = useState('all'); // 'all' | 'selected'
  const [copyMode, setCopyMode] = useState('replace'); // 'replace' | 'merge'
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);

  // Tab 2: Plan Diff & Common Free-Slot Finder
  const [diffSubTab, setDiffSubTab] = useState('self'); // 'self' | 'friend'
  const [diffBaseId, setDiffBaseId] = useState('A');
  const [diffTargetId, setDiffTargetId] = useState('B');
  const [hideUnchanged, setHideUnchanged] = useState(false);
  const [freeMyPlanId, setFreeMyPlanId] = useState(activePlanId);
  const [friendShareInput, setFriendShareInput] = useState('');
  const [friendPlan, setFriendPlan] = useState(null);
  const [friendLoadError, setFriendLoadError] = useState('');
  const [isLoadingFriendLink, setIsLoadingFriendLink] = useState(false);
  const [selectedGridCell, setSelectedGridCell] = useState(null);
  const friendFileInputRef = useRef(null);

  // Tab 3: Backup, Restore JSON & Share Link / QR Code
  const [backupSubTab, setBackupSubTab] = useState('share'); // 'share' | 'json'
  const [sharePlanId, setSharePlanId] = useState(activePlanId);
  const isLocalDev = useMemo(() => isLocalDevHost(), []);
  const [shareBaseUrl, setShareBaseUrl] = useState(
    () => (isLocalDevHost() ? loadSavedShareBaseUrl() || getDefaultShareBaseUrl() : getDefaultShareBaseUrl())
  );
  const [isShareHostOpen, setIsShareHostOpen] = useState(
    () => isLocalDevHost()
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef(null);
  const [exportPlanId, setExportPlanId] = useState(activePlanId);
  const [importTargetId, setImportTargetId] = useState(activePlanId);
  const [importMode, setImportMode] = useState('replace'); // 'replace' | 'merge'
  const [applyImportedName, setApplyImportedName] = useState(false);
  const fileInputRef = useRef(null);

  // Shared Plan Receiver (from ?sharePlan=...)
  const [incomingShare, setIncomingShare] = useState(null);
  const [incomingShareStatus, setIncomingShareStatus] = useState('idle'); // 'idle' | 'loading' | 'ready'
  const [shareRetryNonce, setShareRetryNonce] = useState(0);
  const [receiverTargetId, setReceiverTargetId] = useState(activePlanId);
  const [applySharedName, setApplySharedName] = useState(true);
  const initialActivePlanRef = useRef(activePlanId);
  const hasDecodedInitialShareRef = useRef(false);

  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const lastOpenNonceRef = useRef(0);
  const slotRootRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handleDocumentMouseDown(event) {
      if (!slotRootRef.current || slotRootRef.current.contains(event.target)) {
        return;
      }
      if (event.target?.closest?.('.m1-topbar-right .m1-btn-secondary')) {
        return;
      }
      setIsOpen(false);
    }

    function handleDocumentKeyDown(event) {
      if (event.key !== 'Escape') {
        return;
      }
      if (editingPlanId) {
        setEditingPlanId(null);
        return;
      }
      setIsOpen(false);
    }

    document.addEventListener('mousedown', handleDocumentMouseDown);
    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isOpen, editingPlanId]);

  useEffect(() => {
    const nonce = externalOpenRequest?.nonce;
    if (!nonce || nonce === lastOpenNonceRef.current) {
      return;
    }
    lastOpenNonceRef.current = nonce;
    const requestedMode = externalOpenRequest.mode === 'share' ? 'share' : 'manage';
    if (splitShareMode && requestedMode === 'share') {
      if (isOpen && popoverMode === 'share') {
        setIsOpen(false);
        return;
      }
      setPopoverMode('share');
      setActiveTab('json');
      if (externalOpenRequest.backupSubTab) {
        setBackupSubTab(externalOpenRequest.backupSubTab);
      }
      setIsOpen(true);
      setFeedback('');
      setActionError('');
      return;
    }
    setPopoverMode(requestedMode);
    setIsOpen(true);
    if (externalOpenRequest.tab) {
      setActiveTab(externalOpenRequest.tab);
    }
    if (externalOpenRequest.backupSubTab) {
      setBackupSubTab(externalOpenRequest.backupSubTab);
    }
    setFeedback('');
    setActionError('');
  }, [externalOpenRequest, splitShareMode, isOpen, popoverMode]);

  useEffect(() => {
    setSharePlanId(activePlanId);
    setExportPlanId(activePlanId);
    setImportTargetId(activePlanId);
    setFreeMyPlanId(activePlanId);
    setCopiedLink(false);
  }, [activePlanId]);

  useEffect(() => {
    if (typeof window === 'undefined' || hasDecodedInitialShareRef.current) {
      return;
    }

    const currentHref = window.location.href;
    const inspected = inspectShareUrl(currentHref);
    if (!inspected.hasShareParam) {
      return;
    }
    if (!inspected.ok) {
      hasDecodedInitialShareRef.current = true;
      setIncomingShare({
        hasShareParam: true,
        ok: false,
        data: null,
        error: inspected.error,
      });
      setIncomingShareStatus('ready');
      return;
    }

    if (loadingCampus) {
      setIncomingShareStatus('loading');
      return;
    }

    if (catalogLoadError || (!manifest && (!Array.isArray(subjects) || subjects.length === 0))) {
      hasDecodedInitialShareRef.current = true;
      setIncomingShare({
        hasShareParam: true,
        ok: false,
        data: null,
        error: 'ไม่สามารถโหลดฐานข้อมูลรายวิชาได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่',
        retryable: true,
      });
      setIncomingShareStatus('ready');
      return;
    }

    let cancelled = false;
    setIncomingShareStatus('loading');

    decodePlanFromUrlWithManifest(currentHref, {
      subjects,
      manifest,
      semesterId,
      activeCampusCode: campusCode,
      loadCampusCatalog,
    })
      .then((decoded) => {
        if (cancelled) {
          return;
        }
        hasDecodedInitialShareRef.current = true;
        if (decoded.hasShareParam) {
          setIncomingShare(decoded);
          setReceiverTargetId(initialActivePlanRef.current);
          setApplySharedName(true);
          setIncomingShareStatus('ready');
        } else {
          setIncomingShareStatus('idle');
        }
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        hasDecodedInitialShareRef.current = true;
        setIncomingShare({
          hasShareParam: true,
          ok: false,
          data: null,
          error: 'ไม่สามารถโหลดข้อมูลรายวิชาจากลิงก์แชร์ได้ กรุณาลองใหม่อีกครั้ง',
          retryable: true,
        });
        setIncomingShareStatus('ready');
      });

    return () => {
      cancelled = true;
    };
  }, [loadingCampus, catalogLoadError, subjects, manifest, semesterId, campusCode, shareRetryNonce]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (sourcePlanId === targetPlanId) {
      const nextTarget = planIds.find((id) => id !== sourcePlanId) || 'B';
      setTargetPlanId(nextTarget);
    }
    setSelectedSubjectIds([]);
  }, [sourcePlanId, targetPlanId, planIds]);

  const sourcePlan = plans[sourcePlanId];
  const sourceCourses = sourcePlan?.courses || [];

  const defaultShareBaseUrl = useMemo(() => getDefaultShareBaseUrl(), []);
  const effectiveShareBaseUrl = isLocalDev ? shareBaseUrl : defaultShareBaseUrl;

  const shareResult = useMemo(
    () => encodePlanToUrl(plans[sharePlanId], { baseUrl: effectiveShareBaseUrl }),
    [plans, sharePlanId, effectiveShareBaseUrl]
  );

  const qrResult = useMemo(
    () => (shareResult.ok ? generateQrPathData(shareResult.url, { margin: 4 }) : null),
    [shareResult]
  );

  const diffResult = useMemo(
    () => comparePlansById(plans, diffBaseId, diffTargetId),
    [plans, diffBaseId, diffTargetId]
  );

  const freeSlotResult = useMemo(() => {
    if (!friendPlan) {
      return null;
    }
    return findCommonFreeSlots(plans[freeMyPlanId], friendPlan);
  }, [plans, freeMyPlanId, friendPlan]);

  const weeklyGridData = useMemo(() => {
    if (!friendPlan || !freeSlotResult) {
      return null;
    }
    return buildWeeklyComparisonGrid(plans[freeMyPlanId], friendPlan, freeSlotResult.days, {
      dayStart: freeSlotResult.dayStart,
      dayEnd: freeSlotResult.dayEnd,
    });
  }, [plans, freeMyPlanId, friendPlan, freeSlotResult]);

  const activeGridCell = useMemo(() => {
    if (!weeklyGridData || !selectedGridCell) {
      return null;
    }
    for (const row of weeklyGridData.rows) {
      const found = row.cells.find((c) => c.key === selectedGridCell);
      if (found) {
        return found;
      }
    }
    return null;
  }, [weeklyGridData, selectedGridCell]);

  const diffRows = useMemo(() => {
    const leftCourses = plans[diffBaseId]?.courses || [];
    const rightCourses = plans[diffTargetId]?.courses || [];
    const leftMap = new Map(leftCourses.map((c) => [c.subjectId, c]));
    const rightMap = new Map(rightCourses.map((c) => [c.subjectId, c]));

    const allSubjects = new Map();
    for (const c of leftCourses) {
      allSubjects.set(c.subjectId, c);
    }
    for (const c of rightCourses) {
      if (!allSubjects.has(c.subjectId)) {
        allSubjects.set(c.subjectId, c);
      }
    }

    return Array.from(allSubjects.values())
      .sort((a, b) => {
        const codeA = String(a?.code ?? '');
        const codeB = String(b?.code ?? '');
        if (codeA !== codeB) {
          return codeA.localeCompare(codeB);
        }
        return String(a?.subjectId ?? '').localeCompare(String(b?.subjectId ?? ''));
      })
      .map((sample) => {
        const leftCourse = leftMap.get(sample.subjectId) || null;
        const rightCourse = rightMap.get(sample.subjectId) || null;
        let status = 'same';
        if (leftCourse && !rightCourse) {
          status = 'only-left';
        } else if (!leftCourse && rightCourse) {
          status = 'only-right';
        } else if (leftCourse && rightCourse && leftCourse.sec !== rightCourse.sec) {
          status = 'changed-sec';
        }

        return {
          subjectId: sample.subjectId,
          leftCourse,
          rightCourse,
          status,
        };
      });
  }, [plans, diffBaseId, diffTargetId]);

  const visibleDiffRows = useMemo(
    () => (hideUnchanged ? diffRows.filter((row) => row.status !== 'same') : diffRows),
    [diffRows, hideUnchanged]
  );

  function clearMessages() {
    setFeedback('');
    setActionError('');
  }

  function handleSelectTab(nextTab) {
    setActiveTab(nextTab);
    setConfirmResetPlanId(null);
    clearMessages();
  }

  function handleStartRename(plan) {
    setEditingPlanId(plan.id);
    setDraftName(plan.name);
    setConfirmResetPlanId(null);
    clearMessages();
  }

  function handleSubmitRename(e, planId) {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) {
      const defaultName = DEFAULT_PLAN_NAMES[planId];
      renamePlan(planId, defaultName);
      setEditingPlanId(null);
      setActionError('');
      setFeedback(`คืนชื่อเดิมแผน ${planId} เรียบร้อยแล้ว`);
      return;
    }
    renamePlan(planId, trimmed);
    setEditingPlanId(null);
    setActionError('');
    setFeedback(`เปลี่ยนชื่อแผน ${planId} เรียบร้อยแล้ว`);
  }

  function handleToggleSubject(subjectId) {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  }

  function handleExecuteCopy() {
    if (sourcePlanId === targetPlanId || sourceCourses.length === 0) {
      return;
    }

    clearMessages();
    if (copyScope === 'selected') {
      if (selectedSubjectIds.length === 0) {
        setActionError('กรุณาเลือกรายวิชาอย่างน้อย 1 วิชาที่ต้องการคัดลอก');
        return;
      }
      copyCoursesToPlan(sourcePlanId, targetPlanId, selectedSubjectIds, {
        mode: copyMode,
        overwriteExisting: true,
      });
      setFeedback(
        `คัดลอก ${selectedSubjectIds.length} วิชาจากแผน ${sourcePlanId} ไปยังแผน ${targetPlanId} แล้ว`
      );
      return;
    }

    clonePlan(sourcePlanId, targetPlanId, {
      mode: copyMode,
      overwriteExisting: true,
    });
    setFeedback(
      `${copyMode === 'replace' ? 'คัดลอกแทนที่' : 'เพิ่มรวม'}รายวิชาทั้งหมดจากแผน ${sourcePlanId} ไปยังแผน ${targetPlanId} แล้ว`
    );
  }

  function handleExportJson() {
    clearMessages();
    const result = exportPlanJson(exportPlanId);
    if (!result) {
      setActionError('ไม่สามารถส่งออกแผนนี้ได้');
      return;
    }

    try {
      const blob = new Blob([result.jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setFeedback(`ส่งออกแผน ${exportPlanId} เป็นไฟล์ ${result.filename} แล้ว`);
    } catch {
      setActionError('ไม่สามารถสร้างไฟล์ดาวน์โหลดได้ในเบราว์เซอร์นี้');
    }
  }

  async function handleImportFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }

    clearMessages();
    try {
      const rawText = await file.text();
      const result = importPlanJson(importTargetId, rawText, {
        mode: importMode,
        overwriteExisting: true,
        applyName: applyImportedName,
      });

      if (!result.ok) {
        setActionError(result.error || 'นำเข้าไฟล์ JSON ไม่สำเร็จ');
        return;
      }

      setFeedback(
        `นำเข้า ${result.importedCount} วิชาลงแผน ${result.planId} เรียบร้อย (รวม ${result.courseCount} วิชา)`
      );
    } catch {
      setActionError('ไม่สามารถอ่านไฟล์ JSON ที่เลือกได้');
    }
  }

  async function handlePasteFriendLink() {
    setFriendLoadError('');
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error('Clipboard API unavailable');
      }
      const text = await navigator.clipboard.readText();
      if (typeof text === 'string' && text.trim()) {
        setFriendShareInput(text.trim());
      }
    } catch {
      setFriendLoadError('เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ด กรุณากดวาง (Ctrl+V) ในช่องข้อความแทน');
    }
  }

  async function handleLoadFriendShareLink(e) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    const trimmed = friendShareInput.trim();
    if (!trimmed) {
      setFriendLoadError('กรุณาวางลิงก์แชร์ที่มี ?sharePlan=... ของเพื่อนก่อน');
      return;
    }

    setFriendLoadError('');
    setIsLoadingFriendLink(true);
    try {
      const decoded = await decodePlanFromUrlWithManifest(trimmed, {
        subjects,
        manifest,
        semesterId,
        activeCampusCode: campusCode,
        loadCampusCatalog,
      });
      if (!decoded.hasShareParam) {
        setFriendLoadError('ไม่พบพารามิเตอร์ ?sharePlan=... ในลิงก์ที่วาง');
        return;
      }
      if (!decoded.ok) {
        setFriendLoadError(decoded.error || 'ไม่สามารถอ่านลิงก์แชร์ของเพื่อนได้');
        return;
      }

      setFriendPlan({
        name: decoded.data.planName || 'แผนของเพื่อน',
        source: 'link',
        courses: decoded.data.courses,
        stats: decoded.data.stats,
        missingCourses: decoded.data.missingCourses || [],
      });
      setSelectedGridCell(null);
      setFriendLoadError('');
    } catch {
      setFriendLoadError('ไม่สามารถโหลดข้อมูลรายวิชาจากลิงก์แชร์ของเพื่อนได้ กรุณาลองใหม่');
    } finally {
      setIsLoadingFriendLink(false);
    }
  }

  async function handleLoadFriendJsonFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = parsePlanImportJson(rawText);
      if (!parsed.ok) {
        setFriendLoadError(parsed.error || 'ไม่สามารถอ่านไฟล์ JSON ของเพื่อนได้');
        return;
      }

      const courses = parsed.data.courses;
      const totalCredits = courses.reduce((sum, item) => sum + (Number(item.creditNum) || 0), 0);
      setFriendPlan({
        name: parsed.data.planName || file.name.replace(/\.json$/i, '') || 'แผนจากไฟล์ JSON',
        source: 'json',
        courses,
        stats: {
          courseCount: courses.length,
          totalCredits,
        },
        missingCourses: [],
      });
      setSelectedGridCell(null);
      setFriendLoadError('');
    } catch {
      setFriendLoadError('ไม่สามารถอ่านไฟล์ JSON ของเพื่อนได้');
    }
  }

  function handleClearFriendPlan() {
    setFriendPlan(null);
    setFriendShareInput('');
    setSelectedGridCell(null);
    setFriendLoadError('');
  }

  async function handleCopyShareLink() {
    if (!shareResult.ok || !shareResult.url) {
      return;
    }

    clearMessages();
    let copied = false;
    try {
      if (navigator?.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareResult.url);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = shareResult.url;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        copied = document.execCommand('copy');
        document.body.removeChild(tempInput);
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      setActionError('เบราว์เซอร์ไม่อนุญาตให้คัดลอกอัตโนมัติ กรุณาคัดลอกลิงก์จากช่องด้านบน');
      return;
    }

    setCopiedLink(true);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedLink(false);
    }, 2000);
  }

  function handleRetrySharedPlan() {
    hasDecodedInitialShareRef.current = false;
    setIncomingShare(null);
    setIncomingShareStatus('loading');
    if ((catalogLoadError || !manifest) && typeof onRetryCatalog === 'function') {
      onRetryCatalog();
    }
    setShareRetryNonce((prev) => prev + 1);
  }

  function handleDismissSharedPlan() {
    hasDecodedInitialShareRef.current = true;
    clearShareParamFromUrl();
    setIncomingShare(null);
    setIncomingShareStatus('idle');
  }

  function handleSaveSharedPlan() {
    if (!incomingShare?.ok || !incomingShare.data) {
      handleDismissSharedPlan();
      return;
    }

    clearMessages();
    const { planName, courses, matchedSubjects } = incomingShare.data;
    if (typeof onRegisterKnownSubjects === 'function' && Array.isArray(matchedSubjects)) {
      onRegisterKnownSubjects(matchedSubjects);
    }
    const result = importPlanJson(
      receiverTargetId,
      {
        format: 'psu-timetable-plan-json',
        version: 1,
        planName,
        courses,
      },
      {
        mode: 'replace',
        overwriteExisting: true,
        applyName: applySharedName,
      }
    );

    if (!result.ok) {
      setActionError(result.error || 'ไม่สามารถบันทึกแผนที่เพื่อนแชร์มาได้');
      return;
    }

    switchPlan(receiverTargetId);
    hasDecodedInitialShareRef.current = true;
    clearShareParamFromUrl();
    setIncomingShare(null);
    setIncomingShareStatus('idle');
    setFeedback(`บันทึกแผนที่เพื่อนแชร์ลงแผน ${receiverTargetId} (${result.courseCount} วิชา) แล้ว`);
  }

  function getPlanLabel(id) {
    return plans[id]?.name || `แผน ${id}`;
  }

  function handleDiffBaseChange(nextId) {
    if (nextId === diffTargetId) {
      setDiffTargetId(diffBaseId);
    }
    setDiffBaseId(nextId);
  }

  function handleDiffTargetChange(nextId) {
    if (nextId === diffBaseId) {
      setDiffBaseId(diffTargetId);
    }
    setDiffTargetId(nextId);
  }

  const copyDisabled =
    sourceCourses.length === 0 || (copyScope === 'selected' && selectedSubjectIds.length === 0);

  return (
    <div ref={slotRootRef} className="part4-plan-share" aria-label="ตัวจัดการแผนสำรอง">
      {showQuickTabs && (
        <div className="part4-plan-tabs" role="tablist" aria-label="เลือกแผนตารางเรียน">
          {planList.map((plan) => (
            <button
              key={plan.id}
              type="button"
              role="tab"
              aria-selected={plan.isActive}
              className={`part4-plan-tab${plan.isActive ? ' is-active' : ''}`}
              title={`${plan.name} · ${plan.stats.courseCount} วิชา (${plan.stats.totalCredits} นก.)`}
              onClick={() => switchPlan(plan.id)}
            >
              <span>แผน {plan.id}</span>
              <span className="part4-plan-count">{plan.stats.courseCount}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className={`part4-manage-btn${isOpen && (!splitShareMode || popoverMode === 'manage') ? ' is-open' : ''}`}
        aria-expanded={isOpen && (!splitShareMode || popoverMode === 'manage')}
        onClick={() => {
          if (splitShareMode) {
            if (isOpen && popoverMode === 'manage') {
              setIsOpen(false);
              return;
            }
            if (popoverMode === 'share' && activeTab === 'json') {
              setActiveTab('manage');
            }
            setPopoverMode('manage');
            setIsOpen(true);
            clearMessages();
            return;
          }
          setIsOpen((prev) => !prev);
          clearMessages();
        }}
      >
        {triggerLabel}
      </button>

      {isOpen && (
        <div
          className={`part4-popover${activeTab === 'diff' && (!splitShareMode || popoverMode === 'manage') ? ' is-wide' : ''}`}
          role="dialog"
          aria-label={splitShareMode && popoverMode === 'share' ? 'แชร์และสำรองแผน' : TAB_TITLES[activeTab]}
        >
          <div className="part4-popover-header">
            <h3 className="part4-popover-title">
              {splitShareMode && popoverMode === 'share' ? 'แชร์และสำรองแผน' : TAB_TITLES[activeTab]}
            </h3>
            <button
              type="button"
              className="part4-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="ปิดหน้าต่างจัดการแผน"
            >
              ×
            </button>
          </div>

          {(!splitShareMode || popoverMode === 'manage') && (
            <div className="part4-subtabs" role="tablist" aria-label="หมวดจัดการแผน">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'manage'}
                className={`part4-subtab${activeTab === 'manage' ? ' is-active' : ''}`}
                onClick={() => handleSelectTab('manage')}
              >
                แผนของฉัน
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'diff'}
                className={`part4-subtab${activeTab === 'diff' ? ' is-active' : ''}`}
                onClick={() => handleSelectTab('diff')}
              >
                เทียบแผน
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'json'}
                className={`part4-subtab${splitShareMode ? ' part4-mobile-only-tab' : ''}${activeTab === 'json' ? ' is-active' : ''}`}
                onClick={() => handleSelectTab('json')}
              >
                แชร์ &amp; สำรอง
              </button>
            </div>
          )}

          {activeTab === 'manage' && (!splitShareMode || popoverMode === 'manage') && (
            <div className="part4-tab-body">
              <div className="part4-plan-list">
                {planList.map((plan) => (
                  <div
                    key={plan.id}
                    className={`part4-plan-row${plan.isActive ? ' is-active' : ' is-clickable'}`}
                    onClick={() => {
                      if (editingPlanId === plan.id || plan.isActive) {
                        return;
                      }
                      setConfirmResetPlanId(null);
                      switchPlan(plan.id);
                    }}
                  >
                    <div className="part4-plan-row-top">
                      <div className="part4-plan-row-title-group">
                        <span className="part4-plan-slot-badge">แผน {plan.id}</span>
                        <span className="part4-plan-row-title">{plan.name}</span>
                      </div>
                      <span className="part4-plan-row-meta">
                        <span>{plan.stats.courseCount} วิชา</span>
                        <span className="part4-meta-dot" aria-hidden="true">
                          ·
                        </span>
                        <span>{plan.stats.totalCredits} นก.</span>
                      </span>
                    </div>

                    {editingPlanId === plan.id ? (
                      <form
                        className="part4-inline-form"
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => handleSubmitRename(e, plan.id)}
                      >
                        <input
                          type="text"
                          className="part4-input"
                          value={draftName}
                          maxLength={40}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              setEditingPlanId(null);
                            }
                          }}
                          onChange={(e) => setDraftName(e.target.value)}
                          aria-label={`ชื่อใหม่สำหรับแผน ${plan.id}`}
                        />
                        <button type="submit" className="part4-btn-xs is-primary">
                          บันทึก
                        </button>
                        <button
                          type="button"
                          className="part4-btn-xs"
                          disabled={
                            plan.name === DEFAULT_PLAN_NAMES[plan.id] &&
                            draftName.trim() === DEFAULT_PLAN_NAMES[plan.id]
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            renamePlan(plan.id, DEFAULT_PLAN_NAMES[plan.id]);
                            setEditingPlanId(null);
                            setActionError('');
                            setFeedback(`คืนชื่อเดิมแผน ${plan.id} เรียบร้อยแล้ว`);
                          }}
                        >
                          คืนชื่อเดิม
                        </button>
                        <button
                          type="button"
                          className="part4-btn-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPlanId(null);
                          }}
                        >
                          ยกเลิก
                        </button>
                      </form>
                    ) : (
                      <div className="part4-plan-row-actions">
                        {plan.isActive ? (
                          <span className="part4-active-pill">กำลังใช้งาน</span>
                        ) : (
                          <span className="part4-switch-hint">คลิกการ์ดเพื่อใช้งาน</span>
                        )}
                        <button
                          type="button"
                          className="part4-btn-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartRename(plan);
                          }}
                        >
                          เปลี่ยนชื่อ
                        </button>

                        {confirmResetPlanId === plan.id ? (
                          <div className="part4-confirm-group" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="part4-btn-xs is-danger-confirm"
                              onClick={(e) => {
                                e.stopPropagation();
                                resetPlan(plan.id);
                                setConfirmResetPlanId(null);
                                setActionError('');
                                setFeedback(`ล้างรายวิชาใน${getPlanLabel(plan.id)}แล้ว`);
                              }}
                            >
                              ยืนยันล้าง
                            </button>
                            <button
                              type="button"
                              className="part4-btn-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmResetPlanId(null);
                              }}
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="part4-btn-xs is-danger"
                            disabled={plan.stats.courseCount === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmResetPlanId(plan.id);
                              clearMessages();
                            }}
                          >
                            <svg
                              className="part4-trash-icon"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M2.5 4.5h11" />
                              <path d="M6 2.5h4" />
                              <path d="M4 4.5l.6 8.2a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9l.6-8.2" />
                            </svg>
                            <span>ล้างวิชา</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="part4-collapse-wrap">
                <button
                  type="button"
                  className={`part4-collapse-toggle${isCopyOpen ? ' is-open' : ''}`}
                  aria-expanded={isCopyOpen}
                  onClick={() => {
                    setIsCopyOpen((prev) => !prev);
                    clearMessages();
                  }}
                >
                  <span>คัดลอกรายวิชาข้ามแผน</span>
                  <span className="part4-collapse-chevron" aria-hidden="true">
                    {isCopyOpen ? '▴' : '▾'}
                  </span>
                </button>

                {isCopyOpen && (
                  <div className="part4-collapse-panel">
                    <div className="part4-field-row">
                      <div className="part4-field">
                        <label className="part4-field-label" htmlFor="part4CopySource">
                          ต้นทาง
                        </label>
                        <select
                          id="part4CopySource"
                          className="part4-select"
                          value={sourcePlanId}
                          onChange={(e) => setSourcePlanId(e.target.value)}
                        >
                          {planIds.map((id) => (
                            <option key={id} value={id}>
                              {getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="part4-field">
                        <label className="part4-field-label" htmlFor="part4CopyTarget">
                          ปลายทาง
                        </label>
                        <select
                          id="part4CopyTarget"
                          className="part4-select"
                          value={targetPlanId}
                          onChange={(e) => setTargetPlanId(e.target.value)}
                        >
                          {planIds
                            .filter((id) => id !== sourcePlanId)
                            .map((id) => (
                              <option key={id} value={id}>
                                {getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="part4-radio-row" role="radiogroup" aria-label="ขอบเขตการคัดลอก">
                      <label className="part4-radio-pill">
                        <input
                          type="radio"
                          name="part4CopyScope"
                          value="all"
                          checked={copyScope === 'all'}
                          onChange={() => setCopyScope('all')}
                        />
                        <span>คัดลอกทั้งหมด</span>
                      </label>
                      <label className="part4-radio-pill">
                        <input
                          type="radio"
                          name="part4CopyScope"
                          value="selected"
                          checked={copyScope === 'selected'}
                          onChange={() => setCopyScope('selected')}
                        />
                        <span>เลือกบางวิชา</span>
                      </label>
                    </div>

                    {copyScope === 'selected' && (
                      <div className="part4-subject-checks" aria-label="เลือกรายวิชาที่จะคัดลอก">
                        {sourceCourses.length === 0 ? (
                          <div className="part4-muted-hint">
                            แผน {sourcePlanId} ยังไม่มีรายวิชาให้เลือก
                          </div>
                        ) : (
                          sourceCourses.map((course) => (
                            <label key={course.subjectId} className="part4-check-item">
                              <input
                                type="checkbox"
                                checked={selectedSubjectIds.includes(course.subjectId)}
                                onChange={() => handleToggleSubject(course.subjectId)}
                              />
                              <span>
                                {course.code} (Sec {course.sec}) · {course.nameTh}
                              </span>
                            </label>
                          ))
                        )}
                      </div>
                    )}

                    <div className="part4-copy-footer">
                      <select
                        className="part4-select"
                        value={copyMode}
                        onChange={(e) => setCopyMode(e.target.value)}
                        aria-label="วิธีคัดลอกลงแผนปลายทาง"
                      >
                        <option value="replace">แทนที่วิชาในแผนปลายทาง</option>
                        <option value="merge">เพิ่มรวมกับวิชาเดิม</option>
                      </select>
                      <button
                        type="button"
                        className="part4-btn-sm is-primary"
                        disabled={copyDisabled}
                        onClick={handleExecuteCopy}
                      >
                        {copyScope === 'selected'
                          ? `คัดลอก ${selectedSubjectIds.length} วิชา`
                          : 'คัดลอกเลย'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'diff' && (!splitShareMode || popoverMode === 'manage') && (
            <div className="part4-tab-body">
              <div className="part4-segment-bar" role="tablist" aria-label="โหมดการเทียบแผน">
                <button
                  type="button"
                  role="tab"
                  aria-selected={diffSubTab === 'self'}
                  className={`part4-segment-btn${diffSubTab === 'self' ? ' is-active' : ''}`}
                  onClick={() => {
                    setDiffSubTab('self');
                    clearMessages();
                  }}
                >
                  เทียบแผนตัวเอง (A/B/C)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={diffSubTab === 'friend'}
                  className={`part4-segment-btn${diffSubTab === 'friend' ? ' is-active' : ''}`}
                  onClick={() => {
                    setDiffSubTab('friend');
                    clearMessages();
                  }}
                >
                  เทียบคาบว่างกับเพื่อน
                </button>
              </div>

              {diffSubTab === 'self' && (
                <>
                  <div className="part4-diff-toolbar">
                    <button
                      type="button"
                      className={`part4-diff-toggle${hideUnchanged ? ' is-active' : ''}`}
                      aria-pressed={hideUnchanged}
                      onClick={() => setHideUnchanged((prev) => !prev)}
                    >
                      {hideUnchanged
                        ? `แสดงวิชาที่เหมือนกัน (${diffResult.unchanged.length})`
                        : `ซ่อนวิชาที่เหมือนกัน (${diffResult.unchanged.length})`}
                    </button>
                  </div>

                  <div className="part4-diff-headers">
                    <div className="part4-diff-col-header">
                      <select
                        className="part4-select"
                        value={diffBaseId}
                        onChange={(e) => handleDiffBaseChange(e.target.value)}
                        aria-label="เลือกแผนฝั่งซ้าย"
                      >
                        {planIds.map((id) => (
                          <option key={id} value={id}>
                            {getPlanLabel(id)}
                          </option>
                        ))}
                      </select>
                      <span className="part4-diff-col-meta">
                        {diffResult.basePlan.stats.courseCount} วิชา ·{' '}
                        {diffResult.basePlan.stats.totalCredits} นก.
                      </span>
                    </div>

                    <div className="part4-diff-col-header">
                      <select
                        className="part4-select"
                        value={diffTargetId}
                        onChange={(e) => handleDiffTargetChange(e.target.value)}
                        aria-label="เลือกแผนฝั่งขวา"
                      >
                        {planIds.map((id) => (
                          <option key={id} value={id}>
                            {getPlanLabel(id)}
                          </option>
                        ))}
                      </select>
                      <span className="part4-diff-col-meta">
                        {diffResult.targetPlan.stats.courseCount} วิชา ·{' '}
                        {diffResult.targetPlan.stats.totalCredits} นก.
                      </span>
                    </div>
                  </div>

                  <div className="part4-diff-scroll">
                    {diffRows.length === 0 ? (
                      <div className="part4-diff-empty">ทั้งสองแผนยังไม่มีรายวิชา</div>
                    ) : visibleDiffRows.length === 0 ? (
                      <div className="part4-diff-empty">ไม่มีจุดต่าง — ทั้งสองแผนเหมือนกันทุกวิชา</div>
                    ) : (
                      visibleDiffRows.map((row) => (
                        <div key={row.subjectId} className="part4-diff-pair-row">
                          {row.leftCourse ? (
                            <div
                              className={`part4-diff-card ${
                                row.status === 'only-left'
                                  ? 'is-only-left'
                                  : row.status === 'changed-sec'
                                    ? 'is-changed-sec'
                                    : 'is-same'
                              }`}
                            >
                              <div className="part4-diff-card-top">
                                <span className="part4-diff-code">{row.leftCourse.code}</span>
                                <span
                                  className={`part4-diff-sec-pill${
                                    row.status === 'changed-sec' ? ' is-highlight' : ''
                                  }`}
                                >
                                  {row.status === 'changed-sec'
                                    ? `Sec ${row.leftCourse.sec} vs Sec ${row.rightCourse.sec}`
                                    : `Sec ${row.leftCourse.sec}`}
                                </span>
                              </div>
                              <div className="part4-diff-card-name">{row.leftCourse.nameTh}</div>
                              <div className="part4-diff-card-meta">
                                {row.leftCourse.creditNum} นก. · {formatSlotHint(row.leftCourse)}
                              </div>
                            </div>
                          ) : (
                            <div className="part4-diff-placeholder" aria-hidden="true">
                              —
                            </div>
                          )}

                          {row.rightCourse ? (
                            <div
                              className={`part4-diff-card ${
                                row.status === 'only-right'
                                  ? 'is-only-right'
                                  : row.status === 'changed-sec'
                                    ? 'is-changed-sec'
                                    : 'is-same'
                              }`}
                            >
                              <div className="part4-diff-card-top">
                                <span className="part4-diff-code">{row.rightCourse.code}</span>
                                <span
                                  className={`part4-diff-sec-pill${
                                    row.status === 'changed-sec' ? ' is-highlight' : ''
                                  }`}
                                >
                                  {row.status === 'changed-sec'
                                    ? `Sec ${row.rightCourse.sec} vs Sec ${row.leftCourse.sec}`
                                    : `Sec ${row.rightCourse.sec}`}
                                </span>
                              </div>
                              <div className="part4-diff-card-name">{row.rightCourse.nameTh}</div>
                              <div className="part4-diff-card-meta">
                                {row.rightCourse.creditNum} นก. · {formatSlotHint(row.rightCourse)}
                              </div>
                            </div>
                          ) : (
                            <div className="part4-diff-placeholder" aria-hidden="true">
                              —
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {diffSubTab === 'friend' && (
                <div className="part4-free-wrap">
                  <form className="part4-free-toolbar" onSubmit={handleLoadFriendShareLink}>
                    <select
                      id="part4FreeMyPlan"
                      className="part4-select part4-free-plan-select"
                      value={freeMyPlanId}
                      onChange={(e) => {
                        setFreeMyPlanId(e.target.value);
                        setSelectedGridCell(null);
                      }}
                      aria-label="เลือกแผนของเราสำหรับเทียบคาบว่าง"
                    >
                      {planIds.map((id) => (
                        <option key={id} value={id}>
                          {getPlanLabel(id)} ({plans[id].courses.length})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="part4-input part4-share-url-input"
                      value={friendShareInput}
                      onChange={(e) => {
                        setFriendShareInput(e.target.value);
                        if (friendLoadError) {
                          setFriendLoadError('');
                        }
                      }}
                      placeholder="วางลิงก์ ?sharePlan=... ของเพื่อน"
                      aria-label="วางลิงก์แชร์ของเพื่อนเพื่อเทียบคาบว่าง"
                    />
                    <button
                      type="button"
                      className="part4-btn-sm"
                      onClick={handlePasteFriendLink}
                      title="วางลิงก์จากคลิปบอร์ด"
                    >
                      วาง
                    </button>
                    <button
                      type="submit"
                      className="part4-btn-sm is-primary"
                      disabled={isLoadingFriendLink}
                    >
                      {isLoadingFriendLink ? 'กำลังโหลด...' : 'โหลด'}
                    </button>
                    <input
                      ref={friendFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="part4-file-hidden"
                      onChange={handleLoadFriendJsonFile}
                      aria-label="นำเข้าไฟล์ JSON ของเพื่อนเพื่อเทียบคาบว่าง"
                    />
                    <button
                      type="button"
                      className="part4-btn-sm"
                      title="นำเข้าไฟล์ .json ของเพื่อน"
                      onClick={() => friendFileInputRef.current?.click()}
                    >
                      .json
                    </button>
                  </form>

                  {friendLoadError && <div className="part4-error-note">{friendLoadError}</div>}

                  {friendPlan && friendPlan.missingCourses?.length > 0 && (
                    <div className="part4-receiver-warning">
                      ข้าม {friendPlan.missingCourses.length} วิชาในลิงก์ที่ไม่ตรงกับระบบปัจจุบัน
                    </div>
                  )}

                  {!friendPlan ? (
                    <div className="part4-diff-empty">
                      วางลิงก์ ?sharePlan=... หรือเลือกไฟล์ .json ของเพื่อนเพื่อดูตารางคาบว่าง
                    </div>
                  ) : (
                    weeklyGridData && (
                      <>
                        <div className="part4-free-meta-bar">
                          <div className="part4-free-friend-info">
                            <span className="part4-free-friend-name">{friendPlan.name}</span>
                            <span className="part4-free-friend-meta">
                              ({friendPlan.stats.courseCount} วิชา)
                            </span>
                          </div>
                          <div className="part4-free-legend" aria-label="คำอธิบายสีตาราง">
                            <span className="part4-legend-item">
                              <span className="part4-legend-dot is-free" aria-hidden="true" />
                              ว่างตรงกัน
                            </span>
                            <span className="part4-legend-item">
                              <span className="part4-legend-dot is-shared" aria-hidden="true" />
                              เรียนตรงกัน
                            </span>
                            <span className="part4-legend-item">
                              <span className="part4-legend-dot is-conflict" aria-hidden="true" />
                              เวลาชนกัน
                            </span>
                          </div>
                          <button
                            type="button"
                            className="part4-btn-xs"
                            onClick={handleClearFriendPlan}
                          >
                            ล้าง
                          </button>
                        </div>

                        <div
                          className="part4-free-grid"
                          style={{ '--part4-day-count': weeklyGridData.days.length }}
                          role="grid"
                          aria-label="ตารางเปรียบเทียบคาบว่างรายสัปดาห์กับเพื่อน"
                        >
                          <div className="part4-grid-head-corner" aria-hidden="true">
                            เวลา
                          </div>
                          {weeklyGridData.days.map((day) => (
                            <div
                              key={day.dayId}
                              className="part4-grid-day-head"
                              title={`วัน${day.nameTh}`}
                            >
                              {day.shortTh}
                            </div>
                          ))}

                          {weeklyGridData.rows.map((row) => (
                            <React.Fragment key={row.hour}>
                              <div className="part4-grid-time">{row.timeLabel}</div>
                              {row.cells.map((cell) => {
                                const isSelected = selectedGridCell === cell.key;
                                return (
                                  <button
                                    key={cell.key}
                                    type="button"
                                    className={`part4-grid-cell is-${cell.status}${
                                      isSelected ? ' is-selected' : ''
                                    }`}
                                    title={cell.tooltip}
                                    aria-label={cell.tooltip}
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                      setSelectedGridCell((prev) =>
                                        prev === cell.key ? null : cell.key
                                      )
                                    }
                                  >
                                    {cell.status === 'conflict'
                                      ? 'ชน'
                                      : cell.status === 'shared'
                                        ? 'ตรง'
                                        : cell.status === 'my-busy'
                                          ? 'เรา'
                                          : cell.status === 'friend-busy'
                                            ? 'เพื่อน'
                                            : ''}
                                  </button>
                                );
                              })}
                            </React.Fragment>
                          ))}
                        </div>

                        <div className="part4-grid-detail" role="status" aria-live="polite">
                          {activeGridCell ? (
                            <>
                              <span
                                className={`part4-grid-detail-tag is-${activeGridCell.status}`}
                              >
                                {activeGridCell.statusLabel}
                              </span>
                              <span className="part4-grid-detail-text">
                                วัน{activeGridCell.dayNameTh} {activeGridCell.rangeLabel} ·{' '}
                                {activeGridCell.detailText}
                              </span>
                            </>
                          ) : (
                            <span className="part4-muted-hint">
                              ชี้หรือแตะช่องในตารางเพื่อดูรายละเอียดวิชาและเวลา
                            </span>
                          )}
                        </div>
                      </>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {(activeTab === 'json' || (splitShareMode && popoverMode === 'share')) && (
            <div className="part4-tab-body">
              <div className="part4-segment-bar" role="tablist" aria-label="โหมดแชร์และสำรองไฟล์">
                <button
                  type="button"
                  role="tab"
                  aria-selected={backupSubTab === 'share'}
                  className={`part4-segment-btn${backupSubTab === 'share' ? ' is-active' : ''}`}
                  onClick={() => {
                    setBackupSubTab('share');
                    clearMessages();
                  }}
                >
                  แชร์ลิงก์ &amp; QR
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={backupSubTab === 'json'}
                  className={`part4-segment-btn${backupSubTab === 'json' ? ' is-active' : ''}`}
                  onClick={() => {
                    setBackupSubTab('json');
                    clearMessages();
                  }}
                >
                  สำรองไฟล์ JSON
                </button>
              </div>

              {backupSubTab === 'share' && (
                <div className="part4-json-card">
                  <div className="part4-share-header">
                    <div className="part4-section-label">แชร์แผนให้เพื่อน (ลิงก์ &amp; QR Code)</div>
                    <select
                      className="part4-select part4-share-plan-select"
                      value={sharePlanId}
                      onChange={(e) => {
                        setSharePlanId(e.target.value);
                        setCopiedLink(false);
                      }}
                      aria-label="เลือกแผนสำหรับแชร์ลิงก์และ QR Code"
                    >
                      {planIds.map((id) => (
                        <option key={id} value={id}>
                          {getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                        </option>
                      ))}
                    </select>
                  </div>

                  {(plans[sharePlanId]?.courses?.length ?? 0) === 0 ? (
                    <div className="part4-share-empty">
                      <span>แผนนี้ยังไม่มีรายวิชา กรุณาเลือกวิชาอย่างน้อย 1 วิชาก่อนแชร์</span>
                      <button type="button" className="part4-btn-sm" disabled>
                        คัดลอกลิงก์
                      </button>
                    </div>
                  ) : (
                    <>
                      {!shareResult.ok ? (
                        <div className="part4-share-empty">
                          <span>{shareResult.error}</span>
                          <button type="button" className="part4-btn-sm" disabled>
                            คัดลอกลิงก์
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="part4-share-url-row">
                            <input
                              type="text"
                              className="part4-input part4-share-url-input"
                              value={shareResult.url}
                              readOnly
                              onClick={(e) => e.currentTarget.select()}
                              onFocus={(e) => e.target.select()}
                              aria-label="ลิงก์แชร์แผนตารางเรียน"
                            />
                            <button
                              type="button"
                              className={`part4-btn-sm${copiedLink ? ' is-copied' : ' is-primary'}`}
                              onClick={handleCopyShareLink}
                              aria-live="polite"
                            >
                              {copiedLink ? 'คัดลอกแล้ว ✓' : 'คัดลอกลิงก์'}
                            </button>
                          </div>

                          {qrResult?.ok ? (
                            <>
                              <div className="part4-qr-box">
                                <div className="part4-qr-frame">
                                  <svg
                                    className="part4-qr-svg"
                                    viewBox={`0 0 ${qrResult.viewBoxSize} ${qrResult.viewBoxSize}`}
                                    shapeRendering="crispEdges"
                                    role="img"
                                    aria-label={`QR Code สำหรับแชร์แผน ${sharePlanId}`}
                                  >
                                    <rect
                                      width={qrResult.viewBoxSize}
                                      height={qrResult.viewBoxSize}
                                      fill="#ffffff"
                                    />
                                    <path d={qrResult.pathD} fill="#000000" />
                                  </svg>
                                </div>
                                <div className="part4-qr-caption">
                                  <strong>สแกน QR Code หรือส่งลิงก์ให้เพื่อน</strong>
                                  <span>เปิดลิงก์แล้วสามารถเลือกบันทึกลงแผน A / B / C ได้ทันที</span>
                                </div>
                              </div>
                              {qrResult.isDense && (
                                <div className="part4-qr-dense-warn" role="note">
                                  <span>
                                    ลิงก์ค่อนข้างยาว ทำให้จุด QR Code ถี่ขึ้น — หากกล้องสแกนติดยาก
                                    แนะนำให้ส่งออกไฟล์{' '}
                                  </span>
                                  <button
                                    type="button"
                                    className="part4-inline-link-btn"
                                    onClick={() => {
                                      setBackupSubTab('json');
                                      clearMessages();
                                    }}
                                  >
                                    .json แทน
                                  </button>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="part4-qr-dense-warn" role="note">
                              <span>{qrResult?.error || 'ไม่สามารถสร้าง QR Code ได้'} — แนะนำให้ </span>
                              <button
                                type="button"
                                className="part4-inline-link-btn"
                                onClick={() => {
                                  setBackupSubTab('json');
                                  clearMessages();
                                }}
                              >
                                ส่งออกไฟล์ .json แทน
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {isLocalDev && (
                        <div className="part4-share-host-wrap">
                          <button
                            type="button"
                            className={`part4-share-host-toggle${
                              isShareHostOpen || !shareResult.ok ? ' is-open' : ''
                            }`}
                            aria-expanded={isShareHostOpen || !shareResult.ok}
                            onClick={() => setIsShareHostOpen((prev) => !prev)}
                          >
                            <span>ตั้งค่า Host / Base URL สำหรับแชร์</span>
                            <span className="part4-collapse-chevron" aria-hidden="true">
                              {isShareHostOpen || !shareResult.ok ? '▴' : '▾'}
                            </span>
                          </button>

                          {(isShareHostOpen || !shareResult.ok) && (
                            <div className="part4-share-base-box">
                              <div className="part4-share-base-row">
                                <input
                                  id="part4ShareBaseUrl"
                                  type="text"
                                  className="part4-input part4-share-url-input"
                                  value={shareBaseUrl}
                                  onChange={(e) => {
                                    const nextValue = e.target.value;
                                    setShareBaseUrl(nextValue);
                                    saveShareBaseUrl(nextValue);
                                    setCopiedLink(false);
                                  }}
                                  placeholder="http://192.168.1.10:5173"
                                  aria-label="Host / Base URL สำหรับแชร์"
                                />
                                <button
                                  type="button"
                                  className="part4-btn-xs"
                                  disabled={
                                    shareBaseUrl.trim().replace(/\/+$/, '') === defaultShareBaseUrl
                                  }
                                  onClick={() => {
                                    clearSavedShareBaseUrl();
                                    setShareBaseUrl(defaultShareBaseUrl);
                                    setCopiedLink(false);
                                  }}
                                >
                                  คืนค่าต้นทาง
                                </button>
                              </div>
                              <div className="part4-muted-hint">
                                หากสแกน QR ด้วยมือถือจากเครื่องอื่น ให้เปลี่ยน <code>localhost</code>{' '}
                                เป็น IP เครื่องในวงเดียวกัน (เช่น <code>http://192.168.1.x:5173</code>)
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  <div className="part4-pdpa-note" role="note">
                    หมายเหตุ PDPA: ลิงก์และ QR Code เก็บเฉพาะรหัสวิชาและ Section เท่านั้น
                    ไม่มีชื่อผู้สอนหรือข้อมูลส่วนบุคคล
                  </div>
                </div>
              )}

              {backupSubTab === 'json' && (
                <>
                  <div className="part4-json-card">
                    <div className="part4-section-label">ส่งออกแผนเป็นไฟล์ JSON</div>
                    <div className="part4-json-export-row">
                      <select
                        className="part4-select"
                        value={exportPlanId}
                        onChange={(e) => setExportPlanId(e.target.value)}
                        aria-label="เลือกแผนสำหรับส่งออก JSON"
                      >
                        {planIds.map((id) => (
                          <option key={id} value={id}>
                            {getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="part4-btn-sm is-primary"
                        onClick={handleExportJson}
                      >
                        ดาวน์โหลด .json
                      </button>
                    </div>
                  </div>

                  <div className="part4-json-card">
                    <div className="part4-section-label">นำเข้าแผนจากไฟล์ JSON</div>
                    <div className="part4-json-grid">
                      <select
                        className="part4-select"
                        value={importTargetId}
                        onChange={(e) => setImportTargetId(e.target.value)}
                        aria-label="เลือกแผนปลายทางสำหรับนำเข้า JSON"
                      >
                        {planIds.map((id) => (
                          <option key={id} value={id}>
                            ลง{getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                          </option>
                        ))}
                      </select>
                      <select
                        className="part4-select"
                        value={importMode}
                        onChange={(e) => setImportMode(e.target.value)}
                        aria-label="วิธีนำเข้าข้อมูล JSON"
                      >
                        <option value="replace">แทนที่วิชาในแผน</option>
                        <option value="merge">เพิ่มรวมกับวิชาเดิม</option>
                      </select>
                    </div>

                    <label className="part4-check-item">
                      <input
                        type="checkbox"
                        checked={applyImportedName}
                        onChange={(e) => setApplyImportedName(e.target.checked)}
                      />
                      <span>ใช้ชื่อแผนจากไฟล์ JSON (ถ้ามี)</span>
                    </label>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="part4-file-hidden"
                      onChange={handleImportFileChange}
                      aria-label="เลือกไฟล์แผน JSON"
                    />
                    <button
                      type="button"
                      className="part4-btn-sm is-primary is-full"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      เลือกไฟล์ .json เพื่อนำเข้า
                    </button>
                  </div>
                  <div className="part4-pdpa-note" role="note">
                    หมายเหตุ PDPA: ไฟล์ JSON เก็บข้อมูลรายวิชาในเครื่องของคุณเท่านั้น
                    และตัดข้อมูลส่วนบุคคล/รายชื่อผู้สอนออกอัตโนมัติ
                  </div>
                </>
              )}
            </div>
          )}

          {feedback && <div className="part4-status-note">{feedback}</div>}
          {actionError && <div className="part4-error-note">{actionError}</div>}
          {storageError && (
            <div className="part4-error-note">บันทึก localStorage ไม่สำเร็จ: {storageError}</div>
          )}
        </div>
      )}

      {(incomingShareStatus === 'loading' || incomingShare) && (
        <div
          className="part4-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleDismissSharedPlan();
            }
          }}
        >
          <div
            className="part4-modal"
            role="dialog"
            aria-modal="true"
            aria-label="รับแผนตารางเรียนที่เพื่อนแชร์"
          >
            <div className="part4-popover-header">
              <h3 className="part4-popover-title">รับแผนตารางเรียนที่เพื่อนแชร์</h3>
              <button
                type="button"
                className="part4-close-btn"
                onClick={handleDismissSharedPlan}
                aria-label="ปิดหน้าต่างรับแผนที่แชร์"
              >
                ×
              </button>
            </div>

            {incomingShareStatus === 'loading' || !incomingShare ? (
              <>
                <div className="part4-status-note" role="status" aria-live="polite">
                  กำลังโหลดข้อมูลรายวิชาจากลิงก์แชร์...
                </div>
                <div className="part4-modal-actions">
                  <button
                    type="button"
                    className="part4-btn-sm"
                    onClick={handleDismissSharedPlan}
                  >
                    ยกเลิก
                  </button>
                </div>
              </>
            ) : !incomingShare.ok ? (
              <>
                <div className="part4-receiver-error">{incomingShare.error}</div>
                <div className="part4-modal-actions">
                  {incomingShare.retryable && (
                    <button
                      type="button"
                      className="part4-btn-sm"
                      onClick={handleRetrySharedPlan}
                    >
                      ลองใหม่
                    </button>
                  )}
                  <button
                    type="button"
                    className="part4-btn-sm is-primary"
                    onClick={handleDismissSharedPlan}
                  >
                    ปิด
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="part4-receiver-summary">
                  <div className="part4-receiver-name">{incomingShare.data.planName}</div>
                  <div className="part4-receiver-stats">
                    {incomingShare.data.stats.courseCount} วิชา ·{' '}
                    {incomingShare.data.stats.totalCredits} นก.
                  </div>
                </div>

                {incomingShare.data.missingCourses.length > 0 && (
                  <div className="part4-receiver-warning">
                    <strong>
                      พบ {incomingShare.data.missingCourses.length} รายวิชาที่ไม่ตรงกับข้อมูลในระบบ
                      (ข้ามอัตโนมัติ):
                    </strong>
                    <ul>
                      {incomingShare.data.missingCourses.map((m, idx) => (
                        <li key={`${m.subjectKey}-${m.sec}-${idx}`}>
                          {m.subjectKey} (Sec {m.sec}) — {m.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="part4-receiver-list" aria-label="รายวิชาที่เพื่อนแชร์มา">
                  {incomingShare.data.courses.map((course) => (
                    <div key={course.subjectId} className="part4-receiver-item">
                      <div className="part4-receiver-item-top">
                        <span className="part4-diff-code">{course.code}</span>
                        <span className="part4-diff-sec-pill">Sec {course.sec}</span>
                      </div>
                      <div className="part4-receiver-item-name">{course.nameTh}</div>
                      <div className="part4-diff-card-meta">
                        {course.creditNum} นก. · {formatSlotHint(course)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="part4-field">
                  <label className="part4-field-label" htmlFor="part4ReceiverTarget">
                    เลือกแผนปลายทางที่ต้องการบันทึกทับ
                  </label>
                  <select
                    id="part4ReceiverTarget"
                    className="part4-select"
                    value={receiverTargetId}
                    onChange={(e) => setReceiverTargetId(e.target.value)}
                  >
                    {planIds.map((id) => (
                      <option key={id} value={id}>
                        {getPlanLabel(id)} ({plans[id].courses.length} วิชา)
                      </option>
                    ))}
                  </select>
                </div>

                <label className="part4-check-item">
                  <input
                    type="checkbox"
                    checked={applySharedName}
                    onChange={(e) => setApplySharedName(e.target.checked)}
                  />
                  <span>ใช้ชื่อแผนที่เพื่อนแชร์มาด้วย</span>
                </label>

                <div className="part4-modal-actions">
                  <button
                    type="button"
                    className="part4-btn-sm"
                    onClick={handleDismissSharedPlan}
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    className="part4-btn-sm is-primary"
                    onClick={handleSaveSharedPlan}
                  >
                    บันทึกทับแผนที่เลือก
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
