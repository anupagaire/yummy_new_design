'use client';

import Link from 'next/link';

import StaffAttendance from '@/components/attendance/StaffAttendance';

export default function MyAttendancePage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-20 border-b border-primary/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <Link href="/profile" className="text-sm font-bold text-primary hover:opacity-80">
            ← My profile
          </Link>
          <span className="text-xs font-semibold text-primary/50">My attendance</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-6">
        <div className="mb-4">
          <h1 className="text-lg font-extrabold text-primary sm:text-xl">Attendance</h1>
          <p className="text-xs text-primary/50">
            Clock in when you reach the restaurant. Your record is verified automatically.
          </p>
        </div>
        <StaffAttendance />
      </main>
    </div>
  );
}
