import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { formatThaiShortDate } from './sampleCourses';
import { usePart1Theme } from './usePart1Theme';
import navSearchActive from './assets/nav-search-active.svg';

const MAX_DROPDOWN_ITEMS = 30;
const MOBILE_VISIBLE_STEP = 40;

function matchesSearchQuery(subject, lowerQuery) {
  if (!lowerQuery) return true;
  if (subject.code?.toLowerCase().includes(lowerQuery)) return true;
  if (subject.nameTh?.toLowerCase().includes(lowerQuery)) return true;
  if (subject.nameEn?.toLowerCase().includes(lowerQuery)) return true;
  if (subject.faculty?.toLowerCase().includes(lowerQuery)) return true;
  if (subject.dept?.toLowerCase().includes(lowerQuery)) return true;
  if (subject.prerequisites?.some((req) => req.toLowerCase().includes(lowerQuery))) return true;
  return Boolean(
    subject.sections?.some((sec) =>
      sec.instructors?.some((ins) => ins.toLowerCase().includes(lowerQuery))
    )
  );
}

function getShortEnTitle(subject) {
  const en = (subject.nameEn || '').trim();
  const th = (subject.nameTh || '').trim();
  if (!en || en.toLowerCase() === th.toLowerCase()) return '';
  if (th.includes(`(${en})`) || th.toLowerCase().includes(en.toLowerCase())) return '';
  return en;
}

function getCourseBadgeInfo(subject) {
  if (Array.isArray(subject.prerequisites) && subject.prerequisites.length > 0) {
    return {
      kind: 'amber',
      label: `บังคับก่อน: ${subject.prerequisites[0]}`,
    };
  }
  if (subject.sections?.some((sec) => sec.isRestrictedGroup)) {
    const firstRestricted = subject.sections.find((sec) => sec.isRestrictedGroup);
    const rawGroup = String(firstRestricted?.group || '').trim();
    const shortGroup =
      rawGroup && rawGroup.length <= 22 ? rawGroup : 'เฉพาะกลุ่มผู้เรียน';
    return {
      kind: 'amber',
      label: shortGroup.startsWith('เฉพาะ') ? shortGroup : `เฉพาะ: ${shortGroup}`,
    };
  }
  if (subject.sections?.length > 0 && subject.sections.every((sec) => sec.isOnline)) {
    return {
      kind: 'violet',
      label: 'ONLINE',
    };
  }
  return null;
}

function getFacultyLabel(subject) {
  const fac = subject?.faculty && subject.faculty !== '-' ? subject.faculty : 'ไม่ระบุคณะ';
  const dept =
    subject?.dept && subject.dept !== '-' && subject.dept !== subject.faculty
      ? subject.dept
      : '';
  return { fac, dept };
}

/**
 * แถบค้นหาแนวนอนบน Desktop + Dropdown ผลลัพธ์ลอยใต้ช่องค้นหา (แสดงรหัส, ชื่อวิชา, หน่วยกิต, คณะ และคลิกเพื่อดูแต่ละ Sec)
 */
