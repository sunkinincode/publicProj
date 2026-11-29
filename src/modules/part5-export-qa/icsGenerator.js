/**
 * ตัวสร้างไฟล์ปฏิทินมาตรฐาน RFC 5545 (.ics) สำหรับนำเข้า Google Calendar และ Apple Calendar
 * โมดูลส่วนที่ 5 (คนที่ 5: Export & QA Lead)
 */

export const DEFAULT_SEMESTER_START = '2026-11-16';
export const DEFAULT_SEMESTER_END = '2027-03-05';

const THAI_MONTHS = {
  'ม.ค.': 1,
  'ก.พ.': 2,
  'มี.ค.': 3,
  'เม.ย.': 4,
  'พ.ค.': 5,
  'มิ.ย.': 6,
  'ก.ค.': 7,
  'ส.ค.': 8,
  'ก.ย.': 9,
  'ต.ค.': 10,
  'พ.ย.': 11,
  'ธ.ค.': 12,
};

// slot.day (0=จันทร์ .. 6=อาทิตย์) -> ค่า Date.getUTCDay() (0=อาทิตย์ .. 6=เสาร์)
const SLOT_DAY_TO_UTC_DAY = [1, 2, 3, 4, 5, 6, 0];

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * ป้องกันอักขระพิเศษและ line injection ตามมาตรฐาน RFC 5545
 */
export function escapeIcsText(value) {
  const cleaned = String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return cleaned
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * แปลงข้อความวันสอบภาษาไทย (พ.ศ.) เช่น "10 ม.ค. 2570 09:00–12:00"
 * เป็นปี ค.ศ. และช่วงเวลา หรือคืนค่า null หากไม่มีข้อมูล/รูปแบบไม่ถูกต้อง
 */
export function parseThaiExamDateTime(examStr) {
  if (typeof examStr !== 'string') return null;
  const trimmed = examStr.trim();
  if (!trimmed || trimmed === '-') return null;

  const match = trimmed.match(
    /^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})$/
  );
  if (!match) return null;

  const day = Number(match[1]);
  const month = THAI_MONTHS[match[2]];
  const rawYear = Number(match[3]);
  const startHour = Number(match[4]);
  const startMin = Number(match[5]);
  const endHour = Number(match[6]);
  const endMin = Number(match[7]);

  if (!month) return null;
  const year = rawYear >= 2400 ? rawYear - 543 : rawYear;

  if (
    startHour > 23 ||
    endHour > 23 ||
    startMin > 59 ||
    endMin > 59 ||
    endHour * 60 + endMin <= startHour * 60 + startMin
  ) {
    return null;
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() + 1 !== month ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, startHour, startMin, endHour, endMin };
}

function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));

  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, utcMs: d.getTime() };
}

function formatDateTimeLocal(year, month, day, hour, min, sec = 0) {
  return `${year}${pad2(month)}${pad2(day)}T${pad2(hour)}${pad2(min)}${pad2(sec)}`;
}

function formatUtcStamp(date = new Date()) {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function findFirstOccurrence(startDate, slotDay) {
  const targetUtcDay = SLOT_DAY_TO_UTC_DAY[slotDay];
  if (targetUtcDay === undefined) return null;

  const startUtcDate = new Date(startDate.utcMs);
  const currentUtcDay = startUtcDate.getUTCDay();
  const offsetDays = (targetUtcDay - currentUtcDay + 7) % 7;
  const occurrence = new Date(startDate.utcMs + offsetDays * 86400000);

  return {
    year: occurrence.getUTCFullYear(),
    month: occurrence.getUTCMonth() + 1,
    day: occurrence.getUTCDate(),
    utcMs: occurrence.getTime(),
  };
}

/**
 * แยกข้อความเป็นหน่วยอักขระที่ไม่ควรตัดขาด (รวมสระบนล่าง/วรรณยุกต์ และ escape sequence อย่าง \n)
 */
function tokenizeForFold(line) {
  const tokens = [];
  const combiningRe = /[\u0300-\u036f\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/;
  const chars = Array.from(line);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\\' && i + 1 < chars.length) {
      tokens.push(ch + chars[i + 1]);
      i += 1;
      continue;
    }
    if (combiningRe.test(ch) && tokens.length > 0) {
      tokens[tokens.length - 1] += ch;
    } else {
      tokens.push(ch);
    }
  }
  return tokens;
}

