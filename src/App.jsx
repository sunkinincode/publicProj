import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadCampusCatalog, loadCatalogManifest } from './data/catalogLoader';
import { AutoSchedulerModal } from './modules/part3-timetable/AutoSchedulerModal';
import './modules/part3-timetable/timetable.css';
import { FigmaTopbar } from './modules/part1-ui/TopbarExtras';
import { MobileSearchView, SearchBar } from './modules/part1-ui/SearchBar';
import { FigmaTimetable, MobileTimetableView } from './modules/part1-ui/FigmaTimetable';
import { MobileShareView } from './modules/part1-ui/SharePanel';
import {
  MobileBottomNav,
  MobileSettingsView,
  ThemePanelSlot,
} from './modules/part1-ui/ThemePanelSlot';
import { usePart1Theme } from './modules/part1-ui/usePart1Theme';
import {
  FIGMA_DEMO_COLORS_LIGHT,
  FIGMA_DEMO_ENROLLED,
  FIGMA_DEMO_SUBJECTS,
  decodeScheduleShareHash,
} from './modules/part1-ui/sampleCourses';
import { PlanShareSlot } from './modules/part4-plan-share/PlanShareSlot';
import { DEFAULT_PLAN_NAMES, getCoursesSignature } from './modules/part4-plan-share/planStore';

const PLANS_STORAGE_KEY = 'psu-schedule-part1-plans-v1';

function loadInitialPlanState() {
  const emptyState = { activePlan: 'A', plans: { A: [], B: [], C: [] } };
  try {
    let base = emptyState;
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.plans) {
        base = {
          activePlan: ['A', 'B', 'C'].includes(parsed.activePlan) ? parsed.activePlan : 'A',
          plans: {
            A: Array.isArray(parsed.plans.A) ? parsed.plans.A : [],
            B: Array.isArray(parsed.plans.B) ? parsed.plans.B : [],
            C: Array.isArray(parsed.plans.C) ? parsed.plans.C : [],
          },
        };
      }
    }

    if (window.location.hash) {
      const shared = decodeScheduleShareHash(window.location.hash);
      if (shared) {
        return {
          activePlan: shared.planId,
          plans: {
            ...base.plans,
            [shared.planId]: shared.courses,
          },
        };
      }
    }

    return base;
  } catch {
    return emptyState;
  }
}

