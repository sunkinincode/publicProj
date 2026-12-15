import { useSyncExternalStore } from 'react';
import {
  DEFAULT_PREFS,
  deleteBackgroundImage,
  loadBackgroundImage,
  loadPrefs,
  saveBackgroundImage,
  savePrefs,
} from './bgStorage';
import { getWebBgPreset, normalizeHex } from './colorUtils';

const STORE_KEY = '__PSU_PART1_THEME_STORE__';
const initialPrefs = loadPrefs();

function createDefaultStoreState() {
  return {
    prefs: initialPrefs,
    bgImage: null,
    bgLoading: true,
    bgSaving: false,
    bgError: '',
    isBgModalOpen: false,
    isGuideModalOpen: !initialPrefs.guideDismissed,
    isColorPopoverOpen: false,
    activeColorCourseCode: null,
    colorPopoverAnchor: null,
    isShareModalOpen: false,
    isExamModalOpen: false,
    isManualAddModalOpen: false,
    isExportMenuOpen: false,
    isPrivacyModalOpen: false,
    detailSubject: null,
    mobileTab: 'timetable',
    mobileTimetableView: 'daily',
    mobileDay: 0,
    searchQuery: '',
  };
}

function getSharedStore() {
  const defaultState = createDefaultStoreState();
  const existing = globalThis[STORE_KEY];
  if (existing && existing.listeners instanceof Set && existing.state) {
    // ผสานค่าเริ่มต้นใหม่เสมอ เพื่อไม่ให้ฟิลด์ที่เพิ่มทีหลังหายไประหว่าง Vite HMR
    existing.state = {
      ...defaultState,
      ...existing.state,
    };
    return existing;
  }

  const created = {
    listeners: new Set(),
    state: defaultState,
    hasHydratedIdb: false,
  };
  globalThis[STORE_KEY] = created;
  return created;
}

const sharedStore = getSharedStore();

function applyDomState(state) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const theme = state.prefs.theme === 'dark' ? 'dark' : 'light';
  const preset = getWebBgPreset(state.prefs.bgPreset);
  const palette = theme === 'dark' ? preset.dark : preset.light;
  const opacityRatio = Math.min(1, Math.max(0, (Number(state.prefs.bgOpacity) || 0) / 100));

  root.dataset.theme = theme;
  root.dataset.bgPreset = preset.id;
  root.dataset.mobileTab = state.mobileTab;
  root.dataset.hasBgImage = state.bgImage?.url ? 'true' : 'false';

  root.style.setProperty('--m1-sheet-bg', palette.sheet);
  root.style.setProperty('--m1-track-bg', palette.track);
  root.style.setProperty(
    '--m1-sheet-bg-image',
    state.bgImage?.url ? `url("${state.bgImage.url}")` : 'none'
  );
  root.style.setProperty('--m1-sheet-bg-opacity', state.bgImage?.url ? String(opacityRatio) : '0');
}

function setState(updater) {
  const next =
    typeof updater === 'function'
      ? updater(sharedStore.state)
      : { ...sharedStore.state, ...updater };
  sharedStore.state = next;
  applyDomState(sharedStore.state);
  sharedStore.listeners.forEach((listener) => listener());
}

function updatePrefs(updater) {
  setState((prev) => {
    const nextPrefs =
      typeof updater === 'function' ? updater(prev.prefs) : { ...prev.prefs, ...updater };
    savePrefs(nextPrefs);
    return {
      ...prev,
      prefs: nextPrefs,
    };
  });
}

function ensureHydrated() {
  if (sharedStore.hasHydratedIdb || typeof window === 'undefined') return;
  sharedStore.hasHydratedIdb = true;
  loadBackgroundImage()
    .then((loaded) => {
      setState((prev) => {
        if (prev.bgImage?.url && prev.bgImage.url !== loaded?.url) {
          URL.revokeObjectURL(prev.bgImage.url);
        }
        return {
          ...prev,
          bgImage: loaded,
          bgLoading: false,
        };
      });
    })
    .catch(() => {
      setState((prev) => ({
        ...prev,
        bgLoading: false,
      }));
    });
}

