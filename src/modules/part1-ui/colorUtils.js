/**
 * ค่าสีและตัวคำนวณพาเลตต์การ์ดรายวิชาสำหรับโหมดสว่างและมืด (อ้างอิงจาก Figma ส่วนที่ 1)
 */

export const WEB_BG_PRESETS = [
  {
    id: 'default',
    label: 'ค่าเริ่มต้น',
    light: { swatch: '#ffffff', border: '#d8dce3', sheet: '#ffffff', track: '#f7f7f8' },
    dark: { swatch: '#232323', border: '#3d3d3d', sheet: '#232323', track: '#191919' },
  },
  {
    id: 'sky',
    label: 'ฟ้าอ่อน',
    light: { swatch: '#eaf3fc', border: '#c7def3', sheet: '#f2f7fd', track: '#eaf3fc' },
    dark: { swatch: '#1e2833', border: '#324457', sheet: '#1e2833', track: '#172029' },
  },
  {
    id: 'sage',
    label: 'เขียวเสจ',
    light: { swatch: '#ebf7f1', border: '#c3e6d4', sheet: '#f2faf6', track: '#ebf7f1' },
    dark: { swatch: '#1e2b24', border: '#30463a', sheet: '#1e2b24', track: '#17221c' },
  },
  {
    id: 'cream',
    label: 'ครีมอุ่น',
    light: { swatch: '#fbf5e9', border: '#ebe0c6', sheet: '#fdf9f2', track: '#fbf5e9' },
    dark: { swatch: '#2b261e', border: '#443c2e', sheet: '#2b261e', track: '#211d17' },
  },
  {
    id: 'lavender',
    label: 'ม่วงอ่อน',
    light: { swatch: '#f3eef9', border: '#ddd0ee', sheet: '#f8f5fc', track: '#f3eef9' },
    dark: { swatch: '#26212f', border: '#3e3550', sheet: '#26212f', track: '#1e1a26' },
  },
];

export const COURSE_COLOR_SWATCHES = [
  {
    id: 'blue',
    label: 'น้ำเงิน',
    lightHex: '#2d74b8',
    darkHex: '#5b92c4',
    lightCard: { accent: '#2d74b8', bg: '#edf5fc', border: '#c7def3', code: '#1e558a' },
    darkCard: { accent: '#5b92c4', bg: '#1f2a35', border: '#32465a', code: '#8cbbe6' },
  },
  {
    id: 'sage',
    label: 'เขียวเสจ',
    lightHex: '#2f8f60',
    darkHex: '#529b74',
    lightCard: { accent: '#2f8f60', bg: '#ecf8f2', border: '#c3e7d5', code: '#1f6844' },
    darkCard: { accent: '#529b74', bg: '#1e2c25', border: '#30483b', code: '#84c6a3' },
  },
  {
    id: 'violet',
    label: 'ม่วง',
    lightHex: '#7b5ea7',
    darkHex: '#9a7ec4',
    lightCard: { accent: '#7b5ea7', bg: '#f4effa', border: '#ddd0ee', code: '#583e80' },
    darkCard: { accent: '#9a7ec4', bg: '#272231', border: '#3f3652', code: '#c0aae0' },
  },
  {
    id: 'terracotta',
    label: 'ส้มอิฐ',
    lightHex: '#ce6a32',
    darkHex: '#c87e52',
    lightCard: { accent: '#ce6a32', bg: '#fef3ec', border: '#f2d4c0', code: '#944419' },
    darkCard: { accent: '#c87e52', bg: '#2f241d', border: '#4c392d', code: '#e2a580' },
  },
  {
    id: 'ochre',
    label: 'เหลืองมัสตาร์ด',
    lightHex: '#c99318',
    darkHex: '#c79c3e',
    lightCard: { accent: '#c99318', bg: '#fdf7e7', border: '#efe0b4', code: '#8a6108' },
    darkCard: { accent: '#c79c3e', bg: '#2c271b', border: '#473e29', code: '#e0be70' },
  },
  {
    id: 'rose',
    label: 'ชมพูโรส',
    lightHex: '#c75882',
    darkHex: '#c2708f',
    lightCard: { accent: '#c75882', bg: '#fdf0f5', border: '#f1cad8', code: '#8f3356' },
    darkCard: { accent: '#c2708f', bg: '#2e2127', border: '#4b343e', code: '#e09bb5' },
  },
  {
    id: 'teal',
    label: 'เขียวน้ำทะเล',
    lightHex: '#268989',
    darkHex: '#4fa3a3',
    lightCard: { accent: '#268989', bg: '#ebf7f7', border: '#bfe2e2', code: '#176060' },
    darkCard: { accent: '#4fa3a3', bg: '#1e2c2c', border: '#2f4747', code: '#82cfcf' },
  },
  {
    id: 'slate',
    label: 'เทาสเลต',
    lightHex: '#5b667a',
    darkHex: '#8490a4',
    lightCard: { accent: '#5b667a', bg: '#f1f3f6', border: '#d1d7e0', code: '#3c4556' },
    darkCard: { accent: '#8490a4', bg: '#25272c', border: '#3b404a', code: '#b0bacb' },
  },
];

