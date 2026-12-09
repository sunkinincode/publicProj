import React from 'react';
import { BackgroundModal, BackgroundSettingsContent } from './BackgroundModal';
import { CourseColorPopover } from './CourseColorPopover';
import { CourseDetailModal } from './CourseDetailModal';
import { ExamScheduleModal } from './ExamScheduleModal';
import { GuideModal } from './GuideModal';
import { ManualCourseModal } from './ManualCourseModal';
import { PrivacyNoticeModal } from './PrivacyNoticeModal';
import { ShareModal } from './SharePanel';
import { ThemeToggle } from './TopbarExtras';
import { usePart1Theme } from './usePart1Theme';
import navCalendarActive from './assets/nav-calendar-active.svg';
import navCalendarMuted from './assets/nav-calendar-muted.svg';
import navSearchActive from './assets/nav-search-active.svg';
import navSearchMuted from './assets/nav-search-muted.svg';
import navShareActive from './assets/nav-share-active.svg';
import navShareMuted from './assets/nav-share-muted.svg';
import navSlidersActive from './assets/nav-sliders-active.svg';
import navSlidersMuted from './assets/nav-sliders-muted.svg';

/**
 * หน้า "พื้นหลัง & ตั้งค่า" บนมือถือ (ตรงตาม 04 Mobile ใน Figma)
 */
export function MobileSettingsView() {
  const { openPrivacyModal } = usePart1Theme();

  return (
    <section className="m1-mobile-settings" aria-label="พื้นหลังและตั้งค่า">
      <div className="m1-mobile-card m1-mobile-theme-card">
        <span className="m1-mobile-card-label">โหมดสว่าง / โหมดมืด</span>
        <ThemeToggle />
      </div>

      <div className="m1-mobile-card">
        <BackgroundSettingsContent showHeader showMobileReset />
      </div>

      <button
        type="button"
        className="m1-mobile-card m1-mobile-pdpa-row"
        onClick={openPrivacyModal}
      >
        <span>นโยบาย PDPA และแหล่งที่มาของข้อมูล</span>
        <span aria-hidden="true">›</span>
      </button>
    </section>
  );
}

/**
 * แถบนำทางด้านล่าง 4 แท็บสำหรับมือถือ (ตรงตาม MobileBottomNav ใน Figma)
 */
export function MobileBottomNav() {
  const { mobileTab, setMobileTab } = usePart1Theme();

  const navItems = [
    {
      id: 'timetable',
      label: 'ตารางเรียน',
      activeIcon: navCalendarActive,
      mutedIcon: navCalendarMuted,
    },
    {
      id: 'search',
      label: 'ค้นหาวิชา',
      activeIcon: navSearchActive,
      mutedIcon: navSearchMuted,
    },
    {
      id: 'share',
      label: 'แชร์',
      activeIcon: navShareActive,
      mutedIcon: navShareMuted,
    },
    {
      id: 'settings',
      label: 'พื้นหลัง & ตั้งค่า',
      activeIcon: navSlidersActive,
      mutedIcon: navSlidersMuted,
    },
  ];

  return (
    <nav className="m1-mobile-bottom-nav" aria-label="เมนูหลักบนมือถือ">
      {navItems.map((item) => {
        const isActive = mobileTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`m1-mobile-nav-item${isActive ? ' is-active' : ''}`}
            onClick={() => setMobileTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <img
              src={isActive ? item.activeIcon : item.mutedIcon}
              alt=""
              width={18}
              height={18}
              className="m1-nav-icon"
              aria-hidden="true"
            />
            <span className="m1-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/**
 * ตัวติดตั้ง Modal และ Overlay ทั้งหมดของโมดูลส่วนที่ 1
 */
export function ThemePanelSlot({
  subjects = [],
  enrolledCourses = [],
  activePlan = 'A',
  plans = { A: [], B: [], C: [] },
  onSelectPlan,
  onToggleCourseSec,
  onRemoveCourse,
  onAddManualCourse,
}) {
  return (
    <>
      <BackgroundModal />
      <GuideModal />
      <PrivacyNoticeModal />
      <CourseDetailModal
        enrolledCourses={enrolledCourses}
        onToggleCourseSec={onToggleCourseSec}
      />
      <CourseColorPopover
        subjects={subjects}
        enrolledCourses={enrolledCourses}
        onRemoveCourse={onRemoveCourse}
      />
      <ShareModal
        activePlan={activePlan}
        plans={plans}
        onSelectPlan={onSelectPlan}
        enrolledCourses={enrolledCourses}
      />
      <ExamScheduleModal
        enrolledCourses={enrolledCourses}
        activePlan={activePlan}
      />
      <ManualCourseModal onAddManualCourse={onAddManualCourse} />
    </>
  );
}