export default function App() {
  const { mobileTab, setCourseColorsBulk } = usePart1Theme();

  const [manifest, setManifest] = useState(null);
  const [semesterId, setSemesterId] = useState('2569-2');
  const [campusCode, setCampusCode] = useState('01');
  const [subjects, setSubjects] = useState([]);
  const [knownSubjectsById, setKnownSubjectsById] = useState(() => new Map());
  const [customSubjects, setCustomSubjects] = useState([]);
  const [loadingCampus, setLoadingCampus] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isSchedulerOpen, setIsSchedulerOpen] = useState(false);
  const [part4OpenRequest, setPart4OpenRequest] = useState(null);
  const hydratedCampusFilesRef = useRef(new Set());

  const [planState, setPlanState] = useState(loadInitialPlanState);
  const [planNames, setPlanNames] = useState(DEFAULT_PLAN_NAMES);

  useEffect(() => {
    try {
      window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(planState));
    } catch {
      // ignore storage quota errors
    }
  }, [planState]);

  useEffect(() => {
    let cancelled = false;

    async function loadActiveCatalog() {
      setLoadingCampus(true);
      setLoadError(null);
      try {
        const mf = manifest || (await loadCatalogManifest());
        if (cancelled) return;
        if (!manifest) {
          setManifest(mf);
        }

        const activeSem =
          mf.semesters.find((s) => s.id === semesterId) ||
          mf.semesters.find((s) => s.id === mf.defaultSemester) ||
          mf.semesters[0];

        const activeCampus =
          activeSem?.campuses.find((c) => c.code === campusCode) ||
          activeSem?.campuses.find((c) => c.code === mf.defaultCampus) ||
          activeSem?.campuses[0];

        if (!activeCampus) {
          setSubjects([]);
          return;
        }

        const payload = await loadCampusCatalog(activeCampus.file);
        if (cancelled) return;

        const nextSubjects = Array.isArray(payload.subjects) ? payload.subjects : [];
        setSubjects(nextSubjects);
        setKnownSubjectsById((prev) => {
          const next = new Map(prev);
          for (const subj of nextSubjects) {
            next.set(subj.id, subj);
          }
          return next;
        });
      } catch (err) {
        if (!cancelled) {
          setLoadError(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลรายวิชา');
        }
      } finally {
        if (!cancelled) {
          setLoadingCampus(false);
        }
      }
    }

    loadActiveCatalog();
    return () => {
      cancelled = true;
    };
  }, [manifest, semesterId, campusCode, reloadTick]);

  const activePlan = planState.activePlan;
  const enrolledCourses = planState.plans[activePlan] || [];

  useEffect(() => {
    if (!manifest || loadingCampus || enrolledCourses.length === 0) {
      return;
    }

    const skippedIds = new Set();
    for (const demoSubj of FIGMA_DEMO_SUBJECTS) {
      if (demoSubj?.id) skippedIds.add(demoSubj.id);
    }
    for (const customSubj of customSubjects) {
      if (customSubj?.id) skippedIds.add(customSubj.id);
    }

    const missingCourses = enrolledCourses.filter(
      (course) =>
        course?.subjectId &&
        !skippedIds.has(course.subjectId) &&
        !knownSubjectsById.has(course.subjectId)
    );
    if (missingCourses.length === 0) {
      return;
    }

    const activeSem =
      manifest.semesters?.find((s) => s.id === semesterId) ||
      manifest.semesters?.find((s) => s.id === manifest.defaultSemester) ||
      manifest.semesters?.[0];
    if (!activeSem || !Array.isArray(activeSem.campuses) || activeSem.campuses.length === 0) {
      return;
    }

    const hintedCodes = new Set();
    let hasMissingCampusHint = false;
    for (const course of missingCourses) {
      const cCode = typeof course.campusCode === 'string' ? course.campusCode.trim() : '';
      if (cCode && cCode !== campusCode) {
        hintedCodes.add(cCode);
      } else if (!cCode) {
        hasMissingCampusHint = true;
      }
    }

    const targetCampuses = activeSem.campuses.filter((campus) => {
      if (!campus?.file || hydratedCampusFilesRef.current.has(campus.file)) {
        return false;
      }
      if (campus.code === campusCode) {
        return false;
      }
      return hasMissingCampusHint || hintedCodes.has(campus.code);
    });

    if (targetCampuses.length === 0) {
      return;
    }

    let cancelled = false;
    Promise.allSettled(targetCampuses.map((campus) => loadCampusCatalog(campus.file))).then(
      (settled) => {
        if (cancelled) {
          return;
        }
        const collected = [];
        settled.forEach((entry, idx) => {
          if (entry.status !== 'fulfilled') {
            return;
          }
          hydratedCampusFilesRef.current.add(targetCampuses[idx].file);
          if (Array.isArray(entry.value?.subjects)) {
            collected.push(...entry.value.subjects);
          }
        });
        if (collected.length > 0) {
          setKnownSubjectsById((prev) => {
            let next = null;
            for (const subj of collected) {
              if (subj && typeof subj.id === 'string' && subj.id && !prev.has(subj.id)) {
                if (!next) {
                  next = new Map(prev);
                }
                next.set(subj.id, subj);
              }
            }
            return next || prev;
          });
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [manifest, semesterId, campusCode, loadingCampus, enrolledCourses, knownSubjectsById, customSubjects]);

  const setEnrolledCourses = useCallback((updater) => {
    setPlanState((prev) => {
      const current = prev.plans[prev.activePlan] || [];
      const nextList = typeof updater === 'function' ? updater(current) : updater;
      return {
        ...prev,
        plans: {
          ...prev.plans,
          [prev.activePlan]: Array.isArray(nextList) ? nextList : [],
        },
      };
    });
  }, []);

  const handleSelectPlan = useCallback((planId) => {
    if (!['A', 'B', 'C'].includes(planId)) return;
    setPlanState((prev) => ({
      ...prev,
      activePlan: planId,
    }));
  }, []);

  const handleSyncPlansState = useCallback((nextSynced) => {
    if (!nextSynced || !['A', 'B', 'C'].includes(nextSynced.activePlan)) return;
    if (nextSynced.planNames) {
      setPlanNames((prev) => {
        const nextA = nextSynced.planNames.A || DEFAULT_PLAN_NAMES.A;
        const nextB = nextSynced.planNames.B || DEFAULT_PLAN_NAMES.B;
        const nextC = nextSynced.planNames.C || DEFAULT_PLAN_NAMES.C;
        if (prev.A === nextA && prev.B === nextB && prev.C === nextC) {
          return prev;
        }
        return { A: nextA, B: nextB, C: nextC };
      });
    }
    setPlanState((prev) => {
      const rawA = Array.isArray(nextSynced.plans?.A) ? nextSynced.plans.A : [];
      const rawB = Array.isArray(nextSynced.plans?.B) ? nextSynced.plans.B : [];
      const rawC = Array.isArray(nextSynced.plans?.C) ? nextSynced.plans.C : [];
      const sameA = getCoursesSignature(prev.plans.A) === getCoursesSignature(rawA);
      const sameB = getCoursesSignature(prev.plans.B) === getCoursesSignature(rawB);
      const sameC = getCoursesSignature(prev.plans.C) === getCoursesSignature(rawC);
      if (prev.activePlan === nextSynced.activePlan && sameA && sameB && sameC) {
        return prev;
      }
      return {
        activePlan: nextSynced.activePlan,
        plans: {
          A: sameA ? prev.plans.A : rawA,
          B: sameB ? prev.plans.B : rawB,
          C: sameC ? prev.plans.C : rawC,
        },
      };
    });
  }, []);

  const timetableSubjects = useMemo(() => {
    const merged = new Map(subjects.map((s) => [s.id, s]));
    for (const demoSubj of FIGMA_DEMO_SUBJECTS) {
      if (!merged.has(demoSubj.id)) merged.set(demoSubj.id, demoSubj);
    }
    for (const customSubj of customSubjects) {
      merged.set(customSubj.id, customSubj);
    }
    for (const enrolled of enrolledCourses) {
      if (!merged.has(enrolled.subjectId)) {
        const known = knownSubjectsById.get(enrolled.subjectId);
        if (known) merged.set(known.id, known);
      }
    }
    return Array.from(merged.values());
  }, [subjects, customSubjects, enrolledCourses, knownSubjectsById]);

  const handleToggleCourseSec = useCallback(
    (subject, section) => {
      setEnrolledCourses((prev) => {
        const existing = prev.find((item) => item.subjectId === subject.id);
        if (existing && existing.sec === section.sec) {
          return prev.filter((item) => item.subjectId !== subject.id);
        }

        const nextCourse = {
          subjectId: subject.id,
          code: subject.code,
          nameTh: subject.nameTh,
          nameEn: subject.nameEn,
          creditNum: subject.creditNum,
          campus: subject.campus,
          campusCode: subject.campusCode,
          prerequisites: subject.prerequisites,
          sec: section.sec,
          section,
        };

        if (existing) {
          return prev.map((item) => (item.subjectId === subject.id ? nextCourse : item));
        }
        return [...prev, nextCourse];
      });
    },
    [setEnrolledCourses]
  );

  const handleRegisterKnownSubjects = useCallback((subjectList) => {
    if (!Array.isArray(subjectList) || subjectList.length === 0) {
      return;
    }
    setKnownSubjectsById((prev) => {
      let next = null;
      for (const subj of subjectList) {
        if (subj && typeof subj.id === 'string' && subj.id && !prev.has(subj.id)) {
          if (!next) {
            next = new Map(prev);
          }
          next.set(subj.id, subj);
        }
      }
      return next || prev;
    });
  }, []);

  const handleRetryCatalog = useCallback(() => {
    setLoadError(null);
    setLoadingCampus(true);
    setReloadTick((n) => n + 1);
  }, []);

  const handleOpenPart4Share = useCallback(() => {
    setPart4OpenRequest((prev) => ({
      nonce: Math.max(Date.now(), (prev?.nonce || 0) + 1),
      mode: 'share',
      tab: 'json',
    }));
  }, []);

  const handleRemoveCourse = useCallback(
    (subjectId) => {
      setEnrolledCourses((prev) => prev.filter((item) => item.subjectId !== subjectId));
    },
    [setEnrolledCourses]
  );

  const handleClearSchedule = useCallback(() => {
    setEnrolledCourses([]);
  }, [setEnrolledCourses]);

  const handleLoadSampleCourses = useCallback(() => {
    setCourseColorsBulk(FIGMA_DEMO_COLORS_LIGHT);
    setEnrolledCourses(FIGMA_DEMO_ENROLLED);
  }, [setCourseColorsBulk, setEnrolledCourses]);

  const handleAddManualCourse = useCallback(
    (course) => {
      if (!course) return;
      setCustomSubjects((prev) => [
        ...prev,
        {
          id: course.subjectId,
          code: course.code,
          nameTh: course.nameTh,
          nameEn: course.nameEn || '',
          creditNum: course.creditNum,
          campus: course.campus,
          prerequisites: [],
          sections: [course.section],
        },
      ]);
      setEnrolledCourses((prev) => [...prev, course]);
    },
    [setEnrolledCourses]
  );

  const activeSemester = useMemo(() => {
    const semesters = manifest?.semesters || [];
    return semesters.find((s) => s.id === semesterId) || semesters[0] || null;
  }, [manifest, semesterId]);

  const activeCampus = useMemo(() => {
    const campuses = activeSemester?.campuses || [];
    return campuses.find((c) => c.code === campusCode) || campuses[0] || null;
  }, [activeSemester, campusCode]);

  const semesterLabel = activeSemester?.label || '2/2569';
  const campusShortName = activeCampus?.shortName || 'หาดใหญ่';

  return (
    <div className="m1-app-shell">
      <FigmaTopbar
        activePlan={activePlan}
        plans={planState.plans}
        planNames={planNames}
        onSelectPlan={handleSelectPlan}
        enrolledCourses={enrolledCourses}
        onOpenShare={handleOpenPart4Share}
        planActionsSlot={
          <PlanShareSlot
            enrolledCourses={enrolledCourses}
            onReplaceSchedule={setEnrolledCourses}
            activePlanId={activePlan}
            onSyncPlansState={handleSyncPlansState}
            showQuickTabs={false}
            splitShareMode={true}
            triggerLabel="จัดการแผน"
            externalOpenRequest={part4OpenRequest}
            subjects={timetableSubjects}
            manifest={manifest}
            semesterId={semesterId}
            campusCode={campusCode}
            loadingCampus={loadingCampus}
            catalogLoadError={loadError}
            onRetryCatalog={handleRetryCatalog}
            onRegisterKnownSubjects={handleRegisterKnownSubjects}
          />
        }
      />

      {/* หน้าจอ Desktop (1440px): Search Bar แนวนอน + Hero Timetable Card แบบแยก Swimlane รายวัน */}
      <main className="m1-desktop-main">
        <SearchBar
          subjects={subjects}
          manifest={manifest}
          semesterId={semesterId}
          campusCode={campusCode}
          loadingCampus={loadingCampus}
          loadError={loadError}
          onChangeSemester={setSemesterId}
          onChangeCampus={setCampusCode}
          onRetryLoad={() => setReloadTick((n) => n + 1)}
          enrolledCourses={enrolledCourses}
          onOpenAutoScheduler={() => setIsSchedulerOpen(true)}
        />

        <FigmaTimetable
          subjects={timetableSubjects}
          enrolledCourses={enrolledCourses}
          activePlan={activePlan}
          semesterLabel={semesterLabel}
          campusShortName={campusShortName}
          updatedAt={manifest?.updatedAt || ''}
          onToggleCourseSec={handleToggleCourseSec}
          onRemoveCourse={handleRemoveCourse}
          onClearSchedule={handleClearSchedule}
          onLoadSampleCourses={handleLoadSampleCourses}
        />
      </main>

      {/* หน้าจอ Mobile (390px): สลับ 4 แท็บตาม MobileBottomNav */}
      <main className="m1-mobile-main">
        {mobileTab === 'timetable' && (
          <MobileTimetableView
            enrolledCourses={enrolledCourses}
            activePlan={activePlan}
            onSelectPlan={handleSelectPlan}
            onClearSchedule={handleClearSchedule}
            onLoadSampleCourses={handleLoadSampleCourses}
          />
        )}

        {mobileTab === 'search' && (
          <MobileSearchView
            subjects={subjects}
            manifest={manifest}
            semesterId={semesterId}
            campusCode={campusCode}
            loadingCampus={loadingCampus}
            loadError={loadError}
            onChangeSemester={setSemesterId}
            onChangeCampus={setCampusCode}
            onRetryLoad={() => setReloadTick((n) => n + 1)}
            enrolledCourses={enrolledCourses}
            onOpenAutoScheduler={() => setIsSchedulerOpen(true)}
          />
        )}

        {mobileTab === 'share' && (
          <MobileShareView
            activePlan={activePlan}
            plans={planState.plans}
            onSelectPlan={handleSelectPlan}
            enrolledCourses={enrolledCourses}
          />
        )}

        {mobileTab === 'settings' && <MobileSettingsView />}
      </main>

      <MobileBottomNav />

      <ThemePanelSlot
        subjects={timetableSubjects}
        enrolledCourses={enrolledCourses}
        activePlan={activePlan}
        plans={planState.plans}
        onSelectPlan={handleSelectPlan}
        onToggleCourseSec={handleToggleCourseSec}
        onRemoveCourse={handleRemoveCourse}
        onAddManualCourse={handleAddManualCourse}
      />

      <AutoSchedulerModal
        isOpen={isSchedulerOpen}
        onClose={() => setIsSchedulerOpen(false)}
        subjects={timetableSubjects}
        enrolledCourses={enrolledCourses}
        onApplySchedule={setEnrolledCourses}
      />
    </div>
  );
}
