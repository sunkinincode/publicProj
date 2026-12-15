import { parseExamWindows } from '../part3-timetable/scheduleUtils';

/**
 * ชุดรายวิชาตัวอย่างตามดราฟต์ Figma (5 วิชา · 13 หน่วยกิต · ไม่ชนกัน)
 * และตัวช่วยเข้ารหัส/ถอดรหัสลิงก์แชร์แผนตารางเรียน
 */

export const FIGMA_DEMO_COLORS_LIGHT = {
  '001-131': '#2f8f60',
  '895-001': '#7b5ea7',
  '322-102': '#2d74b8',
  '240-204': '#ce6a32',
  '003-001': '#c99318',
};

export const FIGMA_DEMO_SUBJECTS = [
  {
    id: 'demo-001-131',
    code: '001-131',
    nameTh: 'กายและใจแข็งแรง',
    nameEn: 'HEALTHY BODY AND MIND',
    credits: '2((2)-0-4) หน่วยกิต',
    creditNum: 2,
    campus: 'วิทยาเขตหาดใหญ่',
    campusCode: '01',
    url: 'https://sis.psu.ac.th/explore/subject',
    prerequisites: [],
    sections: [
      {
        sec: '01',
        seats: '60 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'จันทร์ 13:00–15:00',
        room: 'ยิมเนเซียม',
        isOnline: false,
        midterm: '10 ม.ค. 2570 09:00–11:00',
        final: '06 มี.ค. 2570 09:00–11:00',
        slots: [{ day: 0, dayName: 'จันทร์', start: 780, end: 900, timeText: '13:00–15:00' }],
      },
      {
        sec: '02',
        seats: '60 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'พุธ 10:00–12:00',
        room: 'ยิมเนเซียม',
        isOnline: false,
        midterm: '10 ม.ค. 2570 09:00–11:00',
        final: '06 มี.ค. 2570 09:00–11:00',
        slots: [{ day: 2, dayName: 'พุธ', start: 600, end: 720, timeText: '10:00–12:00' }],
      },
    ],
  },
  {
    id: 'demo-895-001',
    code: '895-001',
    nameTh: 'พลเมืองดี',
    nameEn: 'GOOD CITIZENS',
    credits: '2((2)-0-4) หน่วยกิต',
    creditNum: 2,
    campus: 'วิทยาเขตหาดใหญ่',
    campusCode: '01',
    url: 'https://sis.psu.ac.th/explore/subject',
    prerequisites: [],
    sections: [
      {
        sec: '01',
        seats: '120 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'จันทร์ 16:00–18:00',
        room: 'ONLINE',
        isOnline: true,
        midterm: '12 ม.ค. 2570 13:00–15:00',
        final: '08 มี.ค. 2570 13:00–15:00',
        slots: [{ day: 0, dayName: 'จันทร์', start: 960, end: 1080, timeText: '16:00–18:00' }],
      },
      {
        sec: '02',
        seats: '120 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'พฤหัส 14:00–16:00',
        room: 'ONLINE',
        isOnline: true,
        midterm: '12 ม.ค. 2570 13:00–15:00',
        final: '08 มี.ค. 2570 13:00–15:00',
        slots: [{ day: 3, dayName: 'พฤหัสบดี', start: 840, end: 960, timeText: '14:00–16:00' }],
      },
    ],
  },
  {
    id: 'demo-322-102',
    code: '322-102',
    nameTh: 'แคลคูลัส 2 (Calculus II)',
    nameEn: 'CALCULUS II',
    credits: '3((3)-0-6) หน่วยกิต',
    creditNum: 3,
    campus: 'วิทยาเขตหาดใหญ่',
    campusCode: '01',
    url: 'https://sis.psu.ac.th/explore/subject',
    prerequisites: [],
    sections: [
      {
        sec: '01',
        seats: '80 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'อังคาร 09:00–11:00, พุธ 13:00–15:00',
        room: 'ห้อง L2',
        isOnline: false,
        midterm: '14 ม.ค. 2570 09:00–12:00',
        final: '10 มี.ค. 2570 09:00–12:00',
        slots: [
          { day: 1, dayName: 'อังคาร', start: 540, end: 660, timeText: '09:00–11:00' },
          { day: 2, dayName: 'พุธ', start: 780, end: 900, timeText: '13:00–15:00' },
        ],
      },
      {
        sec: '02',
        seats: '80 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'อังคาร 13:00–15:00, พฤหัส 13:00–15:00',
        room: 'ห้อง L3',
        isOnline: false,
        midterm: '14 ม.ค. 2570 09:00–12:00',
        final: '10 มี.ค. 2570 09:00–12:00',
        slots: [
          { day: 1, dayName: 'อังคาร', start: 780, end: 900, timeText: '13:00–15:00' },
          { day: 3, dayName: 'พฤหัสบดี', start: 780, end: 900, timeText: '13:00–15:00' },
        ],
      },
      {
        sec: '03',
        seats: '80 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'ศุกร์ 13:00–16:00',
        room: 'ห้อง L1',
        isOnline: false,
        midterm: '14 ม.ค. 2570 09:00–12:00',
        final: '10 มี.ค. 2570 09:00–12:00',
        slots: [{ day: 4, dayName: 'ศุกร์', start: 780, end: 960, timeText: '13:00–16:00' }],
      },
    ],
  },
  {
    id: 'demo-240-204',
    code: '240-204',
    nameTh: 'วิศวกรรมเว็บ',
    nameEn: 'WEB ENGINEERING',
    credits: '3((2)-2-5) หน่วยกิต',
    creditNum: 3,
    campus: 'วิทยาเขตหาดใหญ่',
    campusCode: '01',
    url: 'https://sis.psu.ac.th/explore/subject',
    prerequisites: [],
    sections: [
      {
        sec: '01',
        seats: '50 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'พฤหัส 10:00–12:00',
        room: 'ห้อง R201',
        isOnline: false,
        midterm: '16 ม.ค. 2570 09:00–12:00',
        final: '12 มี.ค. 2570 09:00–12:00',
        slots: [{ day: 3, dayName: 'พฤหัสบดี', start: 600, end: 720, timeText: '10:00–12:00' }],
      },
      {
        sec: '02',
        seats: '50 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'อังคาร 13:00–15:00',
        room: 'ห้อง R202',
        isOnline: false,
        midterm: '16 ม.ค. 2570 09:00–12:00',
        final: '12 มี.ค. 2570 09:00–12:00',
        slots: [{ day: 1, dayName: 'อังคาร', start: 780, end: 900, timeText: '13:00–15:00' }],
      },
    ],
  },
  {
    id: 'demo-003-001',
    code: '003-001',
    nameTh: 'ภาวะผู้นำอาสา',
    nameEn: 'VOLUNTEER LEADERSHIP',
    credits: '3((3)-0-6) หน่วยกิต',
    creditNum: 3,
    campus: 'วิทยาเขตหาดใหญ่',
    campusCode: '01',
    url: 'https://sis.psu.ac.th/explore/subject',
    prerequisites: [],
    sections: [
      {
        sec: '01',
        seats: '90 ที่นั่ง',
        group: 'ทั่วไป',
        isRestrictedGroup: false,
        dayTime: 'ศุกร์ 10:00–12:00',
        room: 'อาคารเรียนรวม',
        isOnline: false,
        midterm: '18 ม.ค. 2570 13:00–15:00',
        final: '14 มี.ค. 2570 13:00–15:00',
        slots: [{ day: 4, dayName: 'ศุกร์', start: 600, end: 720, timeText: '10:00–12:00' }],
      },
    ],
  },
];