/**
 * พับบรรทัดที่ยาวเกิน 75 ไบต์ (UTF-8) โดยไม่ตัดกลางอักขระหรือสระ/วรรณยุกต์ภาษาไทย
 */
function foldIcsLine(line) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks = [];
  let current = '';
  let currentBytes = 0;
  const maxBytesFirst = 75;
  const maxBytesContinuation = 74; // เผื่อช่องว่าง 1 ไบต์หน้าบรรทัดถัดไป

  for (const token of tokenizeForFold(line)) {
    const tokenBytes = encoder.encode(token).length;
    const limit = chunks.length === 0 ? maxBytesFirst : maxBytesContinuation;
    if (currentBytes + tokenBytes > limit && current.length > 0) {
      chunks.push(chunks.length === 0 ? current : ` ${current}`);
      current = token;
      currentBytes = tokenBytes;
    } else {
      current += token;
      currentBytes += tokenBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(chunks.length === 0 ? current : ` ${current}`);
  }
  return chunks.join('\r\n');
}

function pushEventAlarm(lines, trigger, description) {
  lines.push('BEGIN:VALARM');
  lines.push('ACTION:DISPLAY');
  lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  lines.push(`TRIGGER:${trigger}`);
  lines.push('END:VALARM');
}

function sanitizeUidToken(value) {
  return String(value ?? 'item').replace(/[^a-zA-Z0-9_-]/g, '');
}

/**
 * สร้างเนื้อหาไฟล์ .ics จากรายวิชาที่ลงทะเบียน
 */