export function SearchBar({
  subjects = [],
  manifest = null,
  semesterId = '',
  campusCode = '01',
  loadingCampus = false,
  loadError = null,
  onChangeSemester,
  onChangeCampus,
  onRetryLoad,
  enrolledCourses = [],
  onOpenAutoScheduler,
}) {
  const {
    theme,
    searchQuery,
    setSearchQuery,
    detailSubject,
    openManualAddModal,
    openCourseDetail,
  } = usePart1Theme();
  const isDark = theme === 'dark';

  const query = searchQuery;
  const [isOpen, setIsOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(MAX_DROPDOWN_ITEMS);
  const deferredQuery = useDeferredValue(query);
  const wrapRef = useRef(null);

  useEffect(() => {
    setVisibleLimit(MAX_DROPDOWN_ITEMS);
  }, [deferredQuery, campusCode, semesterId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleMouseDown(event) {
      if (detailSubject) return;
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (detailSubject) return;
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, detailSubject]);

  const semesterOptions = manifest?.semesters || [];
  const activeSemester = useMemo(
    () => semesterOptions.find((s) => s.id === semesterId) || semesterOptions[0] || null,
    [semesterOptions, semesterId]
  );
  const campusOptions = activeSemester?.campuses || [];
  const activeCampus =
    campusOptions.find((c) => c.code === campusCode) || campusOptions[0] || null;
  const campusShortName = activeCampus?.shortName || 'หาดใหญ่';
  const semesterLabel = activeSemester?.label || '2/2569';

  const filteredSubjects = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((s) => matchesSearchQuery(s, q));
  }, [subjects, deferredQuery]);

  const visibleSubjects = useMemo(
    () => filteredSubjects.slice(0, visibleLimit),
    [filteredSubjects, visibleLimit]
  );

  const enrolledSecMap = useMemo(() => {
    const map = new Map();
    (enrolledCourses || []).forEach((item) => {
      map.set(item.subjectId, item.sec);
    });
    return map;
  }, [enrolledCourses]);

  return (
    <div className="m1-search-bar-wrap" ref={wrapRef}>
      <div className="m1-search-bar">
        {/* เลือกวิทยาเขต */}
        <label className="m1-context-pill" title="เปลี่ยนวิทยาเขต (5 วิทยาเขต)">
          <span>
            วิทยาเขต: {campusShortName} ({campusOptions.length || 5} แห่ง) ▾
          </span>
          <select
            aria-label="เลือกวิทยาเขต"
            value={campusCode}
            onChange={(e) => onChangeCampus?.(e.target.value)}
            className="m1-native-select-overlay"
          >
            {campusOptions.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.subjectCount.toLocaleString()} วิชา)
              </option>
            ))}
          </select>
        </label>

        {/* เลือกเทอม */}
        <label className="m1-context-pill" title="เลือกภาคการศึกษา">
          <span>เทอม {semesterLabel} ▾</span>
          <select
            aria-label="เลือกภาคการศึกษา"
            value={semesterId}
            onChange={(e) => onChangeSemester?.(e.target.value)}
            className="m1-native-select-overlay"
          >
            {semesterOptions.map((sem) => (
              <option key={sem.id} value={sem.id}>
                เทอม {sem.label}
              </option>
            ))}
          </select>
        </label>

        {/* ช่องค้นหาแนวนอนเต็มพื้นที่ */}
        <div
          className={`m1-wide-search-box${isOpen || query ? ' is-focused' : ''}`}
          onClick={() => setIsOpen(true)}
        >
          <img
            src={navSearchActive}
            alt=""
            width={16}
            height={16}
            className={isDark ? 'm1-search-icon m1-icon-brand-dark' : 'm1-search-icon'}
            aria-hidden="true"
          />
          <input
            id="courseSearchInput"
            type="text"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            placeholder="พิมพ์รหัสวิชา หรือชื่อวิชาที่ต้องการเพิ่ม (เช่น 322-102, Calculus)..."
            className="m1-wide-search-input"
            aria-label="ค้นหารายวิชา"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="m1-search-clear-btn"
              onClick={(e) => {
                e.stopPropagation();
                setSearchQuery('');
              }}
              aria-label="ล้างคำค้นหา"
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          className="m1-btn-secondary"
          onClick={() => {
            setIsOpen(false);
            onOpenAutoScheduler?.();
          }}
        >
          จัดตารางอัตโนมัติ
        </button>
      </div>

      {/* Dropdown ผลการค้นหาลอยใต้ช่องค้นหา (ตรงตาม 02 Desktop ใน Figma) */}
      {isOpen && (
        <div className="m1-search-dropdown" role="region" aria-label="ผลการค้นหารายวิชา">
          <div className="m1-search-dropdown-head">
            <span className="m1-search-dropdown-count">
              ผลการค้นหา · วิทยาเขต{campusShortName} (
              {loadingCampus
                ? 'กำลังโหลด...'
                : `${filteredSubjects.length.toLocaleString()} รายการ`}
              )
            </span>
            <div className="m1-search-dropdown-head-right">
              <span className="m1-search-dropdown-hint">
                คลิกที่รายวิชาเพื่อดูรายละเอียดแต่ละ Sec วัน-เวลา ห้องเรียน และอาจารย์ผู้สอน
              </span>
              <button
                type="button"
                className="m1-dropdown-close-btn"
                onClick={() => setIsOpen(false)}
              >
                ปิด
              </button>
            </div>
          </div>

          {loadError ? (
            <div className="m1-dropdown-state is-error">
              <span>{loadError}</span>
              <button type="button" className="m1-btn-secondary" onClick={onRetryLoad}>
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : loadingCampus ? (
            <div className="m1-dropdown-state">
              กำลังโหลดข้อมูลรายวิชาของวิทยาเขต{campusShortName}...
            </div>
          ) : visibleSubjects.length === 0 ? (
            <div className="m1-dropdown-state">
              ไม่พบรายวิชาที่ตรงกับ &ldquo;{query.trim()}&rdquo; ในวิทยาเขต{campusShortName}
            </div>
          ) : (
            <div className="m1-dropdown-results">
              {visibleSubjects.map((subject) => {
                const selectedSec = enrolledSecMap.get(subject.id);
                const badge = getCourseBadgeInfo(subject);
                const shortEn = getShortEnTitle(subject);
                const { fac } = getFacultyLabel(subject);
                const secCount = Array.isArray(subject.sections) ? subject.sections.length : 0;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    className={`m1-dropdown-row is-clickable${selectedSec ? ' is-enrolled' : ''}`}
                    onClick={() => openCourseDetail(subject)}
                  >
                    <div className="m1-dropdown-row-main">
                      <div className="m1-dropdown-row-top">
                        <span className="m1-code-badge">{subject.code}</span>
                        <span className="m1-dropdown-row-title">{subject.nameTh}</span>
                        <span className="m1-dropdown-credit-pill">
                          {subject.creditNum} นก.
                        </span>
                        {badge && (
                          <span className={`m1-course-tag is-${badge.kind}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>

                      <div className="m1-dropdown-row-sub">
                        <span className="m1-dropdown-faculty">คณะ: {fac}</span>
                        {shortEn && (
                          <span className="m1-dropdown-en">· {shortEn}</span>
                        )}
                      </div>
                    </div>

                    <div className="m1-dropdown-row-right">
                      {selectedSec && (
                        <span className="m1-enrolled-sec-pill">
                          ✓ เลือก Sec {selectedSec}
                        </span>
                      )}
                      <span className="m1-detail-cta">
                        ดูรายละเอียด ({secCount} Sec) ›
                      </span>
                    </div>
                  </button>
                );
              })}

              {visibleSubjects.length < filteredSubjects.length && (
                <button
                  type="button"
                  className="m1-dropdown-more-btn"
                  onClick={() => setVisibleLimit((prev) => prev + MAX_DROPDOWN_ITEMS)}
                >
                  แสดงเพิ่มอีก {Math.min(MAX_DROPDOWN_ITEMS, filteredSubjects.length - visibleSubjects.length)} วิชา (เหลือ{' '}
                  {(filteredSubjects.length - visibleSubjects.length).toLocaleString()} รายการ)
                </button>
              )}
            </div>
          )}

          <div className="m1-modal-divider" />

          <div className="m1-dropdown-footer">
            <span className="m1-dropdown-fallback-text">ไม่พบรายวิชาที่ต้องการในระบบ?</span>
            <button
              type="button"
              className="m1-link-btn"
              onClick={() => {
                setIsOpen(false);
                openManualAddModal();
              }}
            >
              + เพิ่มวิชาด้วยตัวเอง
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * หน้าค้นหาวิชาสำหรับมือถือ (ตรงตาม 02 Mobile — ค้นหาวิชา ใน Figma)
 */
export function MobileSearchView({
  subjects = [],
  manifest = null,
  semesterId = '',
  campusCode = '01',
  loadingCampus = false,
  loadError = null,
  onChangeSemester,
  onChangeCampus,
  onRetryLoad,
  enrolledCourses = [],
  onOpenAutoScheduler,
}) {
  const {
    theme,
    searchQuery,
    setSearchQuery,
    openManualAddModal,
    openCourseDetail,
  } = usePart1Theme();
  const isDark = theme === 'dark';

  const query = searchQuery;
  const [visibleCount, setVisibleCount] = useState(MOBILE_VISIBLE_STEP);
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    setVisibleCount(MOBILE_VISIBLE_STEP);
  }, [deferredQuery, campusCode, semesterId]);

  const semesterOptions = manifest?.semesters || [];
  const activeSemester = useMemo(
    () => semesterOptions.find((s) => s.id === semesterId) || semesterOptions[0] || null,
    [semesterOptions, semesterId]
  );
  const campusOptions = activeSemester?.campuses || [];
  const activeCampus =
    campusOptions.find((c) => c.code === campusCode) || campusOptions[0] || null;
  const campusShortName = activeCampus?.shortName || 'หาดใหญ่';
  const semesterLabel = activeSemester?.label || '2/2569';

  const filteredSubjects = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((s) => matchesSearchQuery(s, q));
  }, [subjects, deferredQuery]);

  const visibleSubjects = useMemo(
    () => filteredSubjects.slice(0, visibleCount),
    [filteredSubjects, visibleCount]
  );

  const enrolledSecMap = useMemo(() => {
    const map = new Map();
    (enrolledCourses || []).forEach((item) => {
      map.set(item.subjectId, item.sec);
    });
    return map;
  }, [enrolledCourses]);

  const updatedLabel = formatThaiShortDate(manifest?.updatedAt);

  return (
    <section className="m1-mobile-search" aria-label="ค้นหารายวิชา">
      <div className="m1-mobile-filter-row">
        <label className="m1-mobile-select-pill is-grow">
          <span>
            {campusShortName} ({campusOptions.length || 5} แห่ง) ▾
          </span>
          <select
            aria-label="เลือกวิทยาเขต"
            value={campusCode}
            onChange={(e) => onChangeCampus?.(e.target.value)}
            className="m1-native-select-overlay"
          >
            {campusOptions.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.subjectCount.toLocaleString()})
              </option>
            ))}
          </select>
        </label>

        <label className="m1-mobile-select-pill">
          <span>{semesterLabel} ▾</span>
          <select
            aria-label="เลือกภาคการศึกษา"
            value={semesterId}
            onChange={(e) => onChangeSemester?.(e.target.value)}
            className="m1-native-select-overlay"
          >
            {semesterOptions.map((sem) => (
              <option key={sem.id} value={sem.id}>
                {sem.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="m1-wide-search-box is-mobile">
        <img
          src={navSearchActive}
          alt=""
          width={16}
          height={16}
          className={isDark ? 'm1-search-icon m1-icon-brand-dark' : 'm1-search-icon'}
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="พิมพ์รหัสวิชา หรือชื่อวิชา..."
          className="m1-wide-search-input"
          aria-label="ค้นหารายวิชา"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="m1-search-clear-btn"
            onClick={() => setSearchQuery('')}
            aria-label="ล้างคำค้นหา"
          >
            ×
          </button>
        )}
      </div>

      <button
        type="button"
        className="m1-btn-secondary m1-btn-full"
        onClick={onOpenAutoScheduler}
      >
        จัดตารางอัตโนมัติ
      </button>

      {loadError ? (
        <div className="m1-dropdown-state is-error">
          <span>{loadError}</span>
          <button type="button" className="m1-btn-secondary" onClick={onRetryLoad}>
            ลองใหม่อีกครั้ง
          </button>
        </div>
      ) : loadingCampus ? (
        <div className="m1-dropdown-state">กำลังโหลดรายวิชาวิทยาเขต{campusShortName}...</div>
      ) : visibleSubjects.length === 0 ? (
        <div className="m1-dropdown-state">
          ไม่พบรายวิชาที่ตรงกับ &ldquo;{query.trim()}&rdquo;
        </div>
      ) : (
        <div className="m1-mobile-course-list">
          {visibleSubjects.map((subject) => {
            const selectedSec = enrolledSecMap.get(subject.id);
            const badge = getCourseBadgeInfo(subject);
            const shortEn = getShortEnTitle(subject);
            const { fac } = getFacultyLabel(subject);
            const secCount = Array.isArray(subject.sections) ? subject.sections.length : 0;

            return (
              <button
                key={subject.id}
                type="button"
                className={`m1-mobile-course-card is-clickable${selectedSec ? ' is-enrolled' : ''}`}
                onClick={() => openCourseDetail(subject)}
              >
                <div className="m1-mobile-course-top">
                  <div className="m1-mobile-course-code-group">
                    <span className="m1-mobile-course-code">{subject.code}</span>
                    <span className="m1-mobile-course-credits">· {subject.creditNum} นก.</span>
                  </div>
                  <div className="m1-mobile-course-top-badges">
                    {selectedSec && (
                      <span className="m1-enrolled-sec-pill">✓ Sec {selectedSec}</span>
                    )}
                    {badge && (
                      <span className={`m1-course-tag is-${badge.kind}`}>{badge.label}</span>
                    )}
                  </div>
                </div>

                <div className="m1-mobile-course-name">
                  {subject.nameTh}
                </div>

                {shortEn && <div className="m1-mobile-course-en">{shortEn}</div>}

                <div className="m1-mobile-course-faculty">คณะที่เปิดสอน: {fac}</div>

                <div className="m1-mobile-course-foot">
                  <span className="m1-mobile-sec-count">{secCount} Section</span>
                  <span className="m1-detail-cta">ดูรายละเอียด / เลือก Sec ›</span>
                </div>
              </button>
            );
          })}

          {visibleSubjects.length < filteredSubjects.length && (
            <button
              type="button"
              className="m1-btn-secondary m1-btn-full"
              onClick={() => setVisibleCount((prev) => prev + MOBILE_VISIBLE_STEP)}
            >
              โหลดเพิ่มเติม ({(filteredSubjects.length - visibleSubjects.length).toLocaleString()} รายวิชา)
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        className="m1-mobile-manual-fallback"
        onClick={openManualAddModal}
      >
        <span className="m1-mobile-fallback-muted">ไม่พบวิชาในระบบ?</span>
        <span className="m1-mobile-fallback-link">+ เพิ่มวิชาด้วยตัวเอง</span>
      </button>

      <div className="m1-mobile-updated-at">ดึงข้อมูลล่าสุด: {updatedLabel}</div>
    </section>
  );
}
