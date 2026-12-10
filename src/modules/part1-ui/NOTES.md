# แผนงานและ Checklist สำหรับโมดูล UI & Theme (คนที่ 1)

**โฟลเดอร์รับผิดชอบ:** `src/modules/part1-ui/`  
**Branch:** `feat/m1-figma-ui`  
**Figma Design:** [ม.อ. จัดตารางเรียน — ส่วนที่ 1](https://www.figma.com/design/DVbtqQRR83ZJH9OJOH5WG2)

---

## 🎯 วัตถุประสงค์ (Goals)
1. **เลย์เอาต์ตรงตาม Figma ทั้ง Desktop (`1440px`) และ Mobile (`390px`)**:
   - **Desktop**: Topbar คอลัมน์เดียวพร้อมแบรนด์ + `วิธีใช้งาน`, แท็บ `แผน A / แผน B / แผน C`, ปุ่ม `แชร์`, `รูปพื้นหลัง`, สวิตช์ `สว่าง / มืด` และ `เซฟรูป / .ics`; แถบค้นหาแนวนอนพร้อม Dropdown ลอยใต้ช่องค้นหา และตารางเรียนแบบแยก Swimlane วันจันทร์–ศุกร์
   - **Mobile**: มุมมอง `รายวัน` (พร้อมช่องว่างคาบเรียน) และ `สัปดาห์` (ตารางแนวตั้ง จ.–ศ.), แท็บ `ค้นหาวิชา`, แท็บ `แชร์` (แผนสำรอง + QR Code + ส่งออก), แท็บ `พื้นหลัง & ตั้งค่า`, และคู่มือแบบ Bottom Sheet
2. **รองรับโหมดสว่าง (Light) และโหมดมืด (Matte Dark Gray)** ตาม Design Tokens จาก Figma
3. **ระบบจำรูปพื้นหลังถาวร (IndexedDB)** และปรับสีการ์ดรายวิชาแยกตามรายวิชาผ่าน Floating Popover
4. **เชื่อมข้อมูลจริงและ Logic จากส่วนที่ 2, 3 และ 5** โดยไม่แก้ไขไฟล์ในโฟลเดอร์ `part2`–`part5`

---

## 📁 โครงสร้างไฟล์ในโมดูลส่วนที่ 1
- `bgStorage.js`: บันทึก/โหลด/ลบรูปพื้นหลังใน IndexedDB (`psu-schedule-part1-db`) และค่าตั้งค่าใน `localStorage`
- `colorUtils.js`: ชุดสีพื้นหลัง 5 โทน, ชุดสีการ์ดวิชา 8 สีแนะนำจาก Figma และตัวคำนวณพาเลตต์การ์ดวิชา
- `usePart1Theme.js`: Store กลางสำหรับซิงค์สถานะธีม, พื้นหลัง, สีการ์ดวิชา, แท็บมือถือ และ Modal ต่างๆ
- `sampleCourses.js`: ชุดวิชาตัวอย่าง 5 วิชา (13 หน่วยกิต) ตาม Figma และตัวเข้ารหัส/ถอดรหัสลิงก์แชร์ `#p=...`
- `qrCode.js`: ตัวสร้าง QR Code มาตรฐาน SVG สำหรับแชร์ลิงก์ตารางเรียน
- `TopbarExtras.jsx`: `FigmaTopbar`, `ThemeToggle`, `TopbarBrand`, `TopbarExtras`
- `SearchBar.jsx`: แถบค้นหาแนวนอนพร้อม Floating Dropdown (`02 Desktop`) แสดงรหัส ชื่อวิชา หน่วยกิต คณะ และหน้าค้นหามือถือ (`02 Mobile`)
- `CourseDetailModal.jsx`: หน้าต่างรายละเอียดรายวิชา (คณะ/ภาควิชา, วิชาบังคับก่อน, วัน-เวลา ห้องเรียน ที่นั่ง วันสอบ ลิงก์ตรวจสอบผู้สอนบน PSU SIS และเช็กชนล่วงหน้าทุก Section)
- `PrivacyNoticeModal.jsx`: หน้าต่างชี้แจงนโยบาย PDPA (Zero-PII) เปิดจากลิงก์ใน Footer / ตั้งค่ามือถือ และแหล่งที่มา `sis.psu.ac.th`
- `assets/fonts/`: ไฟล์ฟอนต์ `IBM Plex Sans Thai` และ `IBM Plex Mono` (`.woff2`) แบบฝังในโปรเจกต์เพื่อไม่ยิง request ออกนอกเครื่อง
- `FigmaTimetable.jsx`: ตารางเรียน Desktop Swimlanes (`01 Desktop`) และตารางเรียนมือถือรายวัน/สัปดาห์ (`01 Mobile`, `01b Mobile`)
- `SharePanel.jsx`: หน้าต่างแชร์ลิงก์/QR สำหรับ Desktop และหน้า `แผน & แชร์` บนมือถือ (`03 Mobile`)
- `ExportMenu.jsx`: ปุ่ม `เซฟรูป / .ics` บน Topbar เชื่อมต่อตัวส่งออก `.ics` และ PNG จากส่วนที่ 5
- `ExamScheduleModal.jsx`: หน้าต่างสรุปตารางสอบกลางภาคและปลายภาค (`ตารางสอบ (N)`)
- `ManualCourseModal.jsx`: หน้าต่าง `+ เพิ่มวิชาด้วยตัวเอง`
- `BackgroundModal.jsx`: หน้าต่างตั้งค่าสีพื้นหลัง อัปโหลดรูปลง IndexedDB และปรับความจาง (`03 Desktop`, `04 Mobile`)
- `GuideModal.jsx`: คู่มือใช้งาน 4 ขั้นตอน (`04 Desktop`, `05 Mobile`)
- `CourseColorPopover.jsx`: หน้าต่างรายละเอียดรายวิชาในตารางเรียน (`05/05b Desktop` Centered Modal และ `06/06b Mobile` Bottom Sheet) พร้อมปุ่มขยายแผงเปลี่ยนสีการ์ดวิชาในตัวและปุ่มลบออกจากตาราง
- `ThemePanelSlot.jsx`: ตัวติดตั้ง Modal, `MobileSettingsView` และ `MobileBottomNav`
- `part1Theme.css`: สไตล์ทั้งหมดตาม Design Tokens จาก Figma
- `assets/`: ไอคอน SVG ที่ดึงจากไฟล์ Figma ของส่วนที่ 1

---

## 📋 รายการงานที่ต้องทำ (Checklist)
- [x] ปรับเลย์เอาต์ Desktop & Mobile ตรงตามดราฟต์ Figma (`DVbtqQRR83ZJH9OJOH5WG2`)
- [x] เชื่อมต่อระบบสลับแผน A/B/C, แชร์ลิงก์/QR, ตารางสอบ, เพิ่มวิชาเอง และส่งออก `.ics`/PNG
- [x] เชื่อมต่อ IndexedDB เพื่อจำรูปพื้นหลังถาวรและปรับสีการ์ดวิชาแยกตามรายวิชา
- [x] คงมาตรฐาน PDPA Zero-PII และฝังฟอนต์ `IBM Plex Sans Thai` / `IBM Plex Mono` ในโปรเจกต์เพื่อไม่ยิง request ออกนอกเครื่อง (`index.html`, `PrivacyNoticeModal.jsx`, `part1Theme.css`)
- [x] ทดสอบ `npm run verify:data`, `npm run build` และตรวจสอบการแสดงผลบน Desktop (`1440×900`) และ Mobile (`390×844`) ทั้ง Light และ Dark Mode
