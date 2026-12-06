import { useSyncExternalStore } from 'react';
import {
  clearBackgroundImage,
  loadBackgroundImage,
  saveBackgroundImage,
} from './backgroundDb';

const STORAGE_KEYS = {
  themeMode: 'psu_part1_theme',
  accentId: 'psu_part1_accent',
  bgPresetId: 'psu_part1_bg_preset',
  bgOpacity: 'psu_part1_bg_opacity',
  hideGuide: 'psu_part1_hide_guide',
};

export const BG_PRESETS = [
  {
    id: 'default',
    label: 'ค่าเริ่มต้น',
    light: '#ffffff',
    lightPage: '#f7f7f8',
    dark: '#232323',
    darkPage: '#191919',
  },
  {
    id: 'sky',
    label: 'ฟ้าอ่อน',
    light: '#eaf3fc',
    lightPage: '#eaf3fc',
    dark: '#1e2833',
    darkPage: '#1e2833',
  },
  {
    id: 'sage',
    label: 'เขียวเสจ',
    light: '#ebf7f1',
    lightPage: '#ebf7f1',
    dark: '#1e2b24',
    darkPage: '#1e2b24',
  },
  {
    id: 'cream',
    label: 'ครีมอุ่น',
    light: '#fbf5e9',
    lightPage: '#fbf5e9',
    dark: '#2b261e',
    darkPage: '#2b261e',
  },
  {
    id: 'lavender',
    label: 'ม่วงอ่อน',
    light: '#f3eef9',
    lightPage: '#f3eef9',
    dark: '#26212f',
    darkPage: '#26212f',
  },
];

export const ACCENT_THEMES = [
  {
    id: 'psu-blue',
    label: 'ฟ้า ม.อ.',
    swatchLight: '#1b4d7e',
    swatchDark: '#4f75a0',
  },
  {
    id: 'mint',
    label: 'เขียวมิ้นต์',
    swatchLight: '#0f766e',
    swatchDark: '#3b9e95',
  },
  {
    id: 'violet',
    label: 'ม่วงอ่อน',
    swatchLight: '#5b4b8a',
    swatchDark: '#8978b8',
  },
];

const VALID_THEME_MODES = new Set(['light', 'dark']);
const VALID_ACCENT_IDS = new Set(ACCENT_THEMES.map((item) => item.id));
const VALID_BG_PRESETS = new Set(BG_PRESETS.map((item) => item.id));

function readStorage(key, fallback = null) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const val = window.localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    if (value === null || value === undefined || value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(value));
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

function clampOpacity(rawValue, fallback = 35) {
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function createInitialState() {
  const savedTheme = readStorage(STORAGE_KEYS.themeMode, 'light');
  const savedAccent = readStorage(STORAGE_KEYS.accentId, 'psu-blue');
  const savedPreset = readStorage(STORAGE_KEYS.bgPresetId, 'default');
  const savedOpacity = readStorage(STORAGE_KEYS.bgOpacity, '35');
  const hideGuide = readStorage(STORAGE_KEYS.hideGuide, '') === '1';

  return {
    themeMode: VALID_THEME_MODES.has(savedTheme) ? savedTheme : 'light',
    accentId: VALID_ACCENT_IDS.has(savedAccent) ? savedAccent : 'psu-blue',
    bgPresetId: VALID_BG_PRESETS.has(savedPreset) ? savedPreset : 'default',
    bgOpacity: clampOpacity(savedOpacity, 35),
    bgImageUrl: null,
    bgImageMeta: null, // { name, type, size, updatedAt }
    bgLoading: false,
    bgError: '',
    bgPanelOpen: false,
    guideOpen: !hideGuide,
    privacyOpen: false,
    hideGuideOnVisit: hideGuide,
    mobileTab: 'timetable', // 'timetable' | 'search'
  };
}

let state = createInitialState();
let hydrationStarted = false;
const listeners = new Set();

function syncDocumentAttributes(current) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = current.themeMode;
  root.dataset.accent = current.accentId;
  root.dataset.bgPreset = current.bgPresetId;
  root.dataset.hasBgImage = current.bgImageUrl ? 'true' : 'false';
  root.dataset.mobileTab = current.mobileTab;
  root.style.colorScheme = current.themeMode;
  root.style.setProperty(
    '--p1-bg-image',
    current.bgImageUrl ? `url("${current.bgImageUrl}")` : 'none'
  );
  root.style.setProperty(
    '--p1-bg-image-opacity',
    String((current.bgOpacity / 100).toFixed(2))
  );
}

syncDocumentAttributes(state);

function setState(patch) {
  const next = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
  state = next;
  syncDocumentAttributes(state);
  listeners.forEach((listener) => listener());
}

function revokeObjectUrlIfNeeded(url) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke errors
    }
  }
}

