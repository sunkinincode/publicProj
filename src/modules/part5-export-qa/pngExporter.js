/**
 * ตัวส่งออกรูปภาพตารางเรียนความคมชัดสูง (PNG 2x HD) ด้วย HTML5 Canvas API
 * รองรับ 4 สัดส่วนมาตรฐาน:
 * - desktop (16:9 · 3840×2160px)
 * - ipad-landscape (4:3 · 3200×2400px)
 * - ipad-portrait (3:4 · 2400×3200px)
 * - mobile (9:16 · 2160×3840px)
 * รองรับ Light/Dark Mode, สีการ์ดวิชาเฉพาะรายวิชา, สี/รูปพื้นหลังเว็บ (IndexedDB)
 * รวมถึงคาบเรียนวันเสาร์–อาทิตย์ และช่วงเวลานอก 08:00–21:00 อัตโนมัติ
 * โมดูลส่วนที่ 5 (คนที่ 5: Export & QA Lead)
 */

import {
  deriveCourseCardPalette,
  getDefaultCourseColor,
  getWebBgPreset,
} from '../part1-ui/colorUtils.js';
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
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';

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
      gridBg: hasBgImage ? 'rgba(35, 35, 35, 0.82)' : presetPalette.sheet,
      headerBg: hasBgImage ? 'rgba(25, 25, 25, 0.86)' : '#1f1f1f',
      rowBg: hasBgImage ? 'rgba(25, 25, 25, 0.82)' : '#1e1e1e',
      dayPillBg: hasBgImage ? 'rgba(35, 35, 35, 0.88)' : '#232323',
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
    gridBg: hasBgImage ? 'rgba(255, 255, 255, 0.82)' : presetPalette.sheet,
    headerBg: hasBgImage ? 'rgba(247, 247, 248, 0.86)' : '#f7f7f8',
    rowBg: hasBgImage ? 'rgba(247, 247, 248, 0.86)' : '#f7f7f8',
    dayPillBg: hasBgImage ? 'rgba(255, 255, 255, 0.88)' : '#ffffff',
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

