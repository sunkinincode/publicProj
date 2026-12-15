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
const DAYS_SWIMLANE_TH = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

const DAY_STRIPE_COLORS = {
  light: ['#c99318', '#c75882', '#2f8f60', '#ce6a32', '#2d74b8', '#7c4dff', '#c93b4b'],
  dark: ['#c79c3e', '#c2708f', '#529b74', '#c87e52', '#5b92c4', '#9b7bff', '#d96b77'],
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

function splitGraphemes(text) {
  const clusters = [];
  for (const ch of String(text ?? '')) {
    if (/^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]$/.test(ch) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const str = String(text ?? '').trim();
  if (!str) return [''];
  if (maxLines <= 1 || maxWidth <= 0 || ctx.measureText(str).width <= maxWidth) {
    return [truncateText(ctx, str, maxWidth)];
  }

  const tokens =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(str), (s) => s.segment)
      : splitGraphemes(str);

  const lines = [];
  let current = '';

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!current && /^\s+$/.test(token)) continue;

    const candidate = current + token;
    if (ctx.measureText(candidate.trimEnd()).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (lines.length >= maxLines - 1) {
      const rest = candidate + tokens.slice(i + 1).join('');
      lines.push(truncateText(ctx, rest.trim(), maxWidth));
      return lines;
    }

    if (current.trim()) {
      lines.push(current.trimEnd());
      current = '';
      if (/^\s+$/.test(token)) continue;
    }

    if (ctx.measureText(token.trimEnd()).width <= maxWidth) {
      current = token;
      continue;
    }

    const clusters = splitGraphemes(token);
    for (let j = 0; j < clusters.length; j += 1) {
      const ch = clusters[j];
      if (!current && /^\s+$/.test(ch)) continue;
      const next = current + ch;
      if (ctx.measureText(next.trimEnd()).width <= maxWidth) {
        current = next;
      } else if (lines.length >= maxLines - 1) {
        const rest = next + clusters.slice(j + 1).join('') + tokens.slice(i + 1).join('');
        lines.push(truncateText(ctx, rest.trim(), maxWidth));
        return lines;
      } else {
        if (current.trim()) lines.push(current.trimEnd());
        current = ch;
      }
    }
  }

  if (current.trim()) {
    lines.push(truncateText(ctx, current.trim(), maxWidth));
  }
  return lines.length > 0 ? lines.slice(0, maxLines) : [''];
}

