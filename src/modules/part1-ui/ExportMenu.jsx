import React from 'react';
import { ExportSlot } from '../part5-export-qa/ExportSlot';

/**
 * Thin wrapper เชื่อมปุ่ม "เซฟรูป / .ics" บน Topbar ไปยังโมดูลส่วนที่ 5 (ExportSlot)
 */
export function ExportMenu({ enrolledCourses = [], activePlan = 'A' }) {
  return <ExportSlot enrolledCourses={enrolledCourses} activePlan={activePlan} />;
}
