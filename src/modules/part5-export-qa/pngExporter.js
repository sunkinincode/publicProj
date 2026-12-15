/**
 * ตัวส่งออกรูปภาพตารางเรียน และตารางสอบความคมชัดสูง (PNG 2x HD) ด้วย HTML5 Canvas API
 * รองรับ 4 สัดส่วนมาตรฐาน:
 * - desktop (16:9 · 3840×2160px)
 * - ipad-landscape (4:3 · 3200×2400px)
 * - ipad-portrait (3:4 · 2400×3200px)
 * - mobile (9:16 · 2160×3840px)
 * รองรับ Light/Dark Mode, สีการ์ดวิชาเฉพาะรายวิชา, สี/รูปพื้นหลังเว็บ (IndexedDB)
 * รวมถึงคาบเรียนวันเสาร์–อาทิตย์, ช่วงเวลานอก 08:00–21:00, และตารางสอบ Midterm/Final อัตโนมัติ
 * โมดูลส่วนที่ 5 (คนที่ 5: Export & QA Lead)
 */

import {
  deriveCourseCardPalette,
  getDefaultCourseColor,
  getWebBgPreset,
} from '../part1-ui/colorUtils.js';
import { buildExamSchedule } from '../part3-timetable/scheduleUtils.js';
import { sanitizeFilename } from './icsGenerator.js';

const DAYS_TH = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

const DAY_STRIPE_COLORS = {
  light: ['#c99318', '#c75882', '#2f8f60', '#ce6a32', '#2d74b8', '#7b5ea7', '#c53030'],
  dark: ['#c79c3e', '#c2708f', '#529b74', '#c87e52', '#5b92c4', '#9a7ec4', '#d47a7a'],
};

export const PNG_PRESETS = {
  desktop: {
    id: 'desktop',
    label: 'คอม (16:9)',
    width: 1920,
    height: 1080,
    layout: 'landscape',
    filename: 'psu-schedule-desktop-16x9.png',
    footerTag: 'Desktop 16:9',
  },
  'ipad-landscape': {
    id: 'ipad-landscape',
    label: 'iPad แนวนอน (4:3)',
    width: 1600,
    height: 1200,
    layout: 'landscape',
    filename: 'psu-schedule-ipad-4x3.png',
    footerTag: 'iPad Landscape 4:3',
  },
  'ipad-portrait': {
    id: 'ipad-portrait',
    label: 'iPad แนวตั้ง (3:4)',
    width: 1200,
    height: 1600,
    layout: 'portrait',
    filename: 'psu-schedule-ipad-3x4.png',
    topSafePad: 104,
    footerTag: 'iPad Portrait 3:4',
  },
  mobile: {
    id: 'mobile',
    label: 'มือถือ (9:16)',
    width: 1080,
    height: 1920,
    layout: 'portrait',
    filename: 'psu-schedule-mobile-9x16.png',
    topSafePad: 128,
    footerTag: 'Mobile 9:16 Wallpaper',
  },
};

const FONT_SANS =
  '"IBM Plex Sans Thai", "Sarabun", "Noto Sans Thai", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_MONO =
  '"IBM Plex Mono", "IBM Plex Sans Thai", ui-monospace, SFMono-Regular, monospace';

/**
 * สร้างชุด Token สีสำหรับวาด Canvas ให้สอดคล้องกับ Figma Light / Matte Dark Mode
 */
export function getCanvasTheme(theme = 'light', bgPreset = 'default', hasBgImage = false) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  const preset = getWebBgPreset(bgPreset);
  const presetPalette = mode === 'dark' ? preset.dark : preset.light;
  const dayStripes = DAY_STRIPE_COLORS[mode];

  if (mode === 'dark') {
    return {
      mode,
      dayStripes,
      canvasBg: presetPalette.track,
      cardBg: presetPalette.sheet,
      cardBorder: '#363636',
      gridBg: hasBgImage ? 'rgba(35, 35, 35, 0.84)' : presetPalette.sheet,
      headerBg: hasBgImage ? 'rgba(25, 25, 25, 0.88)' : '#1f1f1f',
      rowBg: hasBgImage ? 'rgba(25, 25, 25, 0.84)' : '#1e1e1e',
      dayPillBg: hasBgImage ? 'rgba(35, 35, 35, 0.9)' : '#232323',
      dayPillBorder: '#363636',
      gridLine: '#363636',
      gridLineSoft: '#2e2e2e',
      brandBg: '#4f75a0',
      brandText: '#ffffff',
      badgeBg: '#232d38',
      badgeText: '#8aafd6',
      textPrimary: '#ececec',
      textSecondary: '#a8a8a8',
      textMuted: '#7d7d7d',
      dangerBg: '#312222',
      dangerBorder: '#6e3a3a',
      dangerText: '#d47a7a',
      unscheduledCardBg: hasBgImage ? 'rgba(35, 35, 35, 0.9)' : '#232323',
      unscheduledOverflowBg: '#232d38',
      unscheduledOverflowBorder: '#5e83ac',
      unscheduledOverflowText: '#8aafd6',
      portraitBgStops: hasBgImage
        ? [presetPalette.track, presetPalette.sheet, presetPalette.track]
        : [presetPalette.track, '#1c2026', presetPalette.track],
    };
  }

  return {
    mode,
    dayStripes,
    canvasBg: presetPalette.track,
    cardBg: presetPalette.sheet,
    cardBorder: '#e2e4e8',
    gridBg: hasBgImage ? 'rgba(255, 255, 255, 0.84)' : presetPalette.sheet,
    headerBg: hasBgImage ? 'rgba(247, 247, 248, 0.88)' : '#f7f7f8',
    rowBg: hasBgImage ? 'rgba(247, 247, 248, 0.88)' : '#f7f7f8',
    dayPillBg: hasBgImage ? 'rgba(255, 255, 255, 0.9)' : '#ffffff',
    dayPillBorder: '#e2e4e8',
    gridLine: '#cbd0d8',
    gridLineSoft: '#e2e4e8',
    brandBg: '#1b4d7e',
    brandText: '#ffffff',
    badgeBg: '#ebf2f9',
    badgeText: '#1b4d7e',
    textPrimary: '#1a1d21',
    textSecondary: '#525866',
    textMuted: '#7b8291',
    dangerBg: '#fdf2f2',
    dangerBorder: '#e5a3a3',
    dangerText: '#c53030',
    unscheduledCardBg: hasBgImage ? 'rgba(255, 255, 255, 0.9)' : '#ffffff',
    unscheduledOverflowBg: '#ebf2f9',
    unscheduledOverflowBorder: '#1b4d7e',
    unscheduledOverflowText: '#1b4d7e',
    portraitBgStops: hasBgImage
      ? [presetPalette.track, presetPalette.sheet, presetPalette.track]
      : [presetPalette.track, '#f1f5fa', presetPalette.track],
  };
}

