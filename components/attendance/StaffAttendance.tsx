'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, CalendarDays, Camera, CheckCircle2, Clock3, Loader2,
  LogIn, LogOut, MapPin, RefreshCw, ShieldCheck, Smartphone, Timer,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import {
  AttendanceRecord, AttendanceRequestError, MyAttendanceResponse,
  checkInAttendance, checkOutAttendance, compressSelfie, fetchMyAttendance,
  fetchTodayAttendance, formatClock, formatMinutes, getDeviceLabel,
  getPosition, getDeviceFingerprint, attendanceStatusStyle,
} from '@/lib/attendance';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function Alert({ type, msg }: { type: 'success' | 'error' | 'info'; msg: string }) {
  const styles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    error: 'bg-red-50 border-red-200 text-red-700',
    info: 'bg-sky-50 border-sky-200 text-sky-700',
  } as const;
  const Icon = type === 'success' ? CheckCircle2 : type === 'info' ? ShieldCheck : AlertCircle;
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs sm:text-sm ${styles[type]}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

function elapsedLabel(fromIso: string, now: number): string {
  const started = new Date(fromIso).getTime();
  if (Number.isNaN(started)) return '—';
  const totalSeconds = Math.max(0, Math.floor((now - started) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Guidance shown when the server rejects a check-in, keyed by error code. */
function rejectionHint(code: string): string | null {
  switch (code) {
    case 'location_required':
      return 'Location is switched off. Allow location access for this site, then tap Clock in again.';
    case 'outside_geo_fence':
      return 'Move closer to the restaurant (or ask your manager to widen the check-in radius) and try again.';
    case 'selfie_required':
      return 'A selfie is required. Allow camera access and take a fresh photo.';
    case 'untrusted_device':
      return 'This device is not approved for your account. Ask your manager to approve it in the attendance board.';
    case 'bad_pin':
      return 'The attendance PIN is incorrect. Try again or ask your manager to reset it.';
    case 'not_a_working_day':
      return 'Today is not a working day for this restaurant. Ask your manager to add it in attendance settings.';
    case 'already_checked_out':
      return 'You already completed a shift today. Ask your manager to correct the record if that is wrong.';
    default:
      return null;
  }
}

export default function StaffAttendance() {
  const { currentUser } = useAuth();
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<MyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; hint: string | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const fileInput = useRef<HTMLInputElement | null>(null);

  const monthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [todayRes, historyRes] = await Promise.all([
        fetchTodayAttendance(),
        fetchMyAttendance(),
      ]);
      setToday(todayRes.record);
      setHistory(historyRes);
    } catch (err: any) {
      setError({ msg: err?.message || 'Could not load your attendance.', hint: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live shift timer.
  useEffect(() => {
    if (!today?.check_in_at || today?.check_out_at) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [today?.check_in_at, today?.check_out_at]);

  const pickSelfie = (file: File | null) => {
    setSelfie(file);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleCheckIn = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const coords = await getPosition();
      const blob = selfie ? await compressSelfie(selfie) : null;
      const res = await checkInAttendance({ coords, selfie: blob });
      setToday(res.attendance);
      pickSelfie(null);
      setNotice(res.created ? `Checked in at ${formatClock(res.attendance.check_in_at)}. Have a good shift!` : res.detail);
      await load();
    } catch (err: any) {
      const code = err instanceof AttendanceRequestError ? err.code : 'attendance_error';
      setError({ msg: err?.message || 'Check-in failed.', hint: rejectionHint(code) });
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const coords = await getPosition().catch(() => null);
      const res = await checkOutAttendance({ coords });
      setToday(res.attendance);
      setNotice(`Checked out. Worked ${formatMinutes(res.attendance.worked_minutes)} today.`);
      await load();
    } catch (err: any) {
      setError({ msg: err?.message || 'Check-out failed.', hint: null });
    } finally {
      setBusy(false);
    }
  };

  const onShift = Boolean(today?.check_in_at && !today?.check_out_at);
  const summary = history?.summary;
  const records = history?.results ?? [];

  // ── Month calendar ──────────────────────────────────────────────────
  const calendar = useMemo(() => {
    const nowDate = new Date();
    const year = nowDate.getFullYear();
    const month = nowDate.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leading = first.getDay();
    const byDate = new Map(records.map((r) => [r.date, r]));
    const cells: { day: number | null; record?: AttendanceRecord }[] = [];
    for (let i = 0; i < leading; i += 1) cells.push({ day: null });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ day, record: byDate.get(iso) });
    }
    return { label: `${MONTH_NAMES[month]} ${year}`, cells };
  }, [records]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-48 animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />)}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8 sm:space-y-5">
      {error && <Alert type="error" msg={error.hint ? `${error.msg} ${error.hint}` : error.msg} />}
      {notice && <Alert type="success" msg={notice} />}

      {/* ── Clock card ─────────────────────────────────────────────── */}
      <section
        className={`overflow-hidden rounded-2xl border shadow-sm ${
          onShift ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white' : 'border-primary/10 bg-white'
        }`}
      >
        <div className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 sm:h-20 sm:w-20 ${
                onShift ? 'border-emerald-400 bg-emerald-100 text-emerald-700' : 'border-primary/20 bg-primary/5 text-primary/50'
              }`}
            >
              {onShift ? <Timer className="h-7 w-7 sm:h-8 sm:w-8" /> : <Clock3 className="h-7 w-7 sm:h-8 sm:w-8" />}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary/40">
                {onShift ? 'On shift' : today?.check_out_at ? 'Shift complete' : 'Not checked in'}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-primary sm:text-3xl">
                {onShift && today?.check_in_at ? elapsedLabel(today.check_in_at, now) : formatClock(today?.check_in_at)}
              </p>
              <p className="mt-1 text-xs text-primary/60">
                {onShift && today?.check_in_at
                  ? `Since ${formatClock(today.check_in_at)}${today.status === 'late' ? ' · marked late' : ''}`
                  : today?.check_out_at
                    ? `Worked ${formatMinutes(today.worked_minutes)}`
                    : (currentUser?.name ? `Hi ${currentUser.name.split(' ')[0]}, ready to start?` : 'Ready to start?')}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            {onShift ? (
              <Button
                onClick={handleCheckOut}
                disabled={busy}
                size="lg"
                className="h-12 w-full rounded-xl bg-primary text-sm font-bold sm:w-44"
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
                Clock out
              </Button>
            ) : (
              <Button
                onClick={handleCheckIn}
                disabled={busy || !selfie}
                size="lg"
                className="h-12 w-full rounded-xl bg-emerald-600 text-sm font-bold hover:bg-emerald-700 sm:w-44"
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
                Clock in
              </Button>
            )}
            <span className="flex items-center gap-1.5 text-[11px] text-primary/45">
              <MapPin className="h-3.5 w-3.5" /> Location verified
              <span className="text-primary/20">·</span>
              <Smartphone className="h-3.5 w-3.5" /> {getDeviceLabel()}
            </span>
          </div>
        </div>

        {/* Selfie capture (required before a check-in) */}
        {!onShift && (
          <div className="flex items-center gap-3 border-t border-primary/10 bg-white/70 px-4 py-3 sm:px-6">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => pickSelfie(e.target.files?.[0] ?? null)}
            />
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Check-in selfie preview" className="h-14 w-14 rounded-xl object-cover ring-2 ring-emerald-300" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-dashed border-primary/20 text-primary/30">
                <Camera className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-primary">
                {selfie ? 'Selfie ready' : 'Take a selfie to check in'}
              </p>
              <p className="text-[11px] text-primary/50">
                {selfie ? 'Tap Clock in — your location is captured automatically.' : 'Front camera · used only to verify attendance.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} className="shrink-0 rounded-lg text-xs">
              {selfie ? 'Retake' : 'Open camera'}
            </Button>
          </div>
        )}
      </section>

      {/* ── Month summary ──────────────────────────────────────────── */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Present', value: summary?.present ?? 0, tone: 'text-emerald-600' },
          { label: 'Late', value: summary?.late ?? 0, tone: 'text-amber-600' },
          { label: 'Absent', value: summary?.absent ?? 0, tone: 'text-red-600' },
          { label: 'Hours worked', value: formatMinutes(summary?.total_worked_minutes ?? 0), tone: 'text-primary' },
        ].map((tile) => (
          <div key={tile.label} className="rounded-xl border border-primary/10 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary/40">{tile.label}</p>
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${tile.tone}`}>{tile.value}</p>
          </div>
        ))}
      </section>

      {history?.joined_on && (
        <p className="flex items-center gap-1.5 px-1 text-[11px] text-primary/50">
          <CalendarDays className="h-3.5 w-3.5" />
          Attendance is recorded from your joining date ({new Date(`${history.joined_on}T00:00:00`).toLocaleDateString()}).
        </p>
      )}

      {/* ── Month calendar ─────────────────────────────────────────── */}
      <section className="rounded-2xl border border-primary/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-primary">{calendar.label}</h2>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary/60 hover:bg-primary/5"
          >
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <span key={`${d}-${i}`} className="text-[10px] font-bold uppercase text-primary/30">{d}</span>
          ))}
          {calendar.cells.map((cell, index) => {
            if (cell.day === null) return <span key={`pad-${index}`} />;
            const style = cell.record ? attendanceStatusStyle(cell.record.status) : null;
            const isToday = cell.record?.date === today?.date;
            return (
              <div
                key={cell.day}
                title={cell.record ? `${cell.record.date} · ${style?.label}` : `${cell.day}`}
                className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
                  cell.record ? style!.className : 'bg-gray-50 text-primary/25'
                } ${isToday ? 'ring-2 ring-primary/40' : ''}`}
              >
                <span>{cell.day}</span>
                {cell.record && <span className={`h-1.5 w-1.5 rounded-full ${style!.dot}`} />}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Recent records ─────────────────────────────────────────── */}
      <section className="rounded-2xl border border-primary/10 bg-white shadow-sm">
        <h2 className="border-b border-primary/10 px-4 py-3 text-sm font-bold text-primary sm:px-5">Recent days</h2>
        {records.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-primary/50 sm:px-5">
            No attendance yet this month. Clock in to start your record.
          </p>
        ) : (
          <ul className="divide-y divide-primary/5">
            {records.slice(0, 10).map((record) => {
              const style = attendanceStatusStyle(record.status);
              return (
                <li key={record.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-primary">
                      {new Date(`${record.date}T00:00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
                    </p>
                    <p className="text-[11px] text-primary/50">
                      {record.check_in_at ? formatClock(record.check_in_at) : '—'}
                      {' → '}
                      {record.check_out_at ? formatClock(record.check_out_at) : record.is_open ? 'on shift' : '—'}
                      {record.is_corrected ? ' · corrected' : ''}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.className}`}>{style.label}</span>
                  <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums text-primary/70">
                    {formatMinutes(record.worked_minutes)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-primary/40">
        Check-in is verified with your location, this device
        (<span className="font-semibold">{getDeviceFingerprint().slice(0, 12)}…</span>) and a selfie.
        Signing in alone never counts as attendance.
      </p>
    </div>
  );
}