export function generateIcsContent(enrolledCourses = [], options = {}) {
  const {
    semesterStart = DEFAULT_SEMESTER_START,
    semesterEnd = DEFAULT_SEMESTER_END,
    includeClasses = true,
    includeExams = true,
    classAlarmMinutes = 15,
    examAlarmDays = 1,
    calendarName = 'ตารางเรียน ม.อ.',
  } = options;

  const parsedStart = parseIsoDate(semesterStart);
  const parsedEnd = parseIsoDate(semesterEnd);

  if (!parsedStart || !parsedEnd) {
    throw new Error('รูปแบบวันเปิด–ปิดเทอมไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)');
  }
  if (parsedEnd.utcMs < parsedStart.utcMs) {
    throw new Error('วันปิดเทอมต้องไม่น้อยกว่าวันเปิดเทอม');
  }

  const dtStamp = formatUtcStamp();
  const untilStr = `${parsedEnd.year}${pad2(parsedEnd.month)}${pad2(parsedEnd.day)}T235959Z`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PSU Timetable//Part5 Export//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Bangkok',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Bangkok',
    'X-LIC-LOCATION:Asia/Bangkok',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0700',
    'TZOFFSETTO:+0700',
    'TZNAME:+07',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  enrolledCourses.forEach((course, courseIdx) => {
    const code = course?.code || 'COURSE';
    const nameTh = course?.nameTh || course?.nameEn || '';
    const sec = course?.sec || course?.section?.sec || '01';
    const section = course?.section || {};
    const room = section.room || '-';
    const instructors = Array.isArray(section.instructors) && section.instructors.length > 0
      ? section.instructors.join(', ')
      : '-';
    const group = section.group || '-';

    if (includeClasses && Array.isArray(section.slots) && section.slots.length > 0) {
      section.slots.forEach((slot, slotIdx) => {
        if (
          typeof slot?.day !== 'number' ||
          typeof slot?.start !== 'number' ||
          typeof slot?.end !== 'number' ||
          slot.end <= slot.start
        ) {
          return;
        }

        const firstDate = findFirstOccurrence(parsedStart, slot.day);
        if (!firstDate || firstDate.utcMs > parsedEnd.utcMs) return;

        const startH = Math.floor(slot.start / 60);
        const startM = slot.start % 60;
        const endH = Math.floor(slot.end / 60);
        const endM = slot.end % 60;

        const summary = `[${code}] ${nameTh} (Sec ${sec})`;
        const desc = `วิชา: ${code} ${nameTh}\nSection: ${sec}\nอาจารย์: ${instructors}\nกลุ่มผู้เรียน: ${group}`;
        const uid = `psu-class-${sanitizeUidToken(code)}-${sanitizeUidToken(sec)}-d${slot.day}-s${slot.start}-${courseIdx}-${slotIdx}@psu-timetable.local`;

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${uid}`);
        lines.push(`DTSTAMP:${dtStamp}`);
        lines.push(
          `DTSTART;TZID=Asia/Bangkok:${formatDateTimeLocal(firstDate.year, firstDate.month, firstDate.day, startH, startM)}`
        );
        lines.push(
          `DTEND;TZID=Asia/Bangkok:${formatDateTimeLocal(firstDate.year, firstDate.month, firstDate.day, endH, endM)}`
        );
        lines.push(`RRULE:FREQ=WEEKLY;UNTIL=${untilStr}`);
        lines.push(`SUMMARY:${escapeIcsText(summary)}`);
        lines.push(`LOCATION:${escapeIcsText(room)}`);
        lines.push(`DESCRIPTION:${escapeIcsText(desc)}`);
        if (classAlarmMinutes > 0) {
          pushEventAlarm(lines, `-PT${classAlarmMinutes}M`, `ใกล้ถึงเวลาเรียน ${code} (${room})`);
        }
        lines.push('END:VEVENT');
      });
    }

    if (includeExams) {
      const exams = [
        { type: 'midterm', label: 'สอบกลางภาค', raw: section.midterm },
        { type: 'final', label: 'สอบปลายภาค', raw: section.final },
      ];

      exams.forEach(({ type, label, raw }) => {
        const parsedExam = parseThaiExamDateTime(raw);
        if (!parsedExam) return;

        const summary = `[${label}] ${code} ${nameTh} (Sec ${sec})`;
        const desc = `${label}: ${code} ${nameTh}\nSection: ${sec}\nเวลา: ${raw}\nอาจารย์: ${instructors}`;
        const uid = `psu-exam-${type}-${sanitizeUidToken(code)}-${sanitizeUidToken(sec)}-${courseIdx}@psu-timetable.local`;

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${uid}`);
        lines.push(`DTSTAMP:${dtStamp}`);
        lines.push(
          `DTSTART;TZID=Asia/Bangkok:${formatDateTimeLocal(parsedExam.year, parsedExam.month, parsedExam.day, parsedExam.startHour, parsedExam.startMin)}`
        );
        lines.push(
          `DTEND;TZID=Asia/Bangkok:${formatDateTimeLocal(parsedExam.year, parsedExam.month, parsedExam.day, parsedExam.endHour, parsedExam.endMin)}`
        );
        lines.push(`SUMMARY:${escapeIcsText(summary)}`);
        lines.push(`LOCATION:${escapeIcsText(room)}`);
        lines.push(`DESCRIPTION:${escapeIcsText(desc)}`);
        if (examAlarmDays > 0) {
          pushEventAlarm(lines, `-P${examAlarmDays}D`, `พรุ่งนี้มี${label}: ${code} ${nameTh}`);
        }
        lines.push('END:VEVENT');
      });
    }
  });

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function sanitizeFilename(filename, requiredExt = '.ics') {
  const base = String(filename ?? 'psu-schedule')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim();
  const safeBase = base || 'psu-schedule';
  return safeBase.toLowerCase().endsWith(requiredExt) ? safeBase : `${safeBase}${requiredExt}`;
}

/**
 * ดาวน์โหลดไฟล์ .ics (ไม่ใส่ UTF-8 BOM เพื่อความเข้ากันได้กับ Apple Calendar)
 */
export function downloadIcsFile(content, filename = 'psu-schedule.ics') {
  const safeName = sanitizeFilename(filename, '.ics');
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