export function getWebBgPreset(presetId) {
  return WEB_BG_PRESETS.find((p) => p.id === presetId) || WEB_BG_PRESETS[0];
}

export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  let hex = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return null;
  }
  return `#${hex.toLowerCase()}`;
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex) || '#2d74b8';
  const raw = normalized.slice(1);
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const clamp = (n) => Math.min(255, Math.max(0, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function mixHex(hexA, hexB, weightB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.min(1, Math.max(0, weightB));
  return rgbToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
}

function findPresetByHex(hex) {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return (
    COURSE_COLOR_SWATCHES.find(
      (s) => s.lightHex === norm || s.darkHex === norm
    ) || null
  );
}

/**
 * แปลงสีที่บันทึกไว้ (รองรับทั้งชุดสีแนะนำและสีที่เลือกเอง) ให้เข้ากับโหมดปัจจุบัน
 */
export function resolveSwatchHexForTheme(storedHex, theme = 'light') {
  const preset = findPresetByHex(storedHex);
  if (preset) {
    return theme === 'dark' ? preset.darkHex : preset.lightHex;
  }
  return normalizeHex(storedHex) || (theme === 'dark' ? '#5b92c4' : '#2d74b8');
}

const FIGMA_PRESET_BY_CODE = {
  '001-131': 1, // sage
  '895-001': 2, // violet
  '322-102': 0, // blue
  '240-204': 3, // terracotta
  '003-001': 4, // ochre
};

/**
 * คืนสีเริ่มต้นของแต่ละรหัสวิชาแบบสม่ำเสมอ (Deterministic)
 */
export function getDefaultCourseColor(courseCode, theme = 'light') {
  const code = String(courseCode || '000');
  if (Object.prototype.hasOwnProperty.call(FIGMA_PRESET_BY_CODE, code)) {
    const swatch = COURSE_COLOR_SWATCHES[FIGMA_PRESET_BY_CODE[code]];
    return theme === 'dark' ? swatch.darkHex : swatch.lightHex;
  }
  let hash = 0;
  for (let i = 0; i < code.length; i += 1) {
    hash = (hash * 31 + code.charCodeAt(i)) >>> 0;
  }
  const swatch = COURSE_COLOR_SWATCHES[hash % COURSE_COLOR_SWATCHES.length];
  return theme === 'dark' ? swatch.darkHex : swatch.lightHex;
}

/**
 * คำนวณพาเลตต์สีการ์ดวิชา { accent, bg, border, code } โดยให้พื้นหลังอ่อนกว่าแถบสีอัตโนมัติ
 */
export function deriveCourseCardPalette(accentHex, theme = 'light') {
  const preset = findPresetByHex(accentHex);
  if (preset) {
    return theme === 'dark' ? preset.darkCard : preset.lightCard;
  }

  const base = normalizeHex(accentHex) || (theme === 'dark' ? '#5b92c4' : '#2d74b8');
  if (theme === 'dark') {
    return {
      accent: base,
      bg: mixHex(base, '#191919', 0.86),
      border: mixHex(base, '#232323', 0.68),
      code: mixHex(base, '#ffffff', 0.42),
    };
  }

  return {
    accent: base,
    bg: mixHex(base, '#ffffff', 0.9),
    border: mixHex(base, '#ffffff', 0.72),
    code: mixHex(base, '#0f172a', 0.28),
  };
}

export function hexToHue(hex) {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  if (delta === 0) return 210;

  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / delta) % 6;
  } else if (max === gn) {
    h = (bn - rn) / delta + 2;
  } else {
    h = (rn - gn) / delta + 4;
  }
  const deg = Math.round(h * 60);
  return deg < 0 ? deg + 360 : deg;
}

export function hueToHex(hue, theme = 'light') {
  const h = ((Number(hue) % 360) + 360) % 360;
  const s = theme === 'dark' ? 0.46 : 0.62;
  const l = theme === 'dark' ? 0.58 : 0.46;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return rgbToHex({
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  });
}