export function initBackgroundHydration() {
  if (hydrationStarted || typeof window === 'undefined') {
    return;
  }
  hydrationStarted = true;

  loadBackgroundImage().then((record) => {
    if (!record || !record.blob) {
      return;
    }
    try {
      const objectUrl = URL.createObjectURL(record.blob);
      setState((prev) => {
        if (prev.bgImageUrl && prev.bgImageUrl !== objectUrl) {
          revokeObjectUrlIfNeeded(prev.bgImageUrl);
        }
        return {
          ...prev,
          bgImageUrl: objectUrl,
          bgImageMeta: {
            name: record.name || 'background-image',
            type: record.type || record.blob.type || 'image/png',
            size: Number(record.size || record.blob.size || 0),
            updatedAt: Number(record.updatedAt || Date.now()),
          },
          bgError: '',
        };
      });
    } catch {
      // ignore object URL creation errors
    }
  });
}

export function toggleThemeMode() {
  const nextMode = state.themeMode === 'dark' ? 'light' : 'dark';
  writeStorage(STORAGE_KEYS.themeMode, nextMode);
  setState({ themeMode: nextMode });
}

export function setThemeMode(mode) {
  const safeMode = VALID_THEME_MODES.has(mode) ? mode : 'light';
  writeStorage(STORAGE_KEYS.themeMode, safeMode);
  setState({ themeMode: safeMode });
}

export function setAccentId(accentId) {
  const safeAccent = VALID_ACCENT_IDS.has(accentId) ? accentId : 'psu-blue';
  writeStorage(STORAGE_KEYS.accentId, safeAccent);
  setState({ accentId: safeAccent });
}

export function setBgPresetId(presetId) {
  const safePreset = VALID_BG_PRESETS.has(presetId) ? presetId : 'default';
  writeStorage(STORAGE_KEYS.bgPresetId, safePreset);
  setState({ bgPresetId: safePreset });
}

export function setBgOpacity(value) {
  const nextOpacity = clampOpacity(value, 35);
  writeStorage(STORAGE_KEYS.bgOpacity, nextOpacity);
  setState({ bgOpacity: nextOpacity });
}

export async function uploadBackgroundFile(file) {
  if (!file) return false;
  setState({ bgLoading: true, bgError: '' });
  try {
    const record = await saveBackgroundImage(file);
    const objectUrl = URL.createObjectURL(record.blob);
    setState((prev) => {
      revokeObjectUrlIfNeeded(prev.bgImageUrl);
      return {
        ...prev,
        bgImageUrl: objectUrl,
        bgImageMeta: {
          name: record.name,
          type: record.type,
          size: record.size,
          updatedAt: record.updatedAt,
        },
        bgLoading: false,
        bgError: '',
      };
    });
    return true;
  } catch (err) {
    setState({
      bgLoading: false,
      bgError: err?.message || 'ไม่สามารถบันทึกรูปพื้นหลังได้ กรุณาลองใหม่อีกครั้ง',
    });
    return false;
  }
}

export async function removeBackgroundImage() {
  setState({ bgLoading: true, bgError: '' });
  try {
    await clearBackgroundImage();
    setState((prev) => {
      revokeObjectUrlIfNeeded(prev.bgImageUrl);
      return {
        ...prev,
        bgImageUrl: null,
        bgImageMeta: null,
        bgLoading: false,
        bgError: '',
      };
    });
  } catch (err) {
    setState({
      bgLoading: false,
      bgError: err?.message || 'ไม่สามารถลบรูปพื้นหลังได้',
    });
  }
}

export async function resetAppearance() {
  writeStorage(STORAGE_KEYS.accentId, 'psu-blue');
  writeStorage(STORAGE_KEYS.bgPresetId, 'default');
  writeStorage(STORAGE_KEYS.bgOpacity, '35');
  setState((prev) => ({
    ...prev,
    accentId: 'psu-blue',
    bgPresetId: 'default',
    bgOpacity: 35,
    bgError: '',
  }));
  await removeBackgroundImage();
}

export function openBgPanel() {
  setState({ bgPanelOpen: true, guideOpen: false, privacyOpen: false, bgError: '' });
}

export function closeBgPanel() {
  setState({ bgPanelOpen: false, bgError: '' });
}

export function toggleBgPanel() {
  if (state.bgPanelOpen) {
    closeBgPanel();
  } else {
    openBgPanel();
  }
}

export function openGuide() {
  setState({ guideOpen: true, bgPanelOpen: false, privacyOpen: false });
}

export function closeGuide() {
  setState({ guideOpen: false });
}

export function openPrivacy() {
  setState({ privacyOpen: true, bgPanelOpen: false, guideOpen: false });
}

export function closePrivacy() {
  setState({ privacyOpen: false });
}

export function setHideGuideOnVisit(hide) {
  const flag = Boolean(hide);
  writeStorage(STORAGE_KEYS.hideGuide, flag ? '1' : '');
  setState({ hideGuideOnVisit: flag });
}

export function setMobileTab(tab) {
  const safeTab = tab === 'search' ? 'search' : 'timetable';
  setState({ mobileTab: safeTab, bgPanelOpen: false, privacyOpen: false });
}

export function clearBgError() {
  if (state.bgError) {
    setState({ bgError: '' });
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

export function usePart1Appearance() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
