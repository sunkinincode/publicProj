/**
 * ตัวส่งออกรูปภาพตารางเรียนความคมชัดสูง (PNG 2x HD) ด้วย HTML5 Canvas API
 * รองรับทั้งแนวนอน (Desktop) และแนวตั้ง 9:16 (วอลเปเปอร์มือถือ)
 * โมดูลส่วนที่ 5 (คนที่ 5: Export & QA Lead)
 */

import { sanitizeFilename } from './icsGenerator';

const DAYS_TH = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'];
const START_MINUTE = 8 * 60; // 08:00
const END_MINUTE = 21 * 60; // 21:00
const TOTAL_MINUTES = END_MINUTE - START_MINUTE; // 780 นาที

const COURSE_PALETTE = [
  { bg: '#ccfbf1', border: '#0f766e', text: '#134e4a', sub: '#0f766e' },
  { bg: '#e0f2fe', border: '#0369a1', text: '#0c4a6e', sub: '#0369a1' },
  { bg: '#e0e7ff', border: '#4338ca', text: '#312e81', sub: '#4338ca' },
  { bg: '#fef3c7', border: '#b45309', text: '#78350f', sub: '#b45309' },
  { bg: '#ffe4e6', border: '#be123c', text: '#881337', sub: '#be123c' },
  { bg: '#ede9fe', border: '#6d28d9', text: '#4c1d95', sub: '#6d28d9' },
];

const FONT_SANS = '"IBM Plex Sans Thai", "Noto Sans Thai", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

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

  // หาจำนวนเลนสูงสุดในช่วงเวลาที่ทับซ้อนกันสำหรับแต่ละรายการ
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

function getCoursePaletteMap(enrolledCourses) {
  const map = new Map();
  enrolledCourses.forEach((course, idx) => {
    const key = course.subjectId || course.code || String(idx);
    if (!map.has(key)) {
      map.set(key, COURSE_PALETTE[map.size % COURSE_PALETTE.length]);
    }
  });
  return map;
}