if (typeof document !== 'undefined') {
  applyDomState(sharedStore.state);
}

const CLOSED_MODALS = {
  isBgModalOpen: false,
  isGuideModalOpen: false,
  isColorPopoverOpen: false,
  isShareModalOpen: false,
  isExamModalOpen: false,
  isManualAddModalOpen: false,
  isExportMenuOpen: false,
  isPrivacyModalOpen: false,
  detailSubject: null,
};

const actions = {
  setTheme(mode) {
    const nextTheme = mode === 'dark' ? 'dark' : 'light';
    updatePrefs({ theme: nextTheme });
  },

  toggleTheme() {
    updatePrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  },

  setBgPreset(presetId) {
    const valid = getWebBgPreset(presetId);
    updatePrefs({ bgPreset: valid.id });
  },

  setBgOpacity(percent) {
    const parsed = Number(percent);
    const clamped = Number.isFinite(parsed)
      ? Math.min(100, Math.max(0, Math.round(parsed)))
      : DEFAULT_PREFS.bgOpacity;
    updatePrefs({ bgOpacity: clamped });
  },

  async uploadBgImage(file) {
    if (!file) return false;
    setState((prev) => ({
      ...prev,
      bgSaving: true,
      bgError: '',
    }));

    try {
      const saved = await saveBackgroundImage(file);
      setState((prev) => {
        if (prev.bgImage?.url && prev.bgImage.url !== saved.url) {
          URL.revokeObjectURL(prev.bgImage.url);
        }
        return {
          ...prev,
          bgImage: saved,
          bgLoading: false,
          bgSaving: false,
          bgError: '',
        };
      });
      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        bgSaving: false,
        bgError: err?.message || 'ไม่สามารถบันทึกรูปภาพพื้นหลังได้',
      }));
      return false;
    }
  },

  async removeBgImage() {
    await deleteBackgroundImage();
    setState((prev) => {
      if (prev.bgImage?.url) {
        URL.revokeObjectURL(prev.bgImage.url);
      }
      return {
        ...prev,
        bgImage: null,
        bgError: '',
      };
    });
  },

  async resetBackground() {
    await deleteBackgroundImage();
    setState((prev) => {
      if (prev.bgImage?.url) {
        URL.revokeObjectURL(prev.bgImage.url);
      }
      const nextPrefs = {
        ...prev.prefs,
        bgPreset: DEFAULT_PREFS.bgPreset,
        bgOpacity: DEFAULT_PREFS.bgOpacity,
      };
      savePrefs(nextPrefs);
      return {
        ...prev,
        prefs: nextPrefs,
        bgImage: null,
        bgError: '',
      };
    });
  },

  setCourseColor(courseCode, hex) {
    const norm = normalizeHex(hex);
    if (!courseCode || !norm) return;
    updatePrefs((prev) => ({
      ...prev,
      courseColors: {
        ...prev.courseColors,
        [courseCode]: norm,
      },
    }));
  },

  setCourseColorsBulk(colorMap) {
    if (!colorMap || typeof colorMap !== 'object') return;
    updatePrefs((prev) => {
      const nextMap = { ...prev.courseColors };
      for (const [code, hex] of Object.entries(colorMap)) {
        const norm = normalizeHex(hex);
        if (code && norm) nextMap[code] = norm;
      }
      return {
        ...prev,
        courseColors: nextMap,
      };
    });
  },

  resetCourseColor(courseCode) {
    if (!courseCode) return;
    updatePrefs((prev) => {
      const nextMap = { ...prev.courseColors };
      delete nextMap[courseCode];
      return {
        ...prev,
        courseColors: nextMap,
      };
    });
  },

  resetAllCourseColors() {
    updatePrefs({ courseColors: {} });
  },

  openBgModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isBgModalOpen: true,
      bgError: '',
    }));
  },

  closeBgModal() {
    setState((prev) => ({
      ...prev,
      isBgModalOpen: false,
      bgError: '',
    }));
  },

  openGuideModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isGuideModalOpen: true,
    }));
  },

  closeGuideModal(dismissFuture) {
    setState((prev) => {
      let nextPrefs = prev.prefs;
      if (typeof dismissFuture === 'boolean') {
        nextPrefs = {
          ...prev.prefs,
          guideDismissed: dismissFuture,
        };
        savePrefs(nextPrefs);
      }
      return {
        ...prev,
        prefs: nextPrefs,
        isGuideModalOpen: false,
      };
    });
  },

  openColorPopover(courseCode = null, anchorRect = null) {
    const safeAnchor = anchorRect
      ? {
          top: Number(anchorRect.top) || 0,
          left: Number(anchorRect.left) || 0,
          right: Number(anchorRect.right) || 0,
          bottom: Number(anchorRect.bottom) || 0,
          width: Number(anchorRect.width) || 0,
          height: Number(anchorRect.height) || 0,
        }
      : null;

    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isColorPopoverOpen: true,
      activeColorCourseCode: courseCode || prev.activeColorCourseCode,
      colorPopoverAnchor: safeAnchor,
    }));
  },

  closeColorPopover() {
    setState((prev) => ({
      ...prev,
      isColorPopoverOpen: false,
      colorPopoverAnchor: null,
    }));
  },

  setActiveColorCourseCode(courseCode) {
    setState((prev) => ({
      ...prev,
      activeColorCourseCode: courseCode || null,
    }));
  },

  openShareModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isShareModalOpen: true,
    }));
  },

  closeShareModal() {
    setState((prev) => ({
      ...prev,
      isShareModalOpen: false,
    }));
  },

  openExamModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isExamModalOpen: true,
    }));
  },

  closeExamModal() {
    setState((prev) => ({
      ...prev,
      isExamModalOpen: false,
    }));
  },

  openManualAddModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isManualAddModalOpen: true,
    }));
  },

  closeManualAddModal() {
    setState((prev) => ({
      ...prev,
      isManualAddModalOpen: false,
    }));
  },

  openCourseDetail(subject) {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      detailSubject: subject || null,
    }));
  },

  closeCourseDetail() {
    setState((prev) => ({
      ...prev,
      detailSubject: null,
    }));
  },

  setSearchQuery(value) {
    setState((prev) => ({
      ...prev,
      searchQuery: typeof value === 'string' ? value : '',
    }));
  },

  openPrivacyModal() {
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      isPrivacyModalOpen: true,
    }));
  },

  closePrivacyModal() {
    setState((prev) => ({
      ...prev,
      isPrivacyModalOpen: false,
    }));
  },

  setExportMenuOpen(open) {
    setState((prev) => ({
      ...prev,
      ...(open ? CLOSED_MODALS : {}),
      isExportMenuOpen: Boolean(open),
    }));
  },

  toggleExportMenu() {
    setState((prev) => {
      const next = !prev.isExportMenuOpen;
      return {
        ...prev,
        ...(next ? CLOSED_MODALS : {}),
        isExportMenuOpen: next,
      };
    });
  },

  setMobileTab(tab) {
    const allowed = ['timetable', 'search', 'share', 'settings'];
    const safeTab = allowed.includes(tab) ? tab : 'timetable';
    setState((prev) => ({
      ...prev,
      ...CLOSED_MODALS,
      mobileTab: safeTab,
    }));
  },

  setMobileTimetableView(view) {
    setState((prev) => ({
      ...prev,
      mobileTimetableView: view === 'weekly' ? 'weekly' : 'daily',
    }));
  },

  setMobileDay(dayIdx) {
    const num = Number(dayIdx);
    const safeDay = Number.isInteger(num) && num >= 0 && num <= 4 ? num : 0;
    setState((prev) => ({
      ...prev,
      mobileDay: safeDay,
    }));
  },
};

function subscribe(listener) {
  ensureHydrated();
  sharedStore.listeners.add(listener);
  return () => sharedStore.listeners.delete(listener);
}

function getSnapshot() {
  return sharedStore.state;
}

export function usePart1Theme() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...snapshot,
    theme: snapshot.prefs.theme,
    bgPreset: snapshot.prefs.bgPreset,
    bgOpacity: snapshot.prefs.bgOpacity,
    courseColors: snapshot.prefs.courseColors,
    guideDismissed: snapshot.prefs.guideDismissed,
    ...actions,
  };
}