export function resolvePreset(options = {}) {
  if (options.preset && PNG_PRESETS[options.preset]) {
    return PNG_PRESETS[options.preset];
  }
  if (options.orientation === 'portrait') {
    return PNG_PRESETS.mobile;
  }
  return PNG_PRESETS.desktop;
}

export function resolveExportFilename(presetConfig, activePlan = '', kind = 'schedule') {
  const planToken = String(activePlan ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const baseName = presetConfig?.filename || 'psu-schedule-desktop-16x9.png';
  const filePrefix = kind === 'exam' ? 'psu-exam-' : 'psu-schedule-';
  const normalizedBase = baseName.replace(/^psu-schedule-/, filePrefix);
  const withPlan = planToken
    ? normalizedBase.replace(new RegExp(`^${filePrefix}`), `${filePrefix}plan-${planToken}-`)
    : normalizedBase;
  return sanitizeFilename(withPlan, '.png');
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
  const str = String(text ?? '');
  if (maxWidth <= 0) return '';
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = '…';
  let trimmed = str;
  while (trimmed.length > 0 && ctx.measureText(trimmed + ellipsis).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? trimmed + ellipsis : '';
}

function formatMinuteLabel(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatRoomLabel(room) {
  const cleaned = String(room ?? '').trim();
  if (!cleaned || cleaned === '-') return 'ห้อง -';
  if (cleaned.startsWith('ห้อง')) return cleaned;
  return `ห้อง ${cleaned}`;
}

function loadImageSafely(url) {
  if (!url || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 3000);

    const img = new Image();
    img.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = url;
  });
}

function drawImageCover(ctx, img, x, y, w, h, alpha = 0.18, radius = 0) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const clampedAlpha = Math.min(1, Math.max(0, Number(alpha) || 0));
  if (clampedAlpha <= 0) return;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.save();
  if (radius > 0) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }
  ctx.globalAlpha = clampedAlpha;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

/**
 * คืนรายการวันที่จะแสดงในรูป (จันทร์–ศุกร์เสมอ + เสาร์/อาทิตย์เฉพาะเมื่อมีคาบเรียนจริง)
 */
function getActiveDays(enrolledCourses) {
  const dayIds = [0, 1, 2, 3, 4];
  let hasSat = false;
  let hasSun = false;

  enrolledCourses.forEach((course) => {
    (course.section?.slots || []).forEach((slot) => {
      if (slot.day === 5) hasSat = true;
      if (slot.day === 6) hasSun = true;
    });
  });

  if (hasSat) dayIds.push(5);
  if (hasSun) dayIds.push(6);

  return dayIds.map((dayIdx) => ({ dayIdx, dayName: DAYS_TH[dayIdx] }));
}

/**
 * ขยายช่วงเวลาบนแกนตารางอัตโนมัติหากมีคาบเช้ากว่า 08:00 หรือดึกกว่า 21:00
 */
function getTimeBounds(enrolledCourses) {
  let startHour = 8;
  let endHour = 21;

  enrolledCourses.forEach((course) => {
    (course.section?.slots || []).forEach((slot) => {
      if (typeof slot.start === 'number' && typeof slot.end === 'number' && slot.end > slot.start) {
        const slotStartHour = Math.floor(slot.start / 60);
        const slotEndHour = Math.ceil(slot.end / 60);
        if (slotStartHour < startHour) startHour = Math.max(6, slotStartHour);
        if (slotEndHour > endHour) endHour = Math.min(23, slotEndHour);
      }
    });
  });

  const startMinute = startHour * 60;
  const endMinute = endHour * 60;
  return {
    startHour,
    endHour,
    hourCount: endHour - startHour,
    startMinute,
    endMinute,
    totalMinutes: endMinute - startMinute,
  };
}

/**
 * แบ่งเลนให้บล็อกรายวิชาที่เวลาเรียนซ้อนทับกันในวันเดียวกัน
 */
function layoutDayLanes(daySlots) {
  const sorted = [...daySlots].sort((a, b) => a.slot.start - b.slot.start || a.slot.end - b.slot.end);
  const lanes = [];

  sorted.forEach((item) => {
    let placedLane = -1;
    for (let i = 0; i < lanes.length; i++) {
      const lastInLane = lanes[i][lanes[i].length - 1];
      if (lastInLane.slot.end <= item.slot.start) {
        lanes[i].push(item);
        placedLane = i;
        break;
      }
    }
    if (placedLane === -1) {
      lanes.push([item]);
      placedLane = lanes.length - 1;
    }
    item.laneIndex = placedLane;
  });

  sorted.forEach((item) => {
    let maxLane = item.laneIndex;
    sorted.forEach((other) => {
      if (item.slot.start < other.slot.end && other.slot.start < item.slot.end) {
        if (other.laneIndex > maxLane) maxLane = other.laneIndex;
      }
    });
    item.laneCount = maxLane + 1;
  });

  return sorted;
}

function getCoursePaletteMap(enrolledCourses, courseColors = {}, theme = 'light') {
  const map = new Map();
  enrolledCourses.forEach((course, idx) => {
    const key = course.subjectId || course.code || String(idx);
    if (!map.has(key)) {
      const storedHex = courseColors?.[course.code] || getDefaultCourseColor(course.code, theme);
      map.set(key, deriveCourseCardPalette(storedHex, theme));
    }
  });
  return map;
}

function drawCourseBlock(ctx, x, y, w, h, radius, palette, stripeWidth = 4) {
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.bg;
  ctx.fill();

  // แถบสีด้านซ้ายตาม Figma Part 1
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(x, y, stripeWidth, h);
  ctx.restore();

  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.border;
  ctx.stroke();
}

