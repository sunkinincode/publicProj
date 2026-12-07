/**
 * ระบบจัดเก็บรูปพื้นหลังถาวรด้วย IndexedDB (โมดูลส่วนที่ 1)
 * - เก็บไฟล์ภาพเป็น Blob จริง เพื่อให้รีเฟรช (F5) หรือเปิดเว็บใหม่แล้วรูปไม่หาย
 * - ตรวจสอบชนิดไฟล์และขนาดไฟล์ก่อนบันทึกเพื่อความปลอดภัยและป้องกันเบราว์เซอร์ค้างบนมือถือ
 */

const DB_NAME = 'psu-timetable-part1-db';
const DB_VERSION = 1;
const STORE_NAME = 'appearance';
const BG_IMAGE_KEY = 'bg-image';

export const ALLOWED_BG_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_BG_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateBackgroundFile(file) {
  if (!file || typeof file !== 'object') {
    return { ok: false, error: 'ไม่พบไฟล์ที่เลือก กรุณาลองใหม่อีกครั้ง' };
  }

  const mimeType = String(file.type || '').toLowerCase();
  if (!ALLOWED_BG_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: 'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WebP เท่านั้น',
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'ไฟล์รูปภาพว่างเปล่าหรือไม่สมบูรณ์' };
  }

  if (file.size > MAX_BG_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: 'ขนาดรูปเกิน 5 MB กรุณาย่อขนาดภาพก่อนอัปโหลดเพื่อให้มือถือโหลดไวและไม่ค้าง',
    };
  }

  return { ok: true };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('เบราว์เซอร์ไม่รองรับ IndexedDB'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('ไม่สามารถเปิดฐานข้อมูล IndexedDB ได้'));
  });
}

export async function loadBackgroundImage() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return null;
  }

  let db;
  try {
    db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(BG_IMAGE_KEY);

      req.onsuccess = () => {
        const record = req.result;
        if (!record || !record.blob) {
          resolve(null);
          return;
        }
        resolve(record);
      };
      req.onerror = () =>
        reject(req.error || new Error('อ่านข้อมูลรูปพื้นหลังจาก IndexedDB ไม่สำเร็จ'));
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function saveBackgroundImage(file) {
  const check = validateBackgroundFile(file);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const db = await openDatabase();
  const record = {
    blob: file,
    name: String(file.name || 'background-image'),
    type: String(file.type),
    size: Number(file.size),
    updatedAt: Date.now(),
  };

  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record, BG_IMAGE_KEY);

      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error || new Error('บันทึกรูปลง IndexedDB ไม่สำเร็จ'));
      req.onerror = () =>
        reject(req.error || new Error('บันทึกรูปลง IndexedDB ไม่สำเร็จ'));
    });
    return record;
  } finally {
    db.close();
  }
}

export async function clearBackgroundImage() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return;
  }

  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(BG_IMAGE_KEY);

      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error || new Error('ลบรูปพื้นหลังจาก IndexedDB ไม่สำเร็จ'));
      req.onerror = () =>
        reject(req.error || new Error('ลบรูปพื้นหลังจาก IndexedDB ไม่สำเร็จ'));
    });
  } finally {
    db.close();
  }
}
