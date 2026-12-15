import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PLAN_NAMES,
  PLAN_IDS,
  PLAN_STORAGE_KEY,
  cloneCourses,
  clonePlan as clonePlanState,
  getCoursesSignature,
  getPlanStats,
  isValidPlanId,
  loadPlansState,
  mergePlanCourses,
  renamePlan as renamePlanState,
  resetPlan as resetPlanState,
  savePlansState,
  setPlanCourses,
  switchActivePlan,
} from './planStore.js';
import {
  buildExportFilename,
  buildPlanExportPayload,
  parsePlanImportJson,
  serializePlanToJson,
} from './planDiffAndJson.js';

/**
 * React hook for managing Plans A, B, and C with automatic localStorage persistence
 * and two-way synchronization with App.jsx's `enrolledCourses` state.
 *
 * @param {{
 *   enrolledCourses?: object[],
 *   onReplaceSchedule?: (nextCourses: object[]) => void,
 *   storageKey?: string
 * }} [options]
 */
export function useMultiPlan({
  enrolledCourses = [],
  onReplaceSchedule,
  externalActivePlanId = null,
  onSyncPlansState = null,
  storageKey = PLAN_STORAGE_KEY,
} = {}) {
  const [state, setState] = useState(() => {
    const loaded = loadPlansState(storageKey);
    if (isValidPlanId(externalActivePlanId) && loaded.activePlanId !== externalActivePlanId) {
      return switchActivePlan(loaded, externalActivePlanId);
    }
    return loaded;
  });
  const [storageError, setStorageError] = useState(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const didHydrateRef = useRef(false);
  const pendingPushSigRef = useRef(null);
  const externalActivePlanIdRef = useRef(externalActivePlanId);
  externalActivePlanIdRef.current = externalActivePlanId;
  const pendingInternalPlanRef = useRef(null);

  const pushScheduleToApp = useCallback(
    (nextCourses) => {
      if (typeof onReplaceSchedule !== 'function') {
        return;
      }
      const cloned = cloneCourses(nextCourses);
      pendingPushSigRef.current = getCoursesSignature(cloned);
      onReplaceSchedule(cloned);
    },
    [onReplaceSchedule]
  );

  // Sync external active plan tab selection (e.g. FigmaTopbar) into useMultiPlan
  useEffect(() => {
    if (!isValidPlanId(externalActivePlanId)) {
      return;
    }
    pendingInternalPlanRef.current = null;
    const current = stateRef.current;
    if (externalActivePlanId === current.activePlanId) {
      return;
    }
    const nextState = switchActivePlan(current, externalActivePlanId);
    if (nextState !== current) {
      stateRef.current = nextState;
      setState(nextState);
    }
  }, [externalActivePlanId]);

  // Two-way sync between App's enrolledCourses and the currently active plan
  useEffect(() => {
    const current = stateRef.current;
    const activePlan = current.plans[current.activePlanId];
    const incomingSig = getCoursesSignature(enrolledCourses);
    const activeSig = getCoursesSignature(activePlan?.courses || []);

    if (!didHydrateRef.current) {
      didHydrateRef.current = true;
      // On initial mount, preserve incoming courses if App already loaded some (e.g. #p= hash);
      // otherwise hydrate App from localStorage if the saved active plan has courses.
      if (isValidPlanId(externalActivePlanId) && enrolledCourses.length > 0) {
        if (incomingSig !== activeSig) {
          setState((prev) => setPlanCourses(prev, prev.activePlanId, enrolledCourses));
        }
        return;
      }
      if (
        enrolledCourses.length === 0 &&
        activePlan?.courses?.length > 0 &&
        typeof onReplaceSchedule === 'function'
      ) {
        pushScheduleToApp(activePlan.courses);
        return;
      }
    }

    if (pendingPushSigRef.current !== null) {
      if (incomingSig === pendingPushSigRef.current) {
        pendingPushSigRef.current = null;
        return;
      }
      if (isValidPlanId(externalActivePlanId) && externalActivePlanId === current.activePlanId) {
        pendingPushSigRef.current = null;
      } else {
        return;
      }
    }

    if (incomingSig !== activeSig) {
      setState((prev) => setPlanCourses(prev, prev.activePlanId, enrolledCourses));
    }
  }, [enrolledCourses, externalActivePlanId, onReplaceSchedule, pushScheduleToApp]);

  // Persist plans state to localStorage whenever state changes
  useEffect(() => {
    const result = savePlansState(state, storageKey);
    setStorageError(result.ok ? null : result.error);
  }, [state, storageKey]);

  // Mirror unified activePlan + A/B/C courses back to App.jsx
  useEffect(() => {
    if (typeof onSyncPlansState !== 'function') {
      return;
    }
    const extPlanId = externalActivePlanIdRef.current;
    const isStaleAgainstExternal =
      isValidPlanId(extPlanId) &&
      state.activePlanId !== extPlanId &&
      pendingInternalPlanRef.current !== state.activePlanId;
    const syncedActivePlan = isStaleAgainstExternal ? extPlanId : state.activePlanId;
    onSyncPlansState({
      activePlan: syncedActivePlan,
      plans: {
        A: cloneCourses(state.plans.A?.courses || []),
        B: cloneCourses(state.plans.B?.courses || []),
        C: cloneCourses(state.plans.C?.courses || []),
      },
      planNames: {
        A: state.plans.A?.name || DEFAULT_PLAN_NAMES.A,
        B: state.plans.B?.name || DEFAULT_PLAN_NAMES.B,
        C: state.plans.C?.name || DEFAULT_PLAN_NAMES.C,
      },
    });
  }, [state, onSyncPlansState]);

  const switchPlan = useCallback(
    (targetPlanId) => {
      const current = stateRef.current;
      const nextState = switchActivePlan(current, targetPlanId);
      if (nextState === current) {
        return;
      }
      pendingInternalPlanRef.current = targetPlanId;
      stateRef.current = nextState;
      setState(nextState);
      if (typeof onSyncPlansState === 'function') {
        const prevSig = getCoursesSignature(current.plans[current.activePlanId]?.courses || []);
        const targetSig = getCoursesSignature(nextState.plans[targetPlanId].courses);
        pendingPushSigRef.current = targetSig !== prevSig ? targetSig : null;
      } else {
        pushScheduleToApp(nextState.plans[targetPlanId].courses);
      }
    },
    [onSyncPlansState, pushScheduleToApp]
  );

  const renamePlan = useCallback((planId, nextName) => {
    setState((prev) => {
      const nextState = renamePlanState(prev, planId, nextName);
      stateRef.current = nextState;
      return nextState;
    });
  }, []);

  const resetPlan = useCallback(
    (planId, options) => {
      const current = stateRef.current;
      const nextState = resetPlanState(current, planId, options);
      if (nextState === current) {
        return;
      }
      stateRef.current = nextState;
      setState(nextState);
      if (planId === nextState.activePlanId) {
        pushScheduleToApp([]);
      }
    },
    [pushScheduleToApp]
  );

  const clonePlan = useCallback(
    (sourcePlanId, targetPlanId, options) => {
      const current = stateRef.current;
      const nextState = clonePlanState(current, sourcePlanId, targetPlanId, options);
      if (nextState === current) {
        return;
      }
      stateRef.current = nextState;
      setState(nextState);
      if (targetPlanId === nextState.activePlanId) {
        pushScheduleToApp(nextState.plans[targetPlanId].courses);
      }
    },
    [pushScheduleToApp]
  );

  const copyCoursesToPlan = useCallback(
    (sourcePlanId, targetPlanId, subjectIds, options = {}) => {
      clonePlan(sourcePlanId, targetPlanId, {
        mode: 'merge',
        overwriteExisting: true,
        ...options,
        subjectIds,
      });
    },
    [clonePlan]
  );

  const replaceActivePlanCourses = useCallback(
    (nextCourses) => {
      const current = stateRef.current;
      const nextState = setPlanCourses(current, current.activePlanId, nextCourses);
      stateRef.current = nextState;
      if (nextState !== current) {
        setState(nextState);
      }
      pushScheduleToApp(nextState.plans[nextState.activePlanId].courses);
    },
    [pushScheduleToApp]
  );

  const exportPlanJson = useCallback((planId = stateRef.current.activePlanId) => {
    if (!isValidPlanId(planId)) {
      return null;
    }
    const plan = stateRef.current.plans[planId];
    if (!plan) {
      return null;
    }
    return {
      filename: buildExportFilename(plan),
      jsonText: serializePlanToJson(plan),
      payload: buildPlanExportPayload(plan),
    };
  }, []);

  const importPlanJson = useCallback(
    (
      targetPlanId,
      rawJsonOrParsed,
      { mode = 'replace', overwriteExisting = true, applyName = false } = {}
    ) => {
      if (!isValidPlanId(targetPlanId)) {
        return { ok: false, error: 'รหัสแผนปลายทางไม่ถูกต้อง (ต้องเป็น A, B หรือ C)' };
      }

      const rawText =
        typeof rawJsonOrParsed === 'string'
          ? rawJsonOrParsed
          : rawJsonOrParsed && typeof rawJsonOrParsed === 'object'
            ? JSON.stringify(rawJsonOrParsed)
            : '';

      const parsed = parsePlanImportJson(rawText);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }

      const current = stateRef.current;
      let nextState =
        mode === 'merge'
          ? mergePlanCourses(current, targetPlanId, parsed.data.courses, { overwriteExisting })
          : setPlanCourses(current, targetPlanId, parsed.data.courses);

      const shouldRename = Boolean(applyName && parsed.data.planName);
      if (shouldRename) {
        nextState = renamePlanState(nextState, targetPlanId, parsed.data.planName);
      }

      if (nextState !== current) {
        stateRef.current = nextState;
        setState(nextState);
      }

      if (targetPlanId === nextState.activePlanId) {
        pushScheduleToApp(nextState.plans[targetPlanId].courses);
      }

      return {
        ok: true,
        planId: targetPlanId,
        courseCount: nextState.plans[targetPlanId].courses.length,
        importedCount: parsed.data.courses.length,
        appliedName: shouldRename,
        error: null,
      };
    },
    [pushScheduleToApp]
  );

  const planList = useMemo(
    () =>
      PLAN_IDS.map((id) => {
        const plan = state.plans[id];
        return {
          ...plan,
          isActive: id === state.activePlanId,
          stats: getPlanStats(plan),
        };
      }),
    [state]
  );

  const activePlan = useMemo(() => {
    const plan = state.plans[state.activePlanId];
    return {
      ...plan,
      isActive: true,
      stats: getPlanStats(plan),
    };
  }, [state]);

  return {
    planIds: PLAN_IDS,
    activePlanId: state.activePlanId,
    plans: state.plans,
    planList,
    activePlan,
    storageError,
    switchPlan,
    renamePlan,
    resetPlan,
    clonePlan,
    copyCoursesToPlan,
    replaceActivePlanCourses,
    exportPlanJson,
    importPlanJson,
  };
}