function formatMinuteLabel(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatRoomLabel(room) {
  const cleaned = String(room ?? '').trim();
  if (!cleaned || cleaned === '-') return 'ห้อง -';
  if (/^(ห้อง|อาคาร|online\b)/i.test(cleaned)) return cleaned;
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
 * ขยายช่วงเวลาบนแกนตารางอัตโนมัติหากมีคาบเช้ากว่า 08:00 หรือดึกกว่า 20:00
 */
function getTimeBounds(enrolledCourses) {
  let startHour = 8;
  let endHour = 20;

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

function drawCourseBlock(ctx, x, y, w, h, radius, palette, lineWidth = 1.5) {
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.bg;
  ctx.fill();

  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.lineWidth = lineWidth;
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
  ctx.font = `600 21px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', cardX + 68, cardY + 45);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `600 34px ${FONT_SANS}`;
  ctx.fillText(title, cardX + 124, cardY + 45);

  ctx.font = `500 21px ${FONT_SANS}`;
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
  ctx.font = `400 16px ${FONT_SANS}`;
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
  ctx.font = `600 23px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', padX + 43, cursorY + 23);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `600 ${isIpadPortrait ? 40 : 44}px ${FONT_SANS}`;
  ctx.fillText(title, padX + 104, cursorY + 23);

  cursorY += 68;
  ctx.fillStyle = subtitleIsDanger ? canvasTheme.dangerText : canvasTheme.textSecondary;
  ctx.font = `500 26px ${FONT_SANS}`;
  ctx.fillText(subtitleText, padX, cursorY);

  cursorY += isIpadPortrait ? 38 : 44;

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bgImg ? canvasTheme.textSecondary : canvasTheme.textMuted;
  ctx.font = `400 21px ${FONT_SANS}`;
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
  ctx.font = `500 18px ${FONT_SANS}`;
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
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillText(
      truncateText(ctx, `${course.code} · Sec ${course.sec}`, itemW - 22),
      cx + 12,
      cy + 11
    );

    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `500 17px ${FONT_SANS}`;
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
    ctx.font = `500 17px ${FONT_SANS}`;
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
  ctx.font = `500 25px ${FONT_SANS}`;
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
    ctx.font = `400 23px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, lineText, boxW - 44), boxX + 22, ly);
  });

  if (hasOverflow) {
    const ly = boxY + 62 + visible.length * 42;
    ctx.fillStyle = canvasTheme.badgeText;
    ctx.font = `500 22px ${FONT_SANS}`;
    ctx.fillText(`+ อีก ${coursesList.length - 4} วิชา`, boxX + 22, ly);
  }
}

function drawLandscapeUnscheduledPillRow(
  ctx,
  boxX,
  boxY,
  boxW,
  boxH,
  unscheduledCourses,
  paletteMap,
  canvasTheme
) {
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 12);
  ctx.fillStyle = canvasTheme.rowBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = canvasTheme.gridLineSoft;
  ctx.stroke();

  const labelText = 'ออนไลน์ไม่ระบุเวลา:';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = canvasTheme.textSecondary;
  ctx.font = `500 16px ${FONT_SANS}`;
  const labelW = ctx.measureText(labelText).width;
  const centerY = boxY + boxH / 2;
  ctx.fillText(labelText, boxX + 18, centerY);

  let cursorX = boxX + 18 + labelW + 14;
  const rightLimit = boxX + boxW - 14;
  const pillH = 38;
  const pillY = boxY + (boxH - pillH) / 2;
  const gap = 10;
  const padX = 14;
  const segGap = 8;

  let drawnCount = 0;

  for (let idx = 0; idx < unscheduledCourses.length; idx += 1) {
    const course = unscheduledCourses[idx];
    const remainingIncludingCurrent = unscheduledCourses.length - idx;
    const remainingAfter = remainingIncludingCurrent - 1;

    ctx.font = `500 14px ${FONT_SANS}`;
    const overflowReserve =
      remainingAfter > 0
        ? Math.ceil(ctx.measureText(`+ อีก ${remainingAfter} วิชา`).width) + 28 + gap
        : 0;

    const palette =
      paletteMap.get(course.subjectId || course.code || String(idx)) ||
      deriveCourseCardPalette(getDefaultCourseColor(course.code, canvasTheme.mode), canvasTheme.mode);

    const codeText = String(course.code || '');
    const nameText = String(course.nameTh || course.nameEn || '');
    const secText = `Sec ${course.sec}`;

    ctx.font = `400 15px ${FONT_SANS}`;
    const codeW = ctx.measureText(codeText).width;
    ctx.font = `400 14px ${FONT_SANS}`;
    const secW = ctx.measureText(secText).width;

    const maxPillW = Math.min(460, rightLimit - cursorX - overflowReserve);
    const fixedW = padX * 2 + codeW + segGap + secW + (nameText ? segGap : 0);
    const availNameW = maxPillW - fixedW;

    if (availNameW < 30 && (!nameText ? maxPillW < padX * 2 + codeW + segGap + secW : true)) {
      break;
    }

    ctx.font = `500 15px ${FONT_SANS}`;
    const nameDisplay = nameText ? truncateText(ctx, nameText, Math.max(0, availNameW)) : '';
    const nameW = nameDisplay ? ctx.measureText(nameDisplay).width : 0;
    const pillW = Math.ceil(padX * 2 + codeW + (nameDisplay ? segGap + nameW : 0) + segGap + secW);

    if (cursorX + pillW > rightLimit - overflowReserve) {
      break;
    }

    drawCourseBlock(ctx, cursorX, pillY, pillW, pillH, 9, palette, 1.5);

    let textX = cursorX + padX;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = palette.code;
    ctx.font = `400 15px ${FONT_SANS}`;
    ctx.fillText(codeText, textX, centerY);
    textX += codeW + segGap;

    if (nameDisplay) {
      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.fillText(nameDisplay, textX, centerY);
      textX += nameW + segGap;
    }

    ctx.fillStyle = canvasTheme.textSecondary;
    ctx.font = `400 14px ${FONT_SANS}`;
    ctx.fillText(secText, textX, centerY);

    cursorX += pillW + gap;
    drawnCount += 1;
  }

  if (drawnCount < unscheduledCourses.length) {
    const remainingCount = unscheduledCourses.length - drawnCount;
    const overflowText = `+ อีก ${remainingCount} วิชา`;
    ctx.font = `500 14px ${FONT_SANS}`;
    const pillW = Math.min(Math.max(40, rightLimit - cursorX), Math.ceil(ctx.measureText(overflowText).width) + 28);
    if (pillW >= 60) {
      drawRoundedRect(ctx, cursorX, pillY, pillW, pillH, 9);
      ctx.fillStyle = canvasTheme.unscheduledOverflowBg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = canvasTheme.unscheduledOverflowBorder;
      ctx.stroke();

      ctx.fillStyle = canvasTheme.unscheduledOverflowText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateText(ctx, overflowText, pillW - 16), cursorX + pillW / 2, centerY);
    }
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

  // แถบวิชาออนไลน์ขนาดกะทัดรัดด้านล่าง (ถ้ามี)
  const unscheduledZoneH = unscheduled.length > 0 ? 64 : 0;

  const areaX = cardX + 28;
  const areaY = cardY + headerH;
  const areaW = cardW - 56;
  const areaH = cardH - headerH - footerH - unscheduledZoneH - (unscheduled.length > 0 ? 14 : 0);

  const isIpadLandscape = presetConfig.id === 'ipad-landscape';
  const dayColW = isIpadLandscape ? 140 : 148;
  const rulerH = 38;
  const trackX = areaX + dayColW;
  const trackW = areaW - dayColW;
  const hourW = trackW / timeBounds.hourCount;

  // ไม้บรรทัดเวลาด้านบน (ตรงเส้นแบ่งชั่วโมงพร้อมขีด tick เหมือน Figma)
  ctx.fillStyle = canvasTheme.textMuted;
  ctx.font = `400 16px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('วัน / เวลา', areaX + 14, areaY + 18);

  const rulerFontSize = timeBounds.hourCount > 14 ? 14 : 16;
  ctx.font = `500 ${rulerFontSize}px ${FONT_MONO}`;
  for (let h = 0; h <= timeBounds.hourCount; h += 1) {
    const tickX = trackX + h * hourW;
    const hourLabel = `${String(timeBounds.startHour + h).padStart(2, '0')}:00`;

    ctx.fillStyle = canvasTheme.textMuted;
    ctx.textBaseline = 'middle';
    if (h === 0) {
      ctx.textAlign = 'left';
    } else if (h === timeBounds.hourCount) {
      ctx.textAlign = 'right';
    } else {
      ctx.textAlign = 'center';
    }
    ctx.fillText(hourLabel, tickX, areaY + 14);

    ctx.strokeStyle = canvasTheme.gridLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tickX, areaY + rulerH - 8);
    ctx.lineTo(tickX, areaY + rulerH - 1);
    ctx.stroke();
  }

  // แถวการ์ดรายวัน (Swimlanes จ.–ศ. + ส.–อา. อัตโนมัติ)
  const lanesTopY = areaY + rulerH + 4;
  const lanesTotalH = areaH - rulerH - 4;
  const laneGap = activeDays.length > 5 ? 9 : 12;
  const laneH = (lanesTotalH - laneGap * (activeDays.length - 1)) / activeDays.length;

  activeDays.forEach(({ dayIdx }, rowIdx) => {
    const laneY = lanesTopY + rowIdx * (laneH + laneGap);
    const stripeColor = canvasTheme.dayStripes[dayIdx] || canvasTheme.brandBg;

    drawRoundedRect(ctx, areaX, laneY, areaW, laneH, 14);
    ctx.fillStyle = canvasTheme.rowBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.gridLineSoft;
    ctx.stroke();

    // เส้นประแบ่งชั่วโมงด้านใน Swimlane
    ctx.save();
    drawRoundedRect(ctx, areaX, laneY, areaW, laneH, 14);
    ctx.clip();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = canvasTheme.gridLineSoft;
    ctx.lineWidth = 1;
    for (let h = 1; h < timeBounds.hourCount; h += 1) {
      const guideX = trackX + h * hourW;
      ctx.beginPath();
      ctx.moveTo(guideX, laneY + 8);
      ctx.lineTo(guideX, laneY + laneH - 8);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    const rawSlots = [];
    const dayCourseIds = new Set();
    enrolledCourses.forEach((course, idx) => {
      (course.section?.slots || []).forEach((slot) => {
        if (slot.day === dayIdx) {
          dayCourseIds.add(course.subjectId || course.code || String(idx));
          rawSlots.push({
            course,
            slot,
            palette: paletteMap.get(course.subjectId || course.code || String(idx)),
          });
        }
      });
    });

    // ป้ายวันแบบการ์ดลอยด้านซ้าย (Floating Day Pill + แถบสีวัน + จำนวนวิชา)
    const pillPad = laneH >= 100 ? 10 : 7;
    const pillX = areaX + pillPad;
    const pillY = laneY + pillPad;
    const pillW = dayColW - pillPad * 2 - 4;
    const pillH = laneH - pillPad * 2;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
    ctx.fillStyle = canvasTheme.dayPillBg;
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
    ctx.clip();
    ctx.fillStyle = stripeColor;
    ctx.fillRect(pillX, pillY, 5, pillH);
    ctx.restore();

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.dayPillBorder;
    ctx.stroke();

    const dayLabel = DAYS_SWIMLANE_TH[dayIdx] || DAYS_TH[dayIdx];
    const daySize = laneH >= 105 ? 21 : 18;
    const countSize = laneH >= 105 ? 15 : 13;
    const pillTextGap = 4;
    const pillStackH = daySize + pillTextGap + countSize;
    const pillCenterX = pillX + pillW / 2 + 2.5;
    const pillTextTopY = pillY + (pillH - pillStackH) / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = canvasTheme.textPrimary;
    ctx.font = `500 ${daySize}px ${FONT_SANS}`;
    ctx.fillText(dayLabel, pillCenterX, pillTextTopY);

    ctx.fillStyle = canvasTheme.textMuted;
    ctx.font = `400 ${countSize}px ${FONT_SANS}`;
    ctx.fillText(`${dayCourseIds.size} วิชา`, pillCenterX, pillTextTopY + daySize + pillTextGap);

    // การ์ดรายวิชา 3 ส่วนแบบ Figma (บน: รหัสวิชา · กลาง: ชื่อรายวิชาขนาดใหญ่ · ล่าง: Sec · ห้อง)
    const laidOut = layoutDayLanes(rawSlots);
    const cardInsetY = laneH >= 105 ? 10 : 7;

    laidOut.forEach(({ course, slot, palette, laneIndex, laneCount }) => {
      const clampedStart = Math.max(timeBounds.startMinute, slot.start);
      const clampedEnd = Math.min(timeBounds.endMinute, slot.end);
      if (clampedEnd <= clampedStart) return;

      const x =
        trackX +
        ((clampedStart - timeBounds.startMinute) / timeBounds.totalMinutes) * trackW +
        3;
      const w = ((clampedEnd - clampedStart) / timeBounds.totalMinutes) * trackW - 6;
      const laneInnerH = (laneH - cardInsetY * 2) / laneCount;
      const y = laneY + cardInsetY + laneIndex * laneInnerH + (laneCount > 1 ? 2 : 0);
      const h = laneInnerH - (laneCount > 1 ? 4 : 0);

      drawCourseBlock(ctx, x, y, Math.max(w, 24), Math.max(h, 24), 11, palette);

      const padX = w < 170 ? 9 : 13;
      const availW = Math.max(w - padX * 2, 10);
      const codeText = String(course.code || '');
      const nameText = course.nameTh || course.nameEn || '';
      const rawRoom = String(course.section?.room ?? '').trim();
      const roomText = !rawRoom || rawRoom === '-' ? 'ห้อง -' : rawRoom;
      const metaText = `Sec ${course.sec} · ${roomText}`;

      if (laneCount === 1 && h >= 92) {
        const padY = h >= 115 ? 12 : 9;

        // แถวบน: รหัสวิชาขนาดคงที่ 16px (ปกติ) เท่ากันทุกวิชา
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = palette.code;
        ctx.font = `400 16px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, codeText, availW), x + padX, y + padY);

        // แถวล่าง: Sec · ห้อง ขนาดคงที่ 15px (ปกติ) ชิดขอบล่างเท่ากันทุกวิชา
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = canvasTheme.textSecondary;
        ctx.font = `400 15px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, metaText, availW), x + padX, y + h - padY);

        // โซนกลาง: ชื่อรายวิชาขนาดคงที่ 20px (Medium) เท่ากันทุกวิชา (ตัดขึ้นสูงสุด 2 บรรทัด)
        const nameTopY = y + padY + 16 + 6;
        const bottomTopY = y + h - padY - 15;
        const middleAvailH = bottomTopY - nameTopY - 4;
        const lineGap = 4;
        const maxNameLines = middleAvailH >= 44 ? 2 : 1;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = canvasTheme.textPrimary;
        ctx.font = `500 20px ${FONT_SANS}`;
        const wrapped = wrapTextLines(ctx, nameText, availW, maxNameLines);
        wrapped.forEach((line, idx) => {
          ctx.fillText(line, x + padX, nameTopY + idx * (20 + lineGap));
        });
      } else if (laneCount === 1 && h >= 68) {
        const padY = 8;

        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = palette.code;
        ctx.font = `400 14px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, codeText, availW), x + padX, y + padY);

        ctx.fillStyle = canvasTheme.textPrimary;
        ctx.font = `500 16px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, nameText, availW), x + padX, y + padY + 14 + 3);

        ctx.textBaseline = 'bottom';
        ctx.fillStyle = canvasTheme.textSecondary;
        ctx.font = `400 13px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, metaText, availW), x + padX, y + h - padY);
      } else {
        const compactTitle = `${codeText} · ${nameText}`;
        const compactMeta = `Sec ${course.sec} · ${roomText}`;
        const line1Size = 13;
        const line2Size = 11;
        const gap = 4;
        const stackH = line1Size + (h >= 38 ? gap + line2Size : 0);
        const topY = y + Math.max(4, (h - stackH) / 2);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.code;
        ctx.font = `500 ${line1Size}px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, compactTitle, availW), x + padX, topY);
        if (h >= 38) {
          ctx.fillStyle = canvasTheme.textSecondary;
          ctx.font = `400 ${line2Size}px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, compactMeta, availW), x + padX, topY + line1Size + gap);
        }
      }
    });
  });

  if (unscheduled.length > 0) {
    drawLandscapeUnscheduledPillRow(
      ctx,
      areaX,
      areaY + areaH + 14,
      areaW,
      unscheduledZoneH,
      unscheduled,
      paletteMap,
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

  const portraitInnerPad = 12;
  const portraitItemGap = 10;
  let minItemH = Infinity;
  dayGroups.forEach((group, idx) => {
    if (group.items.length === 0) return;
    const boxH = (weights[idx] / totalWeight) * usableH;
    const itemH =
      (boxH - portraitInnerPad * 2 - portraitItemGap * (group.items.length - 1)) /
      group.items.length;
    if (itemH < minItemH) minItemH = itemH;
  });
  const portraitTier =
    minItemH >= 104 ? 'tall' : minItemH >= 74 ? 'medium' : minItemH >= 52 ? 'compact' : 'tight';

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
    ctx.font = `500 28px ${FONT_SANS}`;
    ctx.fillText(group.dayName, padX + labelW / 2 + 4, cursorY + boxH / 2);

    const contentX = padX + labelW + 20;
    const contentW = boxW - labelW - 40;

    if (group.items.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = canvasTheme.textMuted;
      ctx.font = `400 24px ${FONT_SANS}`;
      ctx.fillText('ไม่มีคาบเรียนในวันนี้', contentX, cursorY + boxH / 2);
    } else {
      const innerPad = portraitInnerPad;
      const itemGap = portraitItemGap;
      const itemH =
        (boxH - innerPad * 2 - itemGap * (group.items.length - 1)) / group.items.length;

      group.items.forEach(({ course, slot, palette }, itemIdx) => {
        const iy = cursorY + innerPad + itemIdx * (itemH + itemGap);
        drawCourseBlock(ctx, contentX, iy, contentW, itemH, 12, palette);

        const timeText =
          slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`;
        const innerPadX = 18;
        const availW = Math.max(contentW - innerPadX * 2, 60);
        const headerLine = `${timeText}  ·  ${course.code} (Sec ${course.sec})`;
        const nameLine = course.nameTh || course.nameEn || '';
        const roomLine = formatRoomLabel(course.section?.room);

        ctx.textAlign = 'left';

        if (portraitTier === 'tall') {
          const lineGap = Math.max(7, Math.min(12, Math.round((itemH - 68) / 4)));
          const stackH = 68 + lineGap * 2;
          const topY = iy + Math.max(8, (itemH - stackH) / 2);

          ctx.textBaseline = 'top';
          ctx.fillStyle = palette.code;
          ctx.font = `400 24px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, headerLine, availW), contentX + innerPadX, topY);

          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.font = `500 23px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, nameLine, availW), contentX + innerPadX, topY + 24 + lineGap);

          ctx.fillStyle = canvasTheme.textSecondary;
          ctx.font = `400 21px ${FONT_SANS}`;
          ctx.fillText(
            truncateText(ctx, roomLine, availW),
            contentX + innerPadX,
            topY + 24 + lineGap + 23 + lineGap
          );
        } else if (portraitTier === 'medium') {
          const lineGap = Math.max(5, Math.min(9, Math.round((itemH - 58) / 4)));
          const stackH = 58 + lineGap * 2;
          const topY = iy + Math.max(6, (itemH - stackH) / 2);

          ctx.textBaseline = 'top';
          ctx.fillStyle = palette.code;
          ctx.font = `400 20px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, headerLine, availW), contentX + innerPadX, topY);

          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.font = `500 20px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, nameLine, availW), contentX + innerPadX, topY + 20 + lineGap);

          ctx.fillStyle = canvasTheme.textSecondary;
          ctx.font = `400 18px ${FONT_SANS}`;
          ctx.fillText(
            truncateText(ctx, roomLine, availW),
            contentX + innerPadX,
            topY + 20 + lineGap + 20 + lineGap
          );
        } else if (portraitTier === 'compact') {
          const line2 = `${nameLine} · ${roomLine}`;
          const gap = 5;
          const stackH = 38;
          const topY = iy + Math.max(4, (itemH - stackH) / 2);

          ctx.textBaseline = 'top';
          ctx.fillStyle = palette.code;
          ctx.font = `400 17px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, headerLine, availW), contentX + innerPadX, topY);

          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.font = `500 16px ${FONT_SANS}`;
          ctx.fillText(truncateText(ctx, line2, availW), contentX + innerPadX, topY + 17 + gap);
        } else {
          ctx.textBaseline = 'middle';
          ctx.fillStyle = palette.code;
          ctx.font = `500 16px ${FONT_SANS}`;
          ctx.fillText(
            truncateText(
              ctx,
              `${timeText} · ${course.code} ${nameLine} (Sec ${course.sec}) · ${roomLine}`,
              contentW - 32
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
      unscheduled,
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
  ctx.font = `500 ${isPortrait ? 32 : 28}px ${FONT_SANS}`;
  ctx.fillText(panelTitle, x + 22, y + headerH / 2);

  const countText = `${entries.length} รายการ`;
  ctx.font = `500 ${isPortrait ? 20 : 18}px ${FONT_SANS}`;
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
    ctx.font = `400 ${isPortrait ? 24 : 21}px ${FONT_SANS}`;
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
    cardH >= (isPortrait ? 120 : 110) ? '3line' : cardH >= (isPortrait ? 88 : 80) ? '2line' : '1line';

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

    drawCourseBlock(ctx, x + bodyPad, cy, bodyW, cardH, isPortrait ? 14 : 11, cardPalette, entry.isClash ? 2 : 1.5);

    const innerPadX = isPortrait ? 18 : 16;
    const innerX = x + bodyPad + innerPadX;
    let rightReserve = innerPadX;

    const uniformSize =
      layoutMode === '3line'
        ? isPortrait
          ? 26
          : 22
        : layoutMode === '2line'
          ? isPortrait
            ? 23
            : 20
          : isPortrait
            ? 21
            : 18;
    const lineGap =
      layoutMode === '3line'
        ? Math.max(10, Math.min(isPortrait ? 18 : 16, Math.round((cardH - uniformSize * 3) / 4)))
        : layoutMode === '2line'
          ? Math.max(10, Math.min(isPortrait ? 16 : 14, Math.round((cardH - uniformSize * 2) / 3)))
          : 0;

    const totalStackH =
      layoutMode === '3line'
        ? uniformSize * 3 + lineGap * 2
        : layoutMode === '2line'
          ? uniformSize * 2 + lineGap
          : uniformSize;
    const topY = cy + (cardH - totalStackH) / 2;

    if (entry.isClash) {
      const clashLabel = 'สอบชน';
      ctx.font = `500 ${isPortrait ? 18 : 15}px ${FONT_SANS}`;
      const clashW = ctx.measureText(clashLabel).width + 22;
      const clashH = isPortrait ? 30 : 26;
      const clashX = x + bodyPad + bodyW - clashW - 14;
      const clashY =
        layoutMode === '1line'
          ? cy + (cardH - clashH) / 2
          : Math.max(cy + 8, topY + (uniformSize - clashH) / 2);
      drawRoundedRect(ctx, clashX, clashY, clashW, clashH, clashH / 2);
      ctx.fillStyle = canvasTheme.dangerText;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(clashLabel, clashX + clashW / 2, clashY + clashH / 2);
      rightReserve = clashW + 26;
    }

    const availTopW = Math.max(bodyW - innerPadX - rightReserve, 60);
    const availFullW = Math.max(bodyW - innerPadX * 2, 60);
    const dateLine = `${entry.dateKey} · ${entry.timeText}`;
    const courseLine = `${entry.code} · ${entry.nameTh || ''}`;
    const metaLine = `Sec ${entry.sec} · ${formatRoomLabel(entry.room)}`;

    ctx.textAlign = 'left';

    if (layoutMode === '3line') {
      ctx.textBaseline = 'top';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `400 ${uniformSize}px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, dateLine, availTopW), innerX, topY);

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `500 ${uniformSize}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, courseLine, availFullW),
        innerX,
        topY + uniformSize + lineGap
      );

      ctx.fillStyle = canvasTheme.textSecondary;
      ctx.font = `400 ${uniformSize}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, metaLine, availFullW),
        innerX,
        topY + (uniformSize + lineGap) * 2
      );
    } else if (layoutMode === '2line') {
      ctx.textBaseline = 'top';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `400 ${uniformSize}px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, dateLine, availTopW), innerX, topY);

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `500 ${uniformSize}px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, `${courseLine} · ${metaLine}`, availFullW),
        innerX,
        topY + uniformSize + lineGap
      );
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cardPalette.code;
      ctx.font = `400 ${uniformSize}px ${FONT_SANS}`;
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
    ctx.font = `500 ${isPortrait ? 22 : 18}px ${FONT_SANS}`;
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
