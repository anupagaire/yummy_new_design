'use client';

import AdminAttendanceBoard from '@/components/attendance/AdminAttendanceBoard';
import { useRequirePermission } from '@/hooks/usePermission';

export default function AdminAttendancePage() {
  // Attendance administration belongs to whoever can manage staff.
  useRequirePermission('manageStaff');

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <AdminAttendanceBoard />
    </div>
  );
}