export function resolveExportFilename(presetConfig, activePlan = '') {
  const planToken = String(activePlan ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const baseName = presetConfig?.filename || 'psu-schedule-desktop-16x9.png';
  const withPlan = planToken
    ? baseName.replace(/^psu-schedule-/, `psu-schedule-plan-${planToken}-`)
    : baseName;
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

function drawCourseBlock(ctx, x, y, w, h, radius, palette) {
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.bg;
  ctx.fill();

  // แถบสีด้านซ้าย 4px ตาม Figma Part 1
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(x, y, 4, h);
  ctx.restore();

  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.border;
  ctx.stroke();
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
  const { canvasTheme, courseColors, bgImg, bgOpacityRatio } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const activeDays = getActiveDays(enrolledCourses);
  const timeBounds = getTimeBounds(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);

  // พื้นหลังหลัก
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

  // Header
  const headerH = 88;
  drawRoundedRect(ctx, cardX + 28, cardY + 24, 72, 38, 9);
  ctx.fillStyle = canvasTheme.brandBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.brandText;
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', cardX + 64, cardY + 43);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `700 30px ${FONT_SANS}`;
  ctx.fillText(title, cardX + 116, cardY + 43);

  const summaryText = `${enrolledCourses.length} วิชา · ${totalCredits} หน่วยกิต`;
  ctx.font = `600 18px ${FONT_SANS}`;
  const badgeW = ctx.measureText(summaryText).width + 38;
  const badgeX = cardX + cardW - 28 - badgeW;
  drawRoundedRect(ctx, badgeX, cardY + 24, badgeW, 38, 19);
  ctx.fillStyle = canvasTheme.badgeBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(summaryText, badgeX + badgeW / 2, cardY + 43);

  // โซนวิชาออนไลน์ด้านล่าง (ถ้ามี)
  const unscheduledZoneH = unscheduled.length > 0 ? 120 : 0;
  const footerH = 40;

  const gridX = cardX + 28;
  const gridY = cardY + headerH;
  const gridW = cardW - 56;
  const gridH = cardH - headerH - footerH - unscheduledZoneH - (unscheduled.length > 0 ? 16 : 0);

  const dayColW = 128;
  const hourHeaderH = 46;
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
  ctx.font = `700 ${timeBounds.hourCount > 14 ? 13 : 15}px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('วัน / เวลา', gridX + dayColW / 2, gridY + hourHeaderH / 2);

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
    ctx.fillRect(gridX, rowY, 5, rowH);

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
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dayName, gridX + dayColW / 2 + 2, rowY + rowH / 2);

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

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      if (laneCount === 1 && h >= 72) {
        ctx.fillStyle = palette.code;
        ctx.font = `700 15px ${FONT_MONO}`;
        ctx.fillText(
          truncateText(ctx, `${course.code} (Sec ${course.sec})`, availW),
          x + innerPadX,
          y + 10
        );

        ctx.fillStyle = canvasTheme.textPrimary;
        ctx.font = `600 15px ${FONT_SANS}`;
        ctx.fillText(
          truncateText(ctx, course.nameTh || course.nameEn || '', availW),
          x + innerPadX,
          y + 34
        );

        ctx.fillStyle = canvasTheme.textSecondary;
        ctx.font = `500 13px ${FONT_MONO}`;
        const meta = `${slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`} · ${course.section?.room || '-'}`;
        ctx.fillText(truncateText(ctx, meta, availW), x + innerPadX, y + h - 24);
      } else {
        ctx.fillStyle = palette.code;
        ctx.font = `700 13px ${FONT_MONO}`;
        ctx.fillText(
          truncateText(ctx, `${course.code} · ${course.nameTh || ''}`, availW),
          x + innerPadX,
          y + 6
        );
        if (h >= 40) {
          ctx.fillStyle = canvasTheme.textSecondary;
          ctx.font = `500 12px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `Sec ${course.sec} · ${course.section?.room || '-'}`, availW),
            x + innerPadX,
            y + 24
          );
        }
      }
    });
  });

  ctx.restore();

  // กล่องวิชาออนไลน์ / ไม่ระบุวัน-เวลา (แสดงสูงสุด 4 การ์ด ถ้าเกินให้สรุปการ์ดที่ 4 เป็น "+ อีก N วิชา")
  if (unscheduled.length > 0) {
    const boxY = gridY + gridH + 16;
    drawRoundedRect(ctx, gridX, boxY, gridW, unscheduledZoneH, 12);
    ctx.fillStyle = canvasTheme.headerBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = canvasTheme.gridLine;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = canvasTheme.textSecondary;
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillText(
      `รายวิชาออนไลน์ / ไม่ระบุวัน-เวลาเรียน (${unscheduled.length} วิชา)`,
      gridX + 16,
      boxY + 12
    );

    const hasOverflow = unscheduled.length > 4;
    const displayList = hasOverflow ? unscheduled.slice(0, 3) : unscheduled;
    const cardSlots = hasOverflow ? 4 : displayList.length;
    const gap = 12;
    const itemW = (gridW - 32 - gap * (cardSlots - 1)) / cardSlots;

    displayList.forEach((course, idx) => {
      const cx = gridX + 16 + idx * (itemW + gap);
      const cy = boxY + 42;
      drawRoundedRect(ctx, cx, cy, itemW, 62, 8);
      ctx.fillStyle = canvasTheme.unscheduledCardBg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = canvasTheme.gridLine;
      ctx.stroke();

      ctx.fillStyle = canvasTheme.badgeText;
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillText(
        truncateText(ctx, `${course.code} · Sec ${course.sec}`, itemW - 20),
        cx + 10,
        cy + 10
      );

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `600 14px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, `${course.nameTh || ''} (${course.section?.room || 'ONLINE'})`, itemW - 20),
        cx + 10,
        cy + 33
      );
    });

    if (hasOverflow) {
      const remaining = unscheduled.slice(3);
      const cx = gridX + 16 + 3 * (itemW + gap);
      const cy = boxY + 42;
      drawRoundedRect(ctx, cx, cy, itemW, 62, 8);
      ctx.fillStyle = canvasTheme.unscheduledOverflowBg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = canvasTheme.unscheduledOverflowBorder;
      ctx.stroke();

      ctx.fillStyle = canvasTheme.unscheduledOverflowText;
      ctx.font = `700 14px ${FONT_SANS}`;
      ctx.fillText(`+ อีก ${remaining.length} วิชา`, cx + 12, cy + 10);

      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `500 13px ${FONT_MONO}`;
      ctx.fillText(
        truncateText(ctx, remaining.map((c) => c.code).join(', '), itemW - 24),
        cx + 12,
        cy + 33
      );
    }
  }

  // Footer
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = canvasTheme.textMuted;
  ctx.font = `500 13px ${FONT_SANS}`;
  const nowStr = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  ctx.fillText(
    `สร้างจาก PSU Class Schedule · ${presetConfig.footerTag} · ${nowStr}`,
    cardX + cardW - 28,
    cardY + cardH - 18
  );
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
  const { canvasTheme, courseColors, bgImg, bgOpacityRatio } = renderOpts;
  const paletteMap = getCoursePaletteMap(enrolledCourses, courseColors, canvasTheme.mode);
  const activeDays = getActiveDays(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);
  const isIpadPortrait = presetConfig.id === 'ipad-portrait';

  // พื้นหลังแนวตั้ง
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
  let cursorY = presetConfig.topSafePad || 120; // เผื่อ Safe area ด้านบนสำหรับนาฬิกาหน้าจอล็อก

  // Header
  drawRoundedRect(ctx, padX, cursorY, 78, 42, 10);
  ctx.fillStyle = canvasTheme.brandBg;
  ctx.fill();
  ctx.fillStyle = canvasTheme.brandText;
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', padX + 39, cursorY + 21);

  ctx.textAlign = 'left';
  ctx.fillStyle = canvasTheme.textPrimary;
  ctx.font = `700 ${isIpadPortrait ? 36 : 38}px ${FONT_SANS}`;
  ctx.fillText(title, padX + 96, cursorY + 21);

  cursorY += 62;
  ctx.fillStyle = canvasTheme.textSecondary;
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(`รวม ${enrolledCourses.length} รายวิชา · ${totalCredits} หน่วยกิต`, padX, cursorY);

  cursorY += isIpadPortrait ? 34 : 42;

  // คำนวณพื้นที่กล่องวิชาออนไลน์แบบยืดหยุ่นตามจำนวนวิชา
  const visibleUnscheduled = unscheduled.slice(0, 4);
  const hasOverflow = unscheduled.length > 4;
  const unscheduledLines = visibleUnscheduled.length + (hasOverflow ? 1 : 0);
  const unscheduledReserve = unscheduled.length > 0 ? 70 + unscheduledLines * 36 : 0;
  const footerReserve = 66;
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

    const labelW = isIpadPortrait ? 160 : 148;
    ctx.save();
    drawRoundedRect(ctx, padX, cursorY, boxW, boxH, 18);
    ctx.clip();
    ctx.fillStyle = canvasTheme.rowBg;
    ctx.fillRect(padX, cursorY, labelW, boxH);
    ctx.fillStyle = stripeColor;
    ctx.fillRect(padX, cursorY, 7, boxH);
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
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(group.dayName, padX + labelW / 2 + 3, cursorY + boxH / 2);

    const contentX = padX + labelW + 20;
    const contentW = boxW - labelW - 40;

    if (group.items.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = canvasTheme.textMuted;
      ctx.font = `500 21px ${FONT_SANS}`;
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

        if (itemH >= 72) {
          ctx.fillStyle = palette.code;
          ctx.font = `700 21px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `${timeText}  |  ${course.code} (Sec ${course.sec})`, contentW - 32),
            contentX + 18,
            iy + itemH * 0.34
          );

          ctx.font = `600 20px ${FONT_SANS}`;
          ctx.fillStyle = canvasTheme.textPrimary;
          ctx.fillText(
            truncateText(
              ctx,
              `${course.nameTh || ''} · ห้อง ${course.section?.room || '-'}`,
              contentW - 32
            ),
            contentX + 18,
            iy + itemH * 0.69
          );
        } else {
          ctx.fillStyle = palette.code;
          ctx.font = `700 18px ${FONT_SANS}`;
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

  // โซนวิชาออนไลน์ / ไม่ระบุเวลา (แสดงรายวิชาทีละบรรทัดพร้อมห้องเรียนจริง)
  if (unscheduled.length > 0) {
    const uW = width - padX * 2;
    const uH = unscheduledReserve;
    drawRoundedRect(ctx, padX, cursorY, uW, uH, 18);
    ctx.fillStyle = canvasTheme.unscheduledCardBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = canvasTheme.dayPillBorder;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = canvasTheme.badgeText;
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(
      `วิชาออนไลน์ / ไม่ระบุเวลา (${unscheduled.length} วิชา)`,
      padX + 22,
      cursorY + 18
    );

    visibleUnscheduled.forEach((course, idx) => {
      const ly = cursorY + 56 + idx * 36;
      const roomText = course.section?.room || 'ONLINE';
      const lineText = `${course.code} (Sec ${course.sec}) · ${course.nameTh || ''} · ${roomText}`;
      ctx.fillStyle = canvasTheme.textPrimary;
      ctx.font = `500 19px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, lineText, uW - 44), padX + 22, ly);
    });

    if (hasOverflow) {
      const ly = cursorY + 56 + visibleUnscheduled.length * 36;
      ctx.fillStyle = canvasTheme.badgeText;
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.fillText(`+ อีก ${unscheduled.length - 4} วิชา`, padX + 22, ly);
    }
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = canvasTheme.textMuted;
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(`PSU Class Schedule · ${presetConfig.footerTag}`, width / 2, height - 34);
}

/**
 * สร้างและดาวน์โหลดรูปตารางเรียน PNG ความคมชัดสูง (Scale 2x)
 */
export async function exportTimetablePng(enrolledCourses = [], options = {}) {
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
    title || (activePlan ? `แผน ${activePlan} · ตารางเรียน ม.อ.` : 'ตารางเรียน ม.อ.');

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
    renderPortraitCanvas(
      ctx,
      presetConfig.width,
      presetConfig.height,
      enrolledCourses,
      effectiveTitle,
      presetConfig,
      renderOpts
    );
  } else {
    renderLandscapeCanvas(
      ctx,
      presetConfig.width,
      presetConfig.height,
      enrolledCourses,
      effectiveTitle,
      presetConfig,
      renderOpts
    );
  }

  const filename = resolveExportFilename(presetConfig, activePlan);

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