function drawLandscapeShell(ctx, width, height, title, summaryText, presetConfig, renderOpts, isDangerBadge = false) {
  const { canvasTheme, bgImg, bgOpacityRatio } = renderOpts;

  ctx.fillStyle = canvasTheme.canvasBg;
  ctx.fillRect(0, 0, width, height);

  const pad = 36;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fillStyle = canvasTheme.cardBg;
  ctx.fill();

  if (bgImg) {
    drawImageCover(ctx, bgImg, cardX, cardY, cardW, cardH, bgOpacityRatio, 22);
  }

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.lineWidth = 2;
  ctx.strokeStyle = canvasTheme.cardBorder;
  ctx.stroke();

  // Header (ขยายฟอนต์ให้ชัดเจนขึ้น)
  const headerH = 94;
  drawRoundedRect(ctx, cardX + 28, cardY + 24, 80, 42, 10);
  ctx.fillStyle = canvasTheme.brandBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.brandText;
  ctx.font = `700 21px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', cardX + 68, cardY + 45);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `700 34px ${FONT_SANS}`;
  ctx.fillText(title, cardX + 124, cardY + 45);

  ctx.font = `600 21px ${FONT_SANS}`;
  const badgeW = ctx.measureText(summaryText).width + 44;
  const badgeX = cardX + cardW - 28 - badgeW;
  drawRoundedRect(ctx, badgeX, cardY + 23, badgeW, 44, 22);
  ctx.fillStyle = isDangerBadge ? canvasTheme.dangerBg : canvasTheme.badgeBg;
  ctx.fill();
  ctx.fillStyle = isDangerBadge ? canvasTheme.dangerText : canvasTheme.badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(summaryText, badgeX + badgeW / 2, cardY + 45);

  // Footer
  const footerH = 42;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bgImg ? canvasTheme.textSecondary : canvasTheme.textMuted;
  ctx.font = `500 16px ${FONT_SANS}`;
  const nowStr = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  ctx.fillText(
    `สร้างจาก PSU Class Schedule · ${presetConfig.footerTag} · ${nowStr}`,
    cardX + cardW - 28,
    cardY + cardH - 20
  );

  return { cardX, cardY, cardW, cardH, headerH, footerH };
}

function drawPortraitShell(ctx, width, height, title, subtitleText, presetConfig, renderOpts, subtitleIsDanger = false) {
  const { canvasTheme, bgImg, bgOpacityRatio } = renderOpts;
  const isIpadPortrait = presetConfig.id === 'ipad-portrait';

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, canvasTheme.portraitBgStops[0]);
  grad.addColorStop(0.35, canvasTheme.portraitBgStops[1]);
  grad.addColorStop(1, canvasTheme.portraitBgStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (bgImg) {
    drawImageCover(ctx, bgImg, 0, 0, width, height, bgOpacityRatio, 0);
  }

  const padX = isIpadPortrait ? 52 : 56;
  let cursorY = presetConfig.topSafePad || 120;

  drawRoundedRect(ctx, padX, cursorY, 86, 46, 11);
  ctx.fillStyle = canvasTheme.brandBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.brandText;
  ctx.font = `700 23px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', padX + 43, cursorY + 23);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `700 ${isIpadPortrait ? 40 : 44}px ${FONT_SANS}`;
  ctx.fillText(title, padX + 104, cursorY + 23);

  cursorY += 68;
  ctx.fillStyle = subtitleIsDanger ? canvasTheme.dangerText : canvasTheme.textSecondary;
  ctx.font = `600 26px ${FONT_SANS}`;
  ctx.fillText(subtitleText, padX, cursorY);

  cursorY += isIpadPortrait ? 38 : 44;

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bgImg ? canvasTheme.textSecondary : canvasTheme.textMuted;
  ctx.font = `500 21px ${FONT_SANS}`;
  ctx.fillText(`PSU Class Schedule · ${presetConfig.footerTag}`, width / 2, height - 34);

  return { padX, cursorY, isIpadPortrait, footerReserve: 70 };
}

function drawLandscapeExtraCardsBox(
  ctx,
  boxX,
  boxY,
  boxW,
  boxH,
  headingText,
  coursesList,
  emptyFallbackRoom,
  canvasTheme
) {
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 12);
  ctx.fillStyle = canvasTheme.headerBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = canvasTheme.gridLine;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = canvasTheme.textSecondary;
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillText(headingText, boxX + 16, boxY + 12);

  const hasOverflow = coursesList.length > 4;
  const displayList = hasOverflow ? coursesList.slice(0, 3) : coursesList;
  const cardSlots = hasOverflow ? 4 : displayList.length;
  const gap = 12;
  const itemW = (boxW - 32 - gap * (cardSlots - 1)) / cardSlots;

  displayList.forEach((course, idx) => {
    const cx = boxX + 16 + idx * (itemW + gap);
    const cy = boxY + 46;
    drawRoundedRect(ctx, cx, cy, itemW, 72, 9);
    ctx.fillStyle = canvasTheme.unscheduledCardBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.gridLine;
    ctx.stroke();

    ctx.fillStyle = canvasTheme.badgeText;
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillText(
      truncateText(ctx, `${course.code} · Sec ${course.sec}`, itemW - 22),
      cx + 12,
      cy + 11
    );

    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `600 17px ${FONT_SANS}`;
    const roomInfo = course.section?.room || emptyFallbackRoom;
    const line2 = roomInfo ? `${course.nameTh || ''} (${roomInfo})` : course.nameTh || '';
    ctx.fillText(truncateText(ctx, line2, itemW - 22), cx + 12, cy + 40);
  });

  if (hasOverflow) {
    const remaining = coursesList.slice(3);
    const cx = boxX + 16 + 3 * (itemW + gap);
    const cy = boxY + 46;
    drawRoundedRect(ctx, cx, cy, itemW, 72, 9);
    ctx.fillStyle = canvasTheme.unscheduledOverflowBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.unscheduledOverflowBorder;
    ctx.stroke();

    ctx.fillStyle = canvasTheme.unscheduledOverflowText;
    ctx.font = `700 17px ${FONT_SANS}`;
    ctx.fillText(`+ อีก ${remaining.length} วิชา`, cx + 12, cy + 11);

    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `500 15px ${FONT_MONO}`;
    ctx.fillText(
      truncateText(ctx, remaining.map((c) => c.code).join(', '), itemW - 24),
      cx + 12,
      cy + 40
    );
  }
}

