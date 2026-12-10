/**
 * โมดูลจัดการความจำถาวรของส่วนที่ 1 (คนที่ 1 - UI Shell & IndexedDB Storage Lead):
 * - บันทึกรูปภาพพื้นหลังลง IndexedDB ของเบราว์เซอร์ (รีเฟรชหรือปิดเปิดใหม่ไม่หาย)
 * - บันทึกการตั้งค่าธีม สีพื้นหลัง สีการ์ดวิชา และสถานะคู่มือลง localStorage
 */

const DB_NAME = 'psu-schedule-part1-db';
const DB_VERSION = 1;
const STORE_NAME = 'backgrounds';
const ACTIVE_KEY = 'active';
const PREFS_STORAGE_KEY = 'psu-part1-ui-prefs-v1';

export const MAX_BG_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export const DEFAULT_PREFS = {
  theme: 'light',
  bgPreset: 'default',
  bgOpacity: 35,
  courseColors: {},
  guideDismissed: false,
};

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('เบราว์เซอร์นี้ไม่รองรับ IndexedDB'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('ไม่สามารถเปิดฐานข้อมูลรูปพื้นหลังได้'));
  });
}

function isSupportedImageFile(file) {
  if (!file) return false;
  if (typeof file.type === 'string' && file.type.startsWith('image/')) {
    return true;
  }
  const name = typeof file.name === 'string' ? file.name.toLowerCase() : '';
  return /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/.test(name);
}

/**
 * บันทึกรูปพื้นหลังลง IndexedDB และคืนข้อมูลเมตาดาต้าพร้อม Object URL สำหรับแสดงผล
 */
export async function saveBackgroundImage(file) {
  if (!isSupportedImageFile(file)) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (รองรับ JPG, PNG, WEBP)');
  }
  if (file.size > MAX_BG_IMAGE_BYTES) {
    throw new Error('ขนาดไฟล์รูปภาพต้องไม่เกิน 10 MB');
  }

  const record = {
    id: ACTIVE_KEY,
    blob: file,
    name: file.name || 'background.png',
    type: file.type || 'image/png',
    size: Number(file.size) || 0,
    updatedAt: Date.now(),
  };

  const db = await openDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error || new Error('ไม่สามารถบันทึกรูปพื้นหลังลง IndexedDB ได้'));
      tx.onabort = () =>
        reject(tx.error || new Error('การบันทึกรูปพื้นหลังถูกยกเลิก'));
    });
  } finally {
    db.close();
  }

  return {
    name: record.name,
    type: record.type,
    size: record.size,
    updatedAt: record.updatedAt,
    url: URL.createObjectURL(file),
  };
}

/**
 * โหลดรูปพื้นหลังที่บันทึกไว้ล่าสุดจาก IndexedDB (คืน null หากไม่มีหรือใช้งานไม่ได้)
 */
export async function loadBackgroundImage() {
  try {
    const db = await openDb();
    try {
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(ACTIVE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });

      if (!record || !record.blob) {
        return null;
      }

      return {
        name: record.name || 'background.png',
        type: record.type || record.blob.type || 'image/png',
        size: Number(record.size ?? record.blob.size ?? 0),
        updatedAt: record.updatedAt || Date.now(),
        url: URL.createObjectURL(record.blob),
      };
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

/**
 * ลบรูปพื้นหลังที่บันทึกไว้ออกจาก IndexedDB
 */
export async function deleteBackgroundImage() {
  try {
    const db = await openDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.delete(ACTIVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // ไม่ต้องโยนข้อผิดพลาดซ้ำหาก IndexedDB ถูกปิดการใช้งาน
  }
}

export function formatFileSize(bytes) {
  const safeBytes = Number(bytes) || 0;
  if (safeBytes < 1024) {
    return `${safeBytes} B`;
  }
  if (safeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(safeBytes / 1024))} KB`;
  }
  return `${(safeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatFileType(mime, name) {
  const cleanMime = typeof mime === 'string' ? mime.toLowerCase() : '';
  if (cleanMime.includes('/')) {
    const sub = cleanMime.split('/')[1].split('+')[0];
    if (sub === 'jpeg') return 'JPG';
    return sub.toUpperCase();
  }
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanName.includes('.')) {
    const ext = cleanName.split('.').pop().toUpperCase();
    return ext === 'JPEG' ? 'JPG' : ext;
  }
  return 'IMG';
}

export function loadPrefs() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PREFS };
    }
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PREFS };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_PREFS };
    }

    const theme = parsed.theme === 'dark' ? 'dark' : 'light';
    const bgPreset =
      typeof parsed.bgPreset === 'string' && parsed.bgPreset ? parsed.bgPreset : 'default';
    const parsedOpacity = Number(parsed.bgOpacity);
    const bgOpacity = Number.isFinite(parsedOpacity)
      ? Math.min(100, Math.max(0, Math.round(parsedOpacity)))
      : DEFAULT_PREFS.bgOpacity;
    const courseColors =
      parsed.courseColors && typeof parsed.courseColors === 'object' && !Array.isArray(parsed.courseColors)
        ? { ...parsed.courseColors }
        : {};
    const guideDismissed = parsed.guideDismissed === true;

    return {
      theme,
      bgPreset,
      bgOpacity,
      courseColors,
      guideDismissed,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    const payload = {
      theme: prefs?.theme === 'dark' ? 'dark' : 'light',
      bgPreset: typeof prefs?.bgPreset === 'string' ? prefs.bgPreset : 'default',
      bgOpacity: Number.isFinite(Number(prefs?.bgOpacity))
        ? Math.min(100, Math.max(0, Math.round(Number(prefs.bgOpacity))))
        : DEFAULT_PREFS.bgOpacity,
      courseColors:
        prefs?.courseColors && typeof prefs.courseColors === 'object' ? prefs.courseColors : {},
      guideDismissed: Boolean(prefs?.guideDismissed),
    };
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ละเว้นกรณีเบราว์เซอร์จำกัดสิทธิ์ localStorage
  }
}