function renderLandscapeCanvas(ctx, width, height, enrolledCourses, title) {
  const paletteMap = getCoursePaletteMap(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);

  // พื้นหลังหลัก
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, width, height);

  const pad = 36;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Header
  const headerH = 84;
  drawRoundedRect(ctx, cardX + 28, cardY + 24, 68, 36, 8);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', cardX + 62, cardY + 42);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText(title, cardX + 112, cardY + 42);

  // Summary badge
  const summaryText = `${enrolledCourses.length} วิชา · ${totalCredits} หน่วยกิต`;
  ctx.font = `600 17px ${FONT_SANS}`;
  const badgeW = ctx.measureText(summaryText).width + 36;
  const badgeX = cardX + cardW - 28 - badgeW;
  drawRoundedRect(ctx, badgeX, cardY + 24, badgeW, 36, 18);
  ctx.fillStyle = '#ccfbf1';
  ctx.fill();
  ctx.fillStyle = '#0f766e';
  ctx.textAlign = 'center';
  ctx.fillText(summaryText, badgeX + badgeW / 2, cardY + 42);

  // โซนวิชาออนไลน์ด้านล่าง (ถ้ามี)
  const unscheduledZoneH = unscheduled.length > 0 ? 116 : 0;
  const footerH = 38;

  const gridX = cardX + 28;
  const gridY = cardY + headerH;
  const gridW = cardW - 56;
  const gridH = cardH - headerH - footerH - unscheduledZoneH - (unscheduled.length > 0 ? 16 : 0);

  const dayColW = 112;
  const hourHeaderH = 44;
  const trackW = gridW - dayColW;
  const rowH = (gridH - hourHeaderH) / 5;
  const hourW = trackW / 13;

  // กรอบตาราง
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // แถวหัวเวลา
  ctx.save();
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 12);
  ctx.clip();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(gridX, gridY, gridW, hourHeaderH);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gridX, gridY + hourHeaderH);
  ctx.lineTo(gridX + gridW, gridY + hourHeaderH);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('วัน / เวลา', gridX + dayColW / 2, gridY + hourHeaderH / 2);

  for (let h = 0; h < 13; h++) {
    const colX = gridX + dayColW + h * hourW;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(colX, gridY);
    ctx.lineTo(colX, gridY + gridH);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillText(`${String(8 + h).padStart(2, '0')}:00`, colX + hourW / 2, gridY + hourHeaderH / 2);
  }

  // แถววัน จันทร์ - ศุกร์
  DAYS_TH.forEach((dayName, dayIdx) => {
    const rowY = gridY + hourHeaderH + dayIdx * rowH;

    // พื้นหลังคอลัมน์ชื่อวัน
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(gridX, rowY, dayColW, rowH);

    // เส้นแบ่งแถว
    if (dayIdx > 0) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gridX, rowY);
      ctx.lineTo(gridX + gridW, rowY);
      ctx.stroke();
    }

    // เส้นแนวตั้งแบ่งคอลัมน์วัน
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gridX + dayColW, rowY);
    ctx.lineTo(gridX + dayColW, rowY + rowH);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dayName, gridX + dayColW / 2, rowY + rowH / 2);

    // รวบรวมคาบเรียนของวันนี้
    const rawSlots = [];
    enrolledCourses.forEach((course, idx) => {
      (course.section?.slots || []).forEach((slot) => {
        if (slot.day === dayIdx) {
          rawSlots.push({ course, slot, palette: paletteMap.get(course.subjectId || course.code || String(idx)) });
        }
      });
    });

    const laidOut = layoutDayLanes(rawSlots);
    laidOut.forEach(({ course, slot, palette, laneIndex, laneCount }) => {
      const clampedStart = Math.max(START_MINUTE, slot.start);
      const clampedEnd = Math.min(END_MINUTE, slot.end);
      if (clampedEnd <= clampedStart) return;

      const x = gridX + dayColW + ((clampedStart - START_MINUTE) / TOTAL_MINUTES) * trackW + 3;
      const w = ((clampedEnd - clampedStart) / TOTAL_MINUTES) * trackW - 6;
      const laneH = (rowH - 12) / laneCount;
      const y = rowY + 6 + laneIndex * laneH + 2;
      const h = laneH - 4;

      drawRoundedRect(ctx, x, y, Math.max(w, 24), Math.max(h, 24), 10);
      ctx.fillStyle = palette.bg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.border;
      ctx.stroke();

      const innerPadX = 10;
      const availW = Math.max(w - innerPadX * 2, 10);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.text;

      if (laneCount === 1 && h >= 72) {
        ctx.font = `700 15px ${FONT_MONO}`;
        ctx.fillText(truncateText(ctx, `${course.code} (Sec ${course.sec})`, availW), x + innerPadX, y + 10);

        ctx.font = `600 15px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, course.nameTh || course.nameEn || '', availW), x + innerPadX, y + 34);

        ctx.fillStyle = palette.sub;
        ctx.font = `500 13px ${FONT_MONO}`;
        const meta = `${slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`} · ${course.section?.room || '-'}`;
        ctx.fillText(truncateText(ctx, meta, availW), x + innerPadX, y + h - 24);
      } else {
        ctx.font = `700 13px ${FONT_MONO}`;
        ctx.fillText(truncateText(ctx, `${course.code} · ${course.nameTh || ''}`, availW), x + innerPadX, y + 6);
        if (h >= 40) {
          ctx.fillStyle = palette.sub;
          ctx.font = `500 12px ${FONT_MONO}`;
          ctx.fillText(truncateText(ctx, `Sec ${course.sec} · ${course.section?.room || '-'}`, availW), x + innerPadX, y + 24);
        }
      }
    });
  });

  ctx.restore();

  // กล่องวิชาออนไลน์ / ไม่ระบุวัน-เวลา
  if (unscheduled.length > 0) {
    const boxY = gridY + gridH + 16;
    drawRoundedRect(ctx, gridX, boxY, gridW, unscheduledZoneH, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#475569';
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillText(`รายวิชาออนไลน์ / ไม่ระบุวัน-เวลาเรียน (${unscheduled.length} วิชา)`, gridX + 16, boxY + 12);

    const cardCount = Math.min(unscheduled.length, 4);
    const gap = 12;
    const itemW = (gridW - 32 - gap * (cardCount - 1)) / cardCount;
    unscheduled.slice(0, 4).forEach((course, idx) => {
      const cx = gridX + 16 + idx * (itemW + gap);
      const cy = boxY + 42;
      drawRoundedRect(ctx, cx, cy, itemW, 60, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      ctx.fillStyle = '#0f766e';
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillText(truncateText(ctx, `${course.code} · Sec ${course.sec}`, itemW - 20), cx + 10, cy + 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = `600 14px ${FONT_SANS}`;
      ctx.fillText(
        truncateText(ctx, `${course.nameTh || ''} (${course.section?.room || 'ONLINE'})`, itemW - 20),
        cx + 10,
        cy + 32
      );
    });
  }

  // Footer
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 13px ${FONT_SANS}`;
  const nowStr = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
  ctx.fillText(`สร้างจาก ม.อ. จัดตารางเรียน · ${nowStr}`, cardX + cardW - 28, cardY + cardH - 18);
}

function renderPortraitCanvas(ctx, width, height, enrolledCourses, title) {
  const paletteMap = getCoursePaletteMap(enrolledCourses);
  const unscheduled = enrolledCourses.filter(
    (c) => !c.section?.slots || c.section.slots.length === 0
  );
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + (Number(c.creditNum) || 0), 0);

  // พื้นหลังแบบวอลเปเปอร์มือถือ
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#f0fdfa');
  grad.addColorStop(0.35, '#f8fafc');
  grad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const padX = 56;
  let cursorY = 128; // เผื่อ Safe area ด้านบนสำหรับนาฬิกาหน้าจอล็อกมือถือ

  // Header
  drawRoundedRect(ctx, padX, cursorY, 76, 40, 10);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSU', padX + 38, cursorY + 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 38px ${FONT_SANS}`;
  ctx.fillText(title, padX + 94, cursorY + 20);

  cursorY += 62;
  ctx.fillStyle = '#475569';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(`รวม ${enrolledCourses.length} รายวิชา · ${totalCredits} หน่วยกิต`, padX, cursorY);

  cursorY += 44;

  // คำนวณพื้นที่สำหรับ 5 วัน + โซนออนไลน์
  const footerReserve = 72;
  const unscheduledReserve = unscheduled.length > 0 ? 185 : 0;
  const availableH = height - cursorY - footerReserve - unscheduledReserve;

  const dayGroups = DAYS_TH.map((dayName, dayIdx) => {
    const items = [];
    enrolledCourses.forEach((course, idx) => {
      (course.section?.slots || []).forEach((slot) => {
        if (slot.day === dayIdx) {
          items.push({ course, slot, palette: paletteMap.get(course.subjectId || course.code || String(idx)) });
        }
      });
    });
    items.sort((a, b) => a.slot.start - b.slot.start);
    return { dayName, items };
  });

  // แบ่งความสูงตามจำนวนคาบในแต่ละวัน (วันว่างใช้แถวบางๆ)
  const weights = dayGroups.map((g) => (g.items.length === 0 ? 0.55 : Math.max(1.1, g.items.length * 0.95 + 0.35)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const gapY = 18;
  const usableH = availableH - gapY * (dayGroups.length - 1);

  dayGroups.forEach((group, idx) => {
    const boxH = (weights[idx] / totalWeight) * usableH;
    const boxW = width - padX * 2;

    drawRoundedRect(ctx, padX, cursorY, boxW, boxH, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    // แถบชื่อวันด้านซ้าย
    const labelW = 148;
    ctx.save();
    drawRoundedRect(ctx, padX, cursorY, boxW, boxH, 18);
    ctx.clip();
    ctx.fillStyle = group.items.length > 0 ? '#0f766e' : '#e2e8f0';
    ctx.fillRect(padX, cursorY, labelW, boxH);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = group.items.length > 0 ? '#ffffff' : '#64748b';
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(group.dayName, padX + labelW / 2, cursorY + boxH / 2);

    const contentX = padX + labelW + 20;
    const contentW = boxW - labelW - 40;

    if (group.items.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 21px ${FONT_SANS}`;
      ctx.fillText('ไม่มีคาบเรียนในวันนี้', contentX, cursorY + boxH / 2);
    } else {
      const innerPad = 14;
      const itemGap = 10;
      const itemH = (boxH - innerPad * 2 - itemGap * (group.items.length - 1)) / group.items.length;

      group.items.forEach(({ course, slot, palette }, itemIdx) => {
        const iy = cursorY + innerPad + itemIdx * (itemH + itemGap);
        drawRoundedRect(ctx, contentX, iy, contentW, itemH, 12);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = palette.border;
        ctx.stroke();

        const timeText = slot.timeText || `${formatMinuteLabel(slot.start)}–${formatMinuteLabel(slot.end)}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        const midY = iy + itemH / 2;
        if (itemH >= 74) {
          ctx.fillStyle = palette.text;
          ctx.font = `700 21px ${FONT_MONO}`;
          ctx.fillText(
            truncateText(ctx, `${timeText}  |  ${course.code} (Sec ${course.sec})`, contentW - 28),
            contentX + 16,
            iy + itemH * 0.34
          );

          ctx.font = `600 21px ${FONT_SANS}`;
          ctx.fillStyle = palette.sub;
          ctx.fillText(
            truncateText(ctx, `${course.nameTh || ''} · ห้อง ${course.section?.room || '-'}`, contentW - 28),
            contentX + 16,
            iy + itemH * 0.69
          );
        } else {
          ctx.fillStyle = palette.text;
          ctx.font = `700 19px ${FONT_SANS}`;
          ctx.fillText(
            truncateText(ctx, `${timeText} · ${course.code} ${course.nameTh || ''} (Sec ${course.sec}) · ${course.section?.room || '-'}`, contentW - 24),
            contentX + 14,
            midY
          );
        }
      });
    }

    cursorY += boxH + gapY;
  });

  // โซนวิชาออนไลน์ไม่ระบุเวลา
  if (unscheduled.length > 0) {
    const uW = width - padX * 2;
    const uH = 160;
    drawRoundedRect(ctx, padX, cursorY, uW, uH, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0f766e';
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(`วิชาออนไลน์ / ไม่ระบุเวลา (${unscheduled.length} วิชา)`, padX + 22, cursorY + 18);

    const summaryLine = unscheduled
      .map((c) => `${c.code} ${c.nameTh || ''} (Sec ${c.sec})`)
      .join('   •   ');
    ctx.fillStyle = '#334155';
    ctx.font = `500 20px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, summaryLine, uW - 44), padX + 22, cursorY + 60);

    ctx.fillStyle = '#64748b';
    ctx.font = `500 17px ${FONT_SANS}`;
    ctx.fillText('เรียนออนไลน์ตามเวลาที่กำหนดในระบบ LMS', padX + 22, cursorY + 104);
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText('ม.อ. จัดตารางเรียน · Exported 9:16 Wallpaper', width / 2, height - 38);
}

/**
 * สร้างและดาวน์โหลดรูปตารางเรียน PNG ความคมชัดสูง (Scale 2x)
 */
export async function exportTimetablePng(enrolledCourses = [], options = {}) {
  const {
    orientation = 'landscape',
    title = 'ตารางเรียน ม.อ.',
  } = options;

  if (typeof document === 'undefined') {
    throw new Error('ไม่สามารถสร้างรูปภาพนอกสภาพแวดล้อมเบราว์เซอร์ได้');
  }

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ข้ามไปใช้ฟอนต์สำรองอัตโนมัติ
    }
  }

  const isPortrait = orientation === 'portrait';
  const logicalWidth = isPortrait ? 1080 : 1600;
  const logicalHeight = isPortrait ? 1920 : 960;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = logicalWidth * scale;
  canvas.height = logicalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับ Canvas 2D Context');
  }

  ctx.scale(scale, scale);

  if (isPortrait) {
    renderPortraitCanvas(ctx, logicalWidth, logicalHeight, enrolledCourses, title);
  } else {
    renderLandscapeCanvas(ctx, logicalWidth, logicalHeight, enrolledCourses, title);
  }

  const filename = sanitizeFilename(
    isPortrait ? 'psu-schedule-portrait-9x16.png' : 'psu-schedule-landscape.png',
    '.png'
  );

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
    filename,
    width: canvas.width,
    height: canvas.height,
  };
}
