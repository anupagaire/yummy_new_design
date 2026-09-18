'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock3, UserCheck, UserMinus, UserX } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import {
  type AttendanceRecord, type LiveAttendanceSummary,
  fetchLiveAttendance, formatClock,
} from '@/lib/attendance';

/**
 * Who is at work right now, on the admin dashboard home.
 *
 * Attendance already existed but was only reachable by digging through the
 * sidebar, so managers never found it. This surfaces the headline numbers and
 * deep-links into the board.
 *
 * Users without the `manageStaff` permission get a 403 and see nothing.
 */
export default function AttendanceSummaryCard() {
  const realtime = useRealtimeStream();
  const [summary, setSummary] = useState<LiveAttendanceSummary | null>(null);
  const [onShift, setOnShift] = useState<AttendanceRecord[]>([]);
  const [allowed, setAllowed] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetchLiveAttendance();
      setSummary(res.summary ?? null);
      setOnShift(res.results.slice(0, 3));
      setAllowed(true);
    } catch (err: any) {
      // 403 → this role may not view attendance; render nothing rather than an
      // error the user cannot act on.
      if (err?.status === 403) setAllowed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // A check-in/out anywhere refreshes the card immediately (SSE is the fast
  // path), so the poll only has to catch a missed event: slower while the
  // stream is live, and never on a hidden tab.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe('attendance_changed', load);
    const intervalMs = realtime.connected ? 300_000 : 60_000;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsubscribe();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [realtime, load]);

  if (!allowed) return null;

  if (loading) {
    return <div className="mb-6 h-28 animate-pulse rounded-xl bg-white" />;
  }

  const tiles = [
    { label: 'On shift now', value: summary?.on_shift ?? 0, icon: UserCheck, tone: 'text-emerald-600' },
    { label: 'Late today', value: summary?.late ?? 0, icon: Clock3, tone: 'text-amber-600' },
    { label: 'Not checked in', value: summary?.not_checked_in ?? 0, icon: UserMinus, tone: 'text-sky-600' },
    { label: 'Absent today', value: summary?.absent ?? 0, icon: UserX, tone: 'text-red-600' },
  ];

  return (
    <Card className="mb-6 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
        <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
          <UserCheck className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" />
          Attendance today
        </CardTitle>
        <Link
          href="/restaurant-admin/staffs?tab=attendance"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#513012] hover:underline"
        >
          Open attendance <ArrowRight className="h-3 w-3" />
        </Link>
      </CardHeader>

      <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="rounded-xl border border-[#513012]/10 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                <Icon className="h-3.5 w-3.5" /> {label}
              </p>
              <p className={`mt-1 text-xl font-extrabold tabular-nums ${tone}`}>{value}</p>
            </div>
          ))}
        </div>

        {onShift.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-gray-400">On shift:</span>
            {onShift.map((record) => (
              <span
                key={record.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                {record.user_name} · since {formatClock(record.check_in_at)}
              </span>
            ))}
            {(summary?.on_shift ?? 0) > onShift.length && (
              <Link
                href="/restaurant-admin/attendance"
                className="text-[11px] font-semibold text-[#513012] hover:underline"
              >
                +{(summary?.on_shift ?? 0) - onShift.length} more
              </Link>
            )}
          </div>
        )}

        {(summary?.not_checked_out ?? 0) > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800">
            {summary?.not_checked_out} open shift
            {(summary?.not_checked_out ?? 0) > 1 ? 's' : ''} nobody checked out of — {' '}
            <Link href="/restaurant-admin/attendance" className="underline">
              review on the attendance board
            </Link>{' '}
            instead of counting them as on shift.
          </p>
        )}

        {summary && summary.expected === 0 && (
          <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
            No staff have clocked in yet. Check-in starts counting once your team uses the attendance page.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