function drawPortraitExtraListBox(
  ctx,
  boxX,
  boxY,
  boxW,
  boxH,
  headingText,
  coursesList,
  emptyFallbackRoom,
  canvasTheme
) {
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 18);
  ctx.fillStyle = canvasTheme.unscheduledCardBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = canvasTheme.dayPillBorder;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = canvasTheme.badgeText;
  ctx.font = `700 25px ${FONT_SANS}`;
  ctx.fillText(headingText, boxX + 22, boxY + 18);

  const visible = coursesList.slice(0, 4);
  const hasOverflow = coursesList.length > 4;

  visible.forEach((course, idx) => {
    const ly = boxY + 62 + idx * 42;
    const roomText = course.section?.room || emptyFallbackRoom;
    const lineText = roomText
      ? `${course.code} (Sec ${course.sec}) · ${course.nameTh || ''} · ${roomText}`
      : `${course.code} (Sec ${course.sec}) · ${course.nameTh || ''}`;
    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `500 23px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, lineText, boxW - 44), boxX + 22, ly);
  });

  if (hasOverflow) {
    const ly = boxY + 62 + visible.length * 42;
    ctx.fillStyle = canvasTheme.badgeText;
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.fillText(`+ อีก ${coursesList.length - 4} วิชา`, boxX + 22, ly);
  }
}

function renderLandscapeCanvas(
  ctx,
  width,
  height,
  enrolledCourses,
  title,
  presetConfig,
  renderOpts
) {
  const { canvasTheme, courseColors } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const activeDays = getActiveDays(enrolledCourses);
  const timeBounds = getTimeBounds(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);
  const summaryText = `${enrolledCourses.length} วิชา · ${totalCredits} หน่วยกิต`;

  const { cardX, cardY, cardW, cardH, headerH, footerH } = drawLandscapeShell(
    ctx,
    width,
    height,
    title,
    summaryText,
    presetConfig,
    renderOpts
  );

  // โซนวิชาออนไลน์ด้านล่าง (ถ้ามี)
  const unscheduledZoneH = unscheduled.length > 0 ? 132 : 0;

  const gridX = cardX + 28;
  const gridY = cardY + headerH;
  const gridW = cardW - 56;
  const gridH = cardH - headerH - footerH - unscheduledZoneH - (unscheduled.length > 0 ? 16 : 0);

  const dayColW = 148;
  const hourHeaderH = 52;
  const trackW = gridW - dayColW;
  const rowH = (gridH - hourHeaderH) / activeDays.length;
  const hourW = trackW / timeBounds.hourCount;

  // กรอบตาราง
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 12);
  ctx.fillStyle = canvasTheme.gridBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = canvasTheme.gridLine;
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 12);
  ctx.clip();

  ctx.fillStyle = canvasTheme.headerBg;
  ctx.fillRect(gridX, gridY, gridW, hourHeaderH);

  ctx.strokeStyle = canvasTheme.gridLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gridX, gridY + hourHeaderH);
  ctx.lineTo(gridX + gridW, gridY + hourHeaderH);
  ctx.stroke();

  ctx.fillStyle = canvasTheme.textSecondary;
  ctx.font = `700 ${timeBounds.hourCount > 14 ? 15 : 17}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('วัน / เวลา', gridX + dayColW / 2, gridY + hourHeaderH / 2);

  ctx.font = `700 ${timeBounds.hourCount > 14 ? 15 : 18}px ${FONT_MONO}`;
  for (let h = 0; h < timeBounds.hourCount; h++) {
    const colX = gridX + dayColW + h * hourW;
    ctx.strokeStyle = canvasTheme.gridLineSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(colX, gridY);
    ctx.lineTo(colX, gridY + gridH);
    ctx.stroke();

    ctx.fillStyle = canvasTheme.textSecondary;
    ctx.fillText(
      `${String(timeBounds.startHour + h).padStart(2, '0')}:00`,
      colX + hourW / 2,
      gridY + hourHeaderH / 2
    );
  }

  // แถวรายวัน (จ.–ศ. + ส.–อา. ถ้ามี)
  activeDays.forEach(({ dayIdx, dayName }, rowIdx) => {
    const rowY = gridY + hourHeaderH + rowIdx * rowH;
    const stripeColor = canvasTheme.dayStripes[dayIdx] || canvasTheme.brandBg;

    ctx.fillStyle = canvasTheme.rowBg;
    ctx.fillRect(gridX, rowY, dayColW, rowH);

    // แถบสีประจำวันด้านซ้ายตาม Figma
    ctx.fillStyle = stripeColor;
    ctx.fillRect(gridX, rowY, 6, rowH);

    if (rowIdx > 0) {
      ctx.strokeStyle = canvasTheme.gridLineSoft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gridX, rowY);
      ctx.lineTo(gridX + gridW, rowY);
      ctx.stroke();
    }

    ctx.strokeStyle = canvasTheme.gridLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gridX + dayColW, rowY);
    ctx.lineTo(gridX + dayColW, rowY + rowH);
    ctx.stroke();

    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `700 23px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dayName, gridX + dayColW / 2 + 3, rowY + rowH / 2);

    const rawSlots = [];
    enrolledCourses.forEach((course, idx) => {
      (course.section?.slots || []).forEach((slot) => {
        if (slot.day === dayIdx) {
          rawSlots.push({
            course,
            slot,
            palette: paletteMap.get(course.subjectId || course.code || String(idx)),
          });
        }
      });
    });

    const laidOut = layoutDayLanes(rawSlots);
    laidOut.forEach(({ course, slot, palette, laneIndex, laneCount }) => {
      const clampedStart = Math.max(timeBounds.startMinute, slot.start);
      const clampedEnd = Math.min(timeBounds.endMinute, slot.end);
      if (clampedEnd <= clampedStart) return;

      const x =
        gridX +
        dayColW +
        ((clampedStart - timeBounds.startMinute) / timeBounds.totalMinutes) * trackW +
        3;
      const w = ((clampedEnd - clampedStart) / timeBounds.totalMinutes) * trackW - 6;
      const laneH = (rowH - 12) / laneCount;
      const y = rowY + 6 + laneIndex * laneH + 2;
      const h = laneH - 4;

      drawCourseBlock(ctx, x, y, Math.max(w, 24), Math.max(h, 24), 10, palette);

      const innerPadX = 12;
      const availW = Math.max(w - innerPadX - 8, 10);
      const timeMeta = `${slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`} · ${course.section?.room || '-'}`;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      if (laneCount === 1 && h >= 108) {
        ctx.fillStyle = palette.code;
        ctx.font = `700 21px ${FONT_MONO}`;
        ctx.fillText(
          truncateText(ctx, `${course.code} (Sec ${course.sec})`, availW),
          x + innerPadX,
          y + 12
        );

        ctx.fillStyle = canvasTheme.textPrimary;
        ctx.font = `600 21px ${FONT_SANS}`;
        ctx.fillText(
          truncateText(ctx, course.nameTh || course.nameEn || '', availW),
          x + innerPadX,
          y + 42
        );

        ctx.fillStyle = canvasTheme.textSecondary;
        ctx.font = `500 17px ${FONT_MONO}`;
        ctx.fillText(truncateText(ctx, timeMeta, availW), x + innerPadX, y + h - 29);
      } else if (laneCount === 1 && h >= 78) {
        ctx.fillStyle = palette.code;
        ctx.font = `700 19px ${FONT_MONO}`;
        ctx.fillText(
          truncateText(ctx, `${course.code} (Sec ${course.sec})`, availW),
          x + innerPadX,
          y + 9
        );

        ctx.fillStyle = canvasTheme.textPrimary;
        ctx.font = `600 19px ${FONT_SANS}`;
        ctx.fillText(
          truncateText(ctx, course.nameTh || course.nameEn || '', availW),
          x + innerPadX,
          y + 34
        );

        ctx.fillStyle = canvasTheme.textSecondary;
        ctx.font = `500 15px ${FONT_MONO}`;
        ctx.fillText(truncateText(ctx, timeMeta, availW), x + innerPadX, y + h - 23);
      } else {
        const line1Size = h >= 50 ? 16 : 15;
        ctx.fillStyle = palette.code;
        ctx.font = `700 ${line1Size}px ${FONT_MONO}`;
        ctx.fillText(
          truncateText(ctx, `${course.code} · ${course.nameTh || ''}`, availW),
          x + innerPadX,
          y + 6
        );
        if (h >= 46) {
          ctx.fillStyle = canvasTheme.textSecondary;
          ctx.font = `500 14px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `Sec ${course.sec} · ${course.section?.room || '-'}`, availW),
            x + innerPadX,
            y + 27
          );
        }
      }
    });
  });

  ctx.restore();

  if (unscheduled.length > 0) {
    drawLandscapeExtraCardsBox(
      ctx,
      gridX,
      gridY + gridH + 16,
      gridW,
      unscheduledZoneH,
      `รายวิชาออนไลน์ / ไม่ระบุวัน-เวลาเรียน (${unscheduled.length} วิชา)`,
      unscheduled,
      'ONLINE',
      canvasTheme
    );
  }
}

function renderPortraitCanvas(
  ctx,
  width,
  height,
  enrolledCourses,
  title,
  presetConfig,
  renderOpts
) {
  const { canvasTheme, courseColors } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const activeDays = getActiveDays(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);

  const { padX, cursorY: startY, isIpadPortrait, footerReserve } = drawPortraitShell(
    ctx,
    width,
    height,
    title,
    `รวม ${enrolledCourses.length} รายวิชา · ${totalCredits} หน่วยกิต`,
    presetConfig,
    renderOpts
  );
  let cursorY = startY;

  // คำนวณพื้นที่กล่องวิชาออนไลน์แบบยืดหยุ่นตามจำนวนวิชา (รองรับฟอนต์ใหญ่ขึ้น)
  const visibleUnscheduled = unscheduled.slice(0, 4);
  const hasOverflow = unscheduled.length > 4;
  const unscheduledLines = visibleUnscheduled.length + (hasOverflow ? 1 : 0);
  const unscheduledReserve = unscheduled.length > 0 ? 78 + unscheduledLines * 42 : 0;
  const gapY = isIpadPortrait ? 14 : 18;
  const availableH =
    height - cursorY - footerReserve - unscheduledReserve - (unscheduled.length > 0 ? 16 : 0);

  const dayGroups = activeDays.map(({ dayIdx, dayName }) => {
    const items = [];
    enrolledCourses.forEach((course, idx) => {
      (course.section?.slots || []).forEach((slot) => {
        if (slot.day === dayIdx) {
          items.push({
            course,
            slot,
            palette: paletteMap.get(course.subjectId || course.code || String(idx)),
          });
        }
      });
    });
    items.sort((a, b) => a.slot.start - b.slot.start);
    return { dayIdx, dayName, items };
  });

  const weights = dayGroups.map((g) =>
    g.items.length === 0 ? 0.52 : Math.max(1.05, g.items.length * 0.95 + 0.32)
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const usableH = availableH - gapY * (dayGroups.length - 1);

  dayGroups.forEach((group, idx) => {
    const boxH = (weights[idx] / totalWeight) * usableH;
    const boxW = width - padX * 2;
    const stripeColor = canvasTheme.dayStripes[group.dayIdx] || canvasTheme.brandBg;

    drawRoundedRect(ctx, padX, cursorY, boxW, boxH, 18);
    ctx.fillStyle = canvasTheme.dayPillBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = canvasTheme.dayPillBorder;
    ctx.stroke();

    const labelW = isIpadPortrait ? 176 : 164;
    ctx.save();
    drawRoundedRect(ctx, padX, cursorY, boxW, boxH, 18);
    ctx.clip();
    ctx.fillStyle = canvasTheme.rowBg;
    ctx.fillRect(padX, cursorY, labelW, boxH);
    ctx.fillStyle = stripeColor;
    ctx.fillRect(padX, cursorY, 8, boxH);
    ctx.restore();

    ctx.strokeStyle = canvasTheme.gridLineSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + labelW, cursorY);
    ctx.lineTo(padX + labelW, cursorY + boxH);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = group.items.length > 0 ? canvasTheme.textPrimary : canvasTheme.textMuted;
    ctx.font = `700 28px ${FONT_SANS}`;
    ctx.fillText(group.dayName, padX + labelW / 2 + 4, cursorY + boxH / 2);

    const contentX = padX + labelW + 20;
    const contentW = boxW - labelW - 40;

    if (group.items.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = canvasTheme.textMuted;
      ctx.font = `500 24px ${FONT_SANS}`;
      ctx.fillText('ไม่มีคาบเรียนในวันนี้', contentX, cursorY + boxH / 2);
    } else {
      const innerPad = 12;
      const itemGap = 10;
      const itemH =
        (boxH - innerPad * 2 - itemGap * (group.items.length - 1)) / group.items.length;

      group.items.forEach(({ course, slot, palette }, itemIdx) => {
        const iy = cursorY + innerPad + itemIdx * (itemH + itemGap);
        drawCourseBlock(ctx, contentX, iy, contentW, itemH, 12, palette);

        const timeText =
          slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        if (itemH >= 104) {
          ctx.fillStyle = palette.code;
          ctx.font = `700 27px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `${timeText}  |  ${course.code} (Sec ${course.sec})`, contentW - 32),
            contentX + 18,
            iy + itemH * 0.34
          );

          ctx.font = `600 25px ${FONT_SANS}`;
          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.fillText(
            truncateText(
              ctx,
              `${course.nameTh || ''} · ${formatRoomLabel(course.section?.room)}`,
              contentW - 32
            ),
            contentX + 18,
            iy + itemH * 0.69
          );
        } else if (itemH >= 72) {
          ctx.fillStyle = palette.code;
          ctx.font = `700 24px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `${timeText}  |  ${course.code} (Sec ${course.sec})`, contentW - 32),
            contentX + 18,
            iy + itemH * 0.34
          );

          ctx.font = `600 22px ${FONT_SANS}`;
          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.fillText(
            truncateText(
              ctx,
              `${course.nameTh || ''} · ${formatRoomLabel(course.section?.room)}`,
              contentW - 32
            ),
            contentX + 18,
            iy + itemH * 0.69
          );
        } else {
          const singleFont = Math.max(18, Math.min(22, Math.floor(itemH * 0.42)));
          ctx.fillStyle = palette.code;
          ctx.font = `700 ${singleFont}px ${FONT_SANS}`;
          ctx.fillText(
            truncateText(
              ctx,
              `${timeText} · ${course.code} ${course.nameTh || ''} (Sec ${course.sec}) · ${course.section?.room || '-'}`,
              contentW - 28
            ),
            contentX + 16,
            iy + itemH / 2
          );
        }
      });
    }

    cursorY += boxH + gapY;
  });

  if (unscheduled.length > 0) {
    drawPortraitExtraListBox(
      ctx,
      padX,
      cursorY,
      width - padX * 2,
      unscheduledReserve,
      `วิชาออนไลน์ / ไม่ระบุเวลา (${unscheduled.length} วิชา)`,
      'ONLINE',
      canvasTheme
    );
  }
}

/**
 * เตรียมข้อมูลตารางสอบ Midterm / Final เรียงตามวัน-เวลา พร้อมห้องสอบ, สถานะสอบชน และวิชาที่ไม่มีสอบ
 */
export function prepareExamExportData(enrolledCourses = []) {
  const courses = Array.isArray(enrolledCourses) ? enrolledCourses : [];
  const schedule = buildExamSchedule(courses);

  const courseById = new Map();
  const courseByCode = new Map();
  courses.forEach((course) => {
    if (course?.subjectId) courseById.set(course.subjectId, course);
    if (course?.code) courseByCode.set(course.code, course);
  });

  const hasMidtermSet = new Set();
  const hasFinalSet = new Set();

  const enrich = (entry, targetSet) => {
    const matched =
      (entry.subjectId && courseById.get(entry.subjectId)) ||
      (entry.code && courseByCode.get(entry.code)) ||
      null;
    const identity = entry.subjectId || entry.code;
    if (identity) targetSet.add(identity);
    return {
      ...entry,
      room: matched?.section?.room || '-',
    };
  };

  const midterm = schedule.midterm.map((entry) => enrich(entry, hasMidtermSet));
  const final = schedule.final.map((entry) => enrich(entry, hasFinalSet));

  const noExamCourses = courses.filter((course) => {
    const identity = course?.subjectId || course?.code;
    return !hasMidtermSet.has(identity) && !hasFinalSet.has(identity);
  });

  const hasAnyClash = midterm.some((e) => e.isClash) || final.some((e) => e.isClash);

  return {
    midterm,
    final,
    totalEntries: midterm.length + final.length,
    noExamCourses,
    hasAnyClash,
  };
}

function drawExamPanel(
  ctx,
  x,
  y,
  w,
  h,
  panelTitle,
  emptyLabel,
  entries,
  paletteMap,
  canvasTheme,
  isPortrait = false
) {
  drawRoundedRect(ctx, x, y, w, h, isPortrait ? 18 : 14);
  ctx.fillStyle = canvasTheme.gridBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = canvasTheme.gridLine;
  ctx.stroke();

  const headerH = isPortrait ? 74 : 66;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, isPortrait ? 18 : 14);
  ctx.clip();

  ctx.fillStyle = canvasTheme.headerBg;
  ctx.fillRect(x, y, w, headerH);

  ctx.strokeStyle = canvasTheme.gridLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + headerH);
  ctx.lineTo(x + w, y + headerH);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `700 ${isPortrait ? 32 : 28}px ${FONT_SANS}`;
  ctx.fillText(panelTitle, x + 22, y + headerH / 2);

  const countText = `${entries.length} รายการ`;
  ctx.font = `600 ${isPortrait ? 20 : 18}px ${FONT_SANS}`;
  const pillW = ctx.measureText(countText).width + 28;
  const pillH = isPortrait ? 34 : 30;
  const pillX = x + w - 20 - pillW;
  const pillY = y + (headerH - pillH) / 2;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = canvasTheme.badgeBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(countText, pillX + pillW / 2, y + headerH / 2);

  const bodyPad = isPortrait ? 18 : 16;
  const bodyY = y + headerH + bodyPad;
  const bodyW = w - bodyPad * 2;
  const bodyH = h - headerH - bodyPad * 2;

  if (entries.length === 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = canvasTheme.textMuted;
    ctx.font = `500 ${isPortrait ? 24 : 21}px ${FONT_SANS}`;
    ctx.fillText(emptyLabel, x + w / 2, bodyY + bodyH / 2);
    ctx.restore();
    return;
  }

  const gap = isPortrait ? 14 : 12;
  const minCardH = isPortrait ? 64 : 54;
  const maxCardH = isPortrait ? 158 : 136;

  let maxSlots = entries.length;
  let cardH = (bodyH - gap * Math.max(0, maxSlots - 1)) / maxSlots;
  if (cardH < minCardH) {
    maxSlots = Math.max(1, Math.floor((bodyH + gap) / (minCardH + gap)));
    cardH = (bodyH - gap * Math.max(0, maxSlots - 1)) / maxSlots;
  }
  cardH = Math.min(maxCardH, cardH);

  const hasOverflow = entries.length > maxSlots;
  const visibleCount = hasOverflow ? Math.max(1, maxSlots - 1) : entries.length;
  const visibleEntries = entries.slice(0, visibleCount);

  const layoutMode =
    cardH >= (isPortrait ? 116 : 110) ? '3line' : cardH >= (isPortrait ? 88 : 80) ? '2line' : '1line';

  visibleEntries.forEach((entry, idx) => {
    const cy = bodyY + idx * (cardH + gap);
    const basePalette =
      paletteMap.get(entry.subjectId || entry.code) ||
      deriveCourseCardPalette(getDefaultCourseColor(entry.code, canvasTheme.mode), canvasTheme.mode);
    const cardPalette = entry.isClash
      ? {
          accent: canvasTheme.dangerText,
          bg: canvasTheme.dangerBg,
          border: canvasTheme.dangerBorder,
          code: canvasTheme.dangerText,
        }
      : basePalette;

    drawCourseBlock(ctx, x + bodyPad, cy, bodyW, cardH, isPortrait ? 14 : 11, cardPalette, isPortrait ? 6 : 5);

    const innerX = x + bodyPad + (isPortrait ? 20 : 16);
    let rightReserve = isPortrait ? 20 : 16;

    const size1 =
      layoutMode === '3line'
        ? isPortrait
          ? 28
          : 24
        : layoutMode === '2line'
          ? isPortrait
            ? 26
            : 22
          : isPortrait
            ? 22
            : 18;
    const size2 =
      layoutMode === '3line' ? (isPortrait ? 26 : 22) : isPortrait ? 23 : 19;
    const size3 = isPortrait ? 24 : 20;
    const gap1 = layoutMode === '3line' ? 10 : isPortrait ? 10 : 9;
    const gap2 = 9;

    const totalStackH =
      layoutMode === '3line'
        ? size1 + gap1 + size2 + gap2 + size3
        : layoutMode === '2line'
          ? size1 + gap1 + size2
          : size1;
    const topY = cy + (cardH - totalStackH) / 2;

    if (entry.isClash) {
      const clashLabel = 'สอบชน';
      ctx.font = `700 ${isPortrait ? 18 : 15}px ${FONT_SANS}`;
      const clashW = ctx.measureText(clashLabel).width + 22;
      const clashH = isPortrait ? 30 : 26;
      const clashX = x + bodyPad + bodyW - clashW - 14;
      const clashY =
        layoutMode === '1line'
          ? cy + (cardH - clashH) / 2
          : Math.max(cy + 8, topY + (size1 - clashH) / 2);
      drawRoundedRect(ctx, clashX, clashY, clashW, clashH, clashH / 2);
      ctx.fillStyle = canvasTheme.dangerText;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(clashLabel, clashX + clashW / 2, clashY + clashH / 2);
      rightReserve = clashW + 26;
    }

    const availTopW = Math.max(bodyW - (innerX - (x + bodyPad)) - rightReserve, 60);
    const availFullW = Math.max(bodyW - (innerX - (x + bodyPad)) - 16, 60);
    const dateLine = `${entry.dateKey} · ${entry.timeText}`;
    const courseLine = `${entry.code} · ${entry.nameTh || ''}`;
    const metaLine = `Sec ${entry.sec} · ${formatRoomLabel(entry.room)}`;

    ctx.textAlign = 'left';

    if (layoutMode === '3line') {
      ctx.textBaseline = 'top';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `700 ${size1}px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, dateLine, availTopW), innerX, topY);

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `600 ${size2}px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, courseLine, availFullW), innerX, topY + size1 + gap1);

      ctx.fillStyle = canvasTheme.textSecondary;
      ctx.font = `500 ${size3}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, metaLine, availFullW),
        innerX,
        topY + size1 + gap1 + size2 + gap2
      );
    } else if (layoutMode === '2line') {
      ctx.textBaseline = 'top';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `700 ${size1}px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, dateLine, availTopW), innerX, topY);

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `600 ${size2}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, `${courseLine} · ${metaLine}`, availFullW),
        innerX,
        topY + size1 + gap1
      );
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `700 ${size1}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, `${dateLine} | ${courseLine} · ${metaLine}`, availTopW),
        innerX,
        cy + cardH / 2
      );
    }
  });

  if (hasOverflow) {
    const remainingCount = entries.length - visibleCount;
    const cy = bodyY + visibleCount * (cardH + gap);
    drawRoundedRect(ctx, x + bodyPad, cy, bodyW, cardH, isPortrait ? 14 : 11);
    ctx.fillStyle = canvasTheme.unscheduledOverflowBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.unscheduledOverflowBorder;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = canvasTheme.unscheduledOverflowText;
    ctx.font = `700 ${isPortrait ? 22 : 18}px ${FONT_SANS}`;
    ctx.fillText(`+ อีก ${remainingCount} รายการสอบ`, x + bodyPad + bodyW / 2, cy + cardH / 2);
  }

  ctx.restore();
}

function renderExamLandscapeCanvas(
  ctx,
  width,
  height,
  enrolledCourses,
  title,
  presetConfig,
  renderOpts
) {
  const { canvasTheme, courseColors } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const examData = prepareExamExportData(enrolledCourses);
  const summaryText = examData.hasAnyClash
    ? `${enrolledCourses.length} วิชา · พบวันสอบชน`
    : `${enrolledCourses.length} วิชา · ${examData.totalEntries} รอบสอบ`;

  const { cardX, cardY, cardW, cardH, headerH, footerH } = drawLandscapeShell(
    ctx,
    width,
    height,
    title,
    summaryText,
    presetConfig,
    renderOpts,
    examData.hasAnyClash
  );

  const hasNoExam = examData.noExamCourses.length > 0;
  const extraBoxH = hasNoExam ? 132 : 0;
  const areaX = cardX + 28;
  const areaY = cardY + headerH;
  const areaW = cardW - 56;
  const areaH = cardH - headerH - footerH - extraBoxH - (hasNoExam ? 16 : 0);

  const colGap = 20;
  const colW = (areaW - colGap) / 2;

  drawExamPanel(
    ctx,
    areaX,
    areaY,
    colW,
    areaH,
    'สอบกลางภาค (Midterm)',
    'ไม่มีกำหนดสอบกลางภาค',
    examData.midterm,
    paletteMap,
    canvasTheme,
    false
  );

  drawExamPanel(
    ctx,
    areaX + colW + colGap,
    areaY,
    colW,
    areaH,
    'สอบปลายภาค (Final)',
    'ไม่มีกำหนดสอบปลายภาค',
    examData.final,
    paletteMap,
    canvasTheme,
    false
  );

  if (hasNoExam) {
    drawLandscapeExtraCardsBox(
      ctx,
      areaX,
      areaY + areaH + 16,
      areaW,
      extraBoxH,
      `ไม่มีกำหนดสอบ / รอประกาศ (${examData.noExamCourses.length} วิชา)`,
      examData.noExamCourses,
      '',
      canvasTheme
    );
  }
}

function renderExamPortraitCanvas(
  ctx,
  width,
  height,
  enrolledCourses,
  title,
  presetConfig,
  renderOpts
) {
  const { canvasTheme, courseColors } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const examData = prepareExamExportData(enrolledCourses);
  const subtitleText = examData.hasAnyClash
    ? `รวม ${enrolledCourses.length} วิชา · พบวันสอบชนกัน`
    : `รวม ${enrolledCourses.length} วิชา · ${examData.totalEntries} รอบสอบ`;

  const { padX, cursorY: startY, isIpadPortrait, footerReserve } = drawPortraitShell(
    ctx,
    width,
    height,
    title,
    subtitleText,
    presetConfig,
    renderOpts,
    examData.hasAnyClash
  );
  let cursorY = startY;

  const hasNoExam = examData.noExamCourses.length > 0;
  const visibleNoExam = examData.noExamCourses.slice(0, 4);
  const hasNoExamOverflow = examData.noExamCourses.length > 4;
  const noExamLines = visibleNoExam.length + (hasNoExamOverflow ? 1 : 0);
  const noExamReserve = hasNoExam ? 78 + noExamLines * 42 : 0;

  const gapY = isIpadPortrait ? 16 : 20;
  const availableH =
    height - cursorY - footerReserve - noExamReserve - (hasNoExam ? 18 : 0);

  const midWeight = Math.max(1.2, examData.midterm.length + 0.6);
  const finWeight = Math.max(1.2, examData.final.length + 0.6);
  const totalWeight = midWeight + finWeight;
  const usableH = availableH - gapY;
  const midH = (midWeight / totalWeight) * usableH;
  const finH = (finWeight / totalWeight) * usableH;
  const panelW = width - padX * 2;

  drawExamPanel(
    ctx,
    padX,
    cursorY,
    panelW,
    midH,
    'สอบกลางภาค (Midterm)',
    'ไม่มีกำหนดสอบกลางภาค',
    examData.midterm,
    paletteMap,
    canvasTheme,
    true
  );

  cursorY += midH + gapY;

  drawExamPanel(
    ctx,
    padX,
    cursorY,
    panelW,
    finH,
    'สอบปลายภาค (Final)',
    'ไม่มีกำหนดสอบปลายภาค',
    examData.final,
    paletteMap,
    canvasTheme,
    true
  );

  cursorY += finH + 18;

  if (hasNoExam) {
    drawPortraitExtraListBox(
      ctx,
      padX,
      cursorY,
      panelW,
      noExamReserve,
      `ไม่มีกำหนดสอบ / รอประกาศ (${examData.noExamCourses.length} วิชา)`,
      examData.noExamCourses,
      '',
      canvasTheme
    );
  }
}

async function renderAndDownloadPng(
  enrolledCourses,
  options,
  kind,
  defaultTitleLabel,
  renderLandscape,
  renderPortrait
) {
  const {
    activePlan = '',
    title,
    theme = 'light',
    bgPreset = 'default',
    bgImageUrl = null,
    bgOpacity = 18,
    includeBg = true,
    courseColors = {},
  } = options;

  if (typeof document === 'undefined') {
    throw new Error('ไม่สามารถสร้างรูปภาพนอกสภาพแวดล้อมเบราว์เซอร์ได้');
  }

  const effectiveTitle =
    title || (activePlan ? `แผน ${activePlan} · ${defaultTitleLabel}` : defaultTitleLabel);

  const bgImg = includeBg && bgImageUrl ? await loadImageSafely(bgImageUrl) : null;
  const effectiveBgPreset = includeBg ? bgPreset : 'default';
  const canvasTheme = getCanvasTheme(theme, effectiveBgPreset, Boolean(bgImg));
  const bgOpacityRatio = Math.min(1, Math.max(0, (Number(bgOpacity) || 0) / 100));

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ข้ามไปใช้ฟอนต์สำรองอัตโนมัติ
    }
  }

  const presetConfig = resolvePreset(options);
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = presetConfig.width * scale;
  canvas.height = presetConfig.height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับ Canvas 2D Context');
  }

  ctx.scale(scale, scale);

  const renderOpts = {
    canvasTheme,
    courseColors,
    bgImg,
    bgOpacityRatio,
  };

  if (presetConfig.layout === 'portrait') {
    renderPortrait(
      ctx,
      presetConfig.width,
      presetConfig.height,
      enrolledCourses,
      effectiveTitle,
      presetConfig,
      renderOpts
    );
  } else {
    renderLandscape(
      ctx,
      presetConfig.width,
      presetConfig.height,
      enrolledCourses,
      effectiveTitle,
      presetConfig,
      renderOpts
    );
  }

  const filename = resolveExportFilename(presetConfig, activePlan, kind);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('ไม่สามารถแปลงภาพเป็นไฟล์ PNG ได้'));
    }, 'image/png');
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    preset: presetConfig.id,
    label: presetConfig.label,
    filename,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * สร้างและดาวน์โหลดรูปตารางเรียน PNG ความคมชัดสูง (Scale 2x)
 */
export async function exportTimetablePng(enrolledCourses = [], options = {}) {
  return renderAndDownloadPng(
    enrolledCourses,
    options,
    'schedule',
    'ตารางเรียน ม.อ.',
    renderLandscapeCanvas,
    renderPortraitCanvas
  );
}

/**
 * สร้างและดาวน์โหลดรูปตารางสอบ Midterm / Final PNG ความคมชัดสูง (Scale 2x)
 */
export async function exportExamSchedulePng(enrolledCourses = [], options = {}) {
  const result = await renderAndDownloadPng(
    enrolledCourses,
    options,
    'exam',
    'ตารางสอบ ม.อ.',
    renderExamLandscapeCanvas,
    renderExamPortraitCanvas
  );
  const examData = prepareExamExportData(enrolledCourses);
  return {
    ...result,
    examCount: examData.totalEntries,
    hasAnyClash: examData.hasAnyClash,
  };
}