export const FIGMA_DEMO_ENROLLED = FIGMA_DEMO_SUBJECTS.map((subject) => ({
  subjectId: subject.id,
  code: subject.code,
  nameTh: subject.nameTh,
  nameEn: subject.nameEn,
  creditNum: subject.creditNum,
  campus: subject.campus,
  prerequisites: subject.prerequisites,
  sec: subject.sections[0].sec,
  section: subject.sections[0],
}));

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * เข้ารหัสตารางเรียนเป็นข้อความขนาดกะทัดรัดสำหรับแปะใน URL Hash (#p=...) และ QR Code
 */
export function encodeScheduleShareHash(planId, courses = []) {
  const compactItems = (courses || []).map((c) => {
    const slots = (c.section?.slots || []).map((s) => [s.day, s.start, s.end]);
    const item = {
      i: c.subjectId,
      c: c.code,
      n: c.nameTh,
      cr: Number(c.creditNum) || 0,
      s: c.sec,
      r: c.section?.room || '',
      sl: slots,
    };
    if (c.section?.isOnline) item.o = 1;
    if (c.section?.midterm && c.section.midterm !== '-') item.m = c.section.midterm;
    if (c.section?.final && c.section.final !== '-') item.f = c.section.final;
    if (c.isManual) item.mn = 1;
    return item;
  });

  const payload = {
    v: 1,
    pl: ['A', 'B', 'C'].includes(planId) ? planId : 'A',
    cs: compactItems,
  };

  return `#p=${toBase64Url(JSON.stringify(payload))}`;
}

const DAY_NAMES_TH = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

function formatMin(m) {
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function decodeScheduleShareHash(hashString) {
  if (!hashString || typeof hashString !== 'string') return null;
  const match = hashString.match(/(?:^|#|&)p=([A-Za-z0-9_-]+)/);
  if (!match) return null;

  try {
    const decoded = JSON.parse(fromBase64Url(match[1]));
    if (!decoded || typeof decoded !== 'object' || !Array.isArray(decoded.cs)) {
      return null;
    }

    const planId = ['A', 'B', 'C'].includes(decoded.pl) ? decoded.pl : 'A';
    const courses = decoded.cs
      .filter((item) => item && typeof item.c === 'string')
      .map((item) => {
        const slots = Array.isArray(item.sl)
          ? item.sl
              .filter((arr) => Array.isArray(arr) && arr.length >= 3)
              .map(([day, start, end]) => ({
                day: Number(day) || 0,
                dayName: DAY_NAMES_TH[Number(day) || 0] || 'จันทร์',
                start: Number(start) || 480,
                end: Number(end) || 540,
                timeText: `${formatMin(Number(start) || 480)}–${formatMin(Number(end) || 540)}`,
              }))
          : [];

        const dayTime =
          slots.length > 0
            ? slots.map((s) => `${s.dayName} ${s.timeText}`).join(', ')
            : 'ไม่ระบุวัน-เวลา';

        const section = {
          sec: String(item.s || '01'),
          seats: '-',
          group: 'ทั่วไป',
          isRestrictedGroup: false,
          dayTime,
          room: String(item.r || (item.o ? 'ONLINE' : '-')),
          isOnline: Boolean(item.o),
          midterm: item.m ? String(item.m) : '-',
          final: item.f ? String(item.f) : '-',
          slots,
        };

        return {
          subjectId: String(item.i || `shared-${item.c}-${section.sec}`),
          code: String(item.c),
          nameTh: String(item.n || item.c),
          nameEn: '',
          creditNum: Number(item.cr) || 0,
          campus: 'วิทยาเขตหาดใหญ่',
          prerequisites: [],
          sec: section.sec,
          section,
          isManual: Boolean(item.mn),
        };
      });

    return { planId, courses };
  } catch {
    return null;
  }
}

export function formatThaiShortDate(isoDate) {
  if (!isoDate) return '28 พ.ย. 2569';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '28 พ.ย. 2569';
  return date.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getSectionClashPreview(section, otherCourses = []) {
  const classClashRefs = [];
  const examClashRefs = [];
  const seenClass = new Set();
  const seenExam = new Set();

  const slotsA = section?.slots || [];
  const midA = parseExamWindows(section?.midterm);
  const finA = parseExamWindows(section?.final);

  for (const other of otherCourses) {
    const slotsB = other?.section?.slots || [];
    for (const sA of slotsA) {
      for (const sB of slotsB) {
        if (sA.day === sB.day && sA.start < sB.end && sB.start < sA.end) {
          const ref = `${other.code} (Sec ${other.sec})`;
          if (!seenClass.has(ref)) {
            seenClass.add(ref);
            classClashRefs.push(ref);
          }
        }
      }
    }

    if (midA.length > 0) {
      const midBList = parseExamWindows(other?.section?.midterm);
      for (const wA of midA) {
        for (const wB of midBList) {
          if (wA.dateKey === wB.dateKey && wA.start < wB.end && wB.start < wA.end) {
            const ref = `กลางภาคชน ${other.code}`;
            if (!seenExam.has(ref)) {
              seenExam.add(ref);
              examClashRefs.push(ref);
            }
          }
        }
      }
    }

    if (finA.length > 0) {
      const finBList = parseExamWindows(other?.section?.final);
      for (const wA of finA) {
        for (const wB of finBList) {
          if (wA.dateKey === wB.dateKey && wA.start < wB.end && wB.start < wA.end) {
            const ref = `ปลายภาคชน ${other.code}`;
            if (!seenExam.has(ref)) {
              seenExam.add(ref);
              examClashRefs.push(ref);
            }
          }
        }
      }
    }
  }

  return { classClashRefs, examClashRefs };
}
