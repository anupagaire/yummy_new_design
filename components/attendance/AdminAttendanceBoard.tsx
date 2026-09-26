'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, AlertTriangle, CalendarDays, CheckCircle2, Clock3, Download, Loader2, Lock,
  Plus, RefreshCw, Save, ScanFace, ShieldCheck, Smartphone, Trash2, Unlock, Users,
} from 'lucide-react';

import CalendarModeToggle from '@/components/attendance/CalendarModeToggle';
import LocationSettings from '@/components/restaurant-admin/LocationSettings';
import { useCalendarMode } from '@/hooks/useCalendarMode';
import { formatBsDate } from '@/lib/nepaliDate';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { fetchBranches, updateBranch, type Branch } from '@/lib/branches';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TablePagination } from '@/components/ui/pagination';
import {
  AttendanceRecord, AttendanceSettings, FaceAttemptRecord, FaceProfileRecord,
  StaffDeviceRecord,
  approveStaffDevice, attendanceStatusStyle,
  correctAttendance, downloadAttendanceCsv, exemptFaceProfile, fetchAttendanceList, fetchAttendanceSettings,
  fetchFaceAttempts, fetchFaceProfiles, fetchLiveAttendance, fetchStaffDevices,
  formatClock, formatMinutes, resetFaceProfile, revokeStaffDevice,
  unlockFaceProfile, updateAttendanceSettings,
} from '@/lib/attendance';

type Tab = 'live' | 'records' | 'devices' | 'faces' | 'policy';
type Scope = 'today' | 'week' | 'month';

const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: 'live', label: 'Live now', icon: Users },
  { key: 'records', label: 'Records', icon: CalendarDays },
  { key: 'devices', label: 'Devices', icon: Smartphone },
  { key: 'faces', label: 'Faces', icon: ScanFace },
  { key: 'policy', label: 'Policy', icon: ShieldCheck },
];

/**
 * Rows shown per page in the Records list. A month of check-ins runs to
 * hundreds of rows, and mounting them all was the cost of switching tabs —
 * each row also runs a Bikram Sambat date conversion and an Intl format. The
 * list is held in memory, so paging is purely a render-window decision.
 */
const RECORDS_PAGE_SIZE = 30;

/**
 * The boolean check-in policy rows, in the order they are shown.
 *
 * `kiosk_qr_enabled` is reserved — the rotating-QR kiosk is not built yet — so
 * its row is marked `disabled`. The toggle must not be switchable: turning on a
 * control that does nothing reads as a saved setting that silently has no
 * effect, and there is no kiosk check-in for it to enable.
 */
const POLICY_TOGGLES: {
  key:
    | 'require_geo_fence'
    | 'require_selfie'
    | 'bind_device'
    | 'require_pin'
    | 'auto_mark_absent'
    | 'kiosk_qr_enabled';
  title: string;
  hint: string;
  disabled?: boolean;
}[] = [
  { key: 'require_geo_fence', title: 'Require location inside the radius', hint: 'A check-in from outside the branch is rejected.' },
  { key: 'require_selfie', title: 'Require a check-in selfie', hint: 'Stops a colleague clocking in for someone else.' },
  { key: 'bind_device', title: 'Bind each staff member to one device', hint: 'A second phone needs manager approval.' },
  {
    key: 'require_pin',
    title: 'Require a personal PIN',
    hint: 'Extra factor for shared tablets. Set each person\u2019s PIN in Staff Management; a staff member with no PIN is flagged, not blocked.',
  },
  { key: 'auto_mark_absent', title: 'Mark absentees automatically', hint: 'Staff with no check-in are marked absent at the end of the day.' },
  { key: 'kiosk_qr_enabled', title: 'Kiosk mode (coming soon)', hint: 'A rotating QR on a branch tablet. Not available yet.', disabled: true },
];

/** ISO timestamp → the local `YYYY-MM-DDTHH:MM` a datetime-local input expects. */
function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** How a check-in was verified, for the Records table. */
function verificationBadge(record: AttendanceRecord): { label: string; className: string } {
  switch (record.verification_state) {
    case 'face':
      return { label: 'Face', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
    case 'liveness_only':
      return { label: 'Liveness only', className: 'border-amber-200 bg-amber-50 text-amber-700' };
    case 'pending_enrolment':
      return { label: 'Not enrolled', className: 'border-amber-200 bg-amber-50 text-amber-700' };
    case 'exempt':
      return { label: 'Exempt', className: 'border-sky-200 bg-sky-50 text-sky-700' };
    case 'unavailable':
      return { label: 'Unverified', className: 'border-orange-200 bg-orange-50 text-orange-700' };
    case 'failed':
      return { label: 'Failed', className: 'border-red-200 bg-red-50 text-red-700' };
    default:
      return { label: '—', className: 'border-gray-200 bg-gray-50 text-gray-500' };
  }
}

function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function scopeRange(scope: Scope): { from: string; to: string } {
  const now = new Date();
  const to = isoDay(now);
  if (scope === 'today') return { from: to, to };
  if (scope === 'week') {
    const start = new Date(now);
    // Week starts on Sunday (Nepali work weeks commonly run Sun–Fri).
    start.setDate(now.getDate() - now.getDay());
    return { from: isoDay(start), to };
  }
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: isoDay(start), to };
}

function elapsedSince(iso: string | null): string {
  if (!iso) return '—';
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  return formatMinutes(minutes);
}

export default function AdminAttendanceBoard() {
  const realtime = useRealtimeStream();
  const [tab, setTab] = useState<Tab>('live');
  const [scope, setScope] = useState<Scope>('today');
  const [calendarMode, setCalendarMode] = useCalendarMode();
  const [live, setLive] = useState<AttendanceRecord[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [devices, setDevices] = useState<StaffDeviceRecord[]>([]);
  const [settings, setSettings] = useState<AttendanceSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<AttendanceSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [correction, setCorrection] = useState({ status: 'present', check_in_at: '', check_out_at: '', reason: '' });
  const [faces, setFaces] = useState<FaceProfileRecord[]>([]);
  const [facesAvailable, setFacesAvailable] = useState(true);
  const [facesUnavailableReason, setFacesUnavailableReason] = useState<string | null>(null);
  const [openAttempts, setOpenAttempts] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<FaceAttemptRecord[]>([]);
  // Every row attendance can apply to: the main location plus each branch.
  const [branches, setBranches] = useState<Branch[]>([]);
  const [openLocationId, setOpenLocationId] = useState<number | null>(null);
  const [recordsPage, setRecordsPage] = useState(1);

  const range = useMemo(() => scopeRange(scope), [scope]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [liveRes, listRes] = await Promise.all([
        fetchLiveAttendance(),
        fetchAttendanceList({ from: range.from, to: range.to }),
      ]);
      setLive(liveRes.results);
      setRecords(listRes.results);
    } catch (err: any) {
      setError(err?.message || 'Could not load attendance.');
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => { load(); }, [load]);

  // Live updates: a check-in/out on any device refreshes the board over SSE.
  // The interval is only a safety net for a dropped event — it backs off while
  // the stream is live and pauses on a hidden tab (returning catches it up).
  useEffect(() => {
    if (!realtime) return;
    const refresh = () => load();
    const unsub = realtime.subscribe('attendance_changed', refresh);
    const intervalMs = realtime.connected ? 300_000 : 60_000;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refresh();
    }, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsub();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [realtime, load]);

  const loadDevices = useCallback(async () => {
    try {
      setDevices((await fetchStaffDevices()).results);
    } catch (err: any) {
      setError(err?.message || 'Could not load devices.');
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const data = await fetchAttendanceSettings();
      setSettings(data);
      setSettingsDraft(data);
    } catch (err: any) {
      setError(err?.message || 'Could not load attendance settings.');
    }
  }, []);

  /**
   * The rows the geo-fence can be measured from.
   *
   * `include_root` is required: without it a single-location venue returns an
   * empty list (branches only) and the main row — the one attendance settings
   * live on — would be missing from the list entirely.
   *
   * A row with no coordinates is skipped by the server, which is exactly what
   * staff see as "Branch location not set" under Clock in. Open the first such
   * row so the fix is one click away, but never re-open one the user closed.
   */
  const loadBranchLocations = useCallback(async () => {
    try {
      const list = await fetchBranches({ includeRoot: true });
      setBranches(list);
      // Skip deactivated rows when picking one to open: their staff are not
      // clocking in, so a missing coordinate there is not the one to fix first.
      setOpenLocationId((current) =>
        current
          ?? list.find(
            (row) => row.status !== false && (row.latitude == null || row.longitude == null),
          )?.id
          ?? null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load branch locations.');
    }
  }, []);

  const loadFaces = useCallback(async () => {
    try {
      const data = await fetchFaceProfiles();
      setFaces(data.results);
      setFacesAvailable(data.available);
      setFacesUnavailableReason(data.unavailable_reason);
    } catch (err: any) {
      setError(err?.message || 'Could not load face enrolments.');
    }
  }, []);

  useEffect(() => {
    if (tab === 'devices') loadDevices();
    if (tab === 'faces') loadFaces();
    if (tab === 'policy') {
      loadSettings();
      loadBranchLocations();
    }
  }, [tab, loadDevices, loadFaces, loadSettings, loadBranchLocations]);

  const showAttempts = async (profileId: number) => {
    if (openAttempts === profileId) {
      setOpenAttempts(null);
      return;
    }
    try {
      setOpenAttempts(profileId);
      setAttempts((await fetchFaceAttempts(profileId)).results);
    } catch (err: any) {
      setError(err?.message || 'Could not load attempts.');
    }
  };

  const doExport = async () => {
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      // Month of the window currently on screen, so the CSV matches it.
      await downloadAttendanceCsv(new Date().toISOString().slice(0, 7));
      setNotice('Payroll CSV downloaded.');
    } catch (err: any) {
      setError(err?.message || 'Could not export attendance.');
    } finally {
      setExporting(false);
    }
  };

  const resetFace = async (profile: FaceProfileRecord) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await resetFaceProfile(profile.id, 'manager reset from attendance board');
      setNotice(result.detail);
      await loadFaces();
    } catch (err: any) {
      setError(err?.message || 'Could not reset the enrolment.');
    } finally {
      setBusy(false);
    }
  };

  const unlockFace = async (profile: FaceProfileRecord) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await unlockFaceProfile(profile.id);
      setNotice('Face verification unlocked for this staff member.');
      await loadFaces();
    } catch (err: any) {
      setError(err?.message || 'Could not unlock.');
    } finally {
      setBusy(false);
    }
  };

  const toggleExempt = async (profile: FaceProfileRecord) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await exemptFaceProfile(profile.id, {
        exempt: !profile.is_exempt,
        reason: profile.is_exempt ? '' : 'granted from attendance board',
      });
      setNotice(result.detail);
      await loadFaces();
    } catch (err: any) {
      setError(err?.message || 'Could not change the exemption.');
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    if (!settingsDraft) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const updated = await updateAttendanceSettings({
        ...settingsDraft,
        // Never persist the reserved kiosk flag: with no kiosk check-in built,
        // saving it as "on" would advertise a control that does nothing. Forcing
        // it off also clears a value left on by an older build.
        kiosk_qr_enabled: false,
      });
      setSettings(updated);
      setSettingsDraft(updated);
      setNotice('Attendance policy saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  const approve = async (id: number) => {
    try { await approveStaffDevice(id); await loadDevices(); } catch (err: any) { setError(err?.message); }
  };
  const revoke = async (id: number) => {
    try { await revokeStaffDevice(id); await loadDevices(); } catch (err: any) { setError(err?.message); }
  };

  const startEdit = (record: AttendanceRecord) => {
    setEditing(record.id);
    setCorrection({
      status: record.status,
      check_in_at: record.check_in_at ? record.check_in_at.slice(0, 16) : '',
      check_out_at: record.check_out_at ? record.check_out_at.slice(0, 16) : '',
      reason: '',
    });
  };

  const submitCorrection = async (record: AttendanceRecord) => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await correctAttendance(record.id, {
        status: correction.status,
        check_in_at: correction.check_in_at || undefined,
        check_out_at: correction.check_out_at || undefined,
        reason: correction.reason,
      });
      setEditing(null);
      setNotice('Attendance corrected and logged.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not save the correction.');
    } finally {
      setBusy(false);
    }
  };

  // Per-staff summary for the selected range.
  const staffSummary = useMemo(() => {
    const map = new Map<number, { name: string; present: number; late: number; absent: number; minutes: number }>();
    records.forEach((r) => {
      const entry = map.get(r.user) ?? { name: r.user_name || `#${r.user}`, present: 0, late: 0, absent: 0, minutes: 0 };
      if (r.status === 'present') entry.present += 1;
      if (r.status === 'late') { entry.late += 1; entry.present += 1; }
      if (r.status === 'absent') entry.absent += 1;
      entry.minutes += r.worked_minutes || 0;
      map.set(r.user, entry);
    });
    return Array.from(map.entries()).map(([user, value]) => ({ user, ...value }));
  }, [records]);

  // Only a window of records is mounted. The page is clamped so a shorter
  // range (or a switch to Today) can never leave the list showing an empty slice.
  const recordsTotalPages = Math.max(1, Math.ceil(records.length / RECORDS_PAGE_SIZE));
  const recordsViewPage = Math.min(recordsPage, recordsTotalPages);
  const recordsRangeStart = records.length === 0 ? 0 : (recordsViewPage - 1) * RECORDS_PAGE_SIZE + 1;
  const recordsRangeEnd = Math.min(recordsViewPage * RECORDS_PAGE_SIZE, records.length);
  const pagedRecords = useMemo(
    () => records.slice((recordsViewPage - 1) * RECORDS_PAGE_SIZE, recordsViewPage * RECORDS_PAGE_SIZE),
    [records, recordsViewPage],
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-primary sm:text-xl">Attendance</h1>
          <p className="text-xs text-primary/50">
            Who is on shift right now, plus records, devices and the check-in policy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" size="sm" className="rounded-lg text-xs"
            disabled={exporting}
            onClick={doExport}
          >
            {exporting ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-3.5 w-3.5" />
            )}
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg text-xs" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-primary/10 bg-white p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === key ? 'bg-primary text-white shadow-sm' : 'text-primary/60 hover:bg-primary/5'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ── Live now ────────────────────────────────────────────── */}
      {tab === 'live' && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary/60">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            {live.length} staff on shift right now
          </div>
          {live.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-primary/15 bg-white p-8 text-center">
              <Clock3 className="mx-auto h-8 w-8 text-primary/20" />
              <p className="mt-2 text-sm font-semibold text-primary/70">Nobody is on shift</p>
              <p className="text-xs text-primary/45">Staff appear here as soon as they clock in.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((record) => (
                <div key={record.id} className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-card p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                      {(record.user_name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-primary">{record.user_name}</p>
                      <p className="text-[11px] text-primary/55">Since {formatClock(record.check_in_at)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Clock3 className="h-3.5 w-3.5" /> {elapsedSince(record.check_in_at)} on shift
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 font-bold ${attendanceStatusStyle(record.status).className}`}>
                      {attendanceStatusStyle(record.status).label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Records ─────────────────────────────────────────────── */}
      {tab === 'records' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['today', 'week', 'month'] as Scope[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => { setScope(key); setRecordsPage(1); }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  scope === key ? 'border-primary bg-primary text-white' : 'border-primary/15 text-primary/60 hover:bg-primary/5'
                }`}
              >
                {key === 'today' ? 'Today' : key === 'week' ? 'This week' : 'This month'}
              </button>
            ))}
            <CalendarModeToggle mode={calendarMode} onChange={setCalendarMode} className="ml-auto" />
            <span className="text-[11px] text-primary/45">
              {range.from} → {range.to}
            </span>
          </div>

          {staffSummary.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-primary/10 bg-white p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-primary/40">Per-staff summary</p>
              <div className="flex gap-2">
                {staffSummary.map((row) => (
                  <div key={row.user} className="min-w-[140px] rounded-xl bg-primary/[0.03] p-2.5">
                    <p className="truncate text-xs font-bold text-primary">{row.name}</p>
                    <p className="mt-1 text-[11px] text-primary/60">
                      {row.present}P · {row.late}L · {row.absent}A
                    </p>
                    <p className="text-[11px] font-semibold text-primary/70">{formatMinutes(row.minutes)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-primary/10 bg-white">
            {loading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-primary/5" />)}
              </div>
            ) : records.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-primary/50">No attendance records in this range.</p>
            ) : (
              <ul className="divide-y divide-primary/5">
                {pagedRecords.map((record) => {
                  const style = attendanceStatusStyle(record.status);
                  const bs = formatBsDate(record.date);
                  const adLabel = new Date(`${record.date}T00:00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
                  const showBs = calendarMode === 'bs' && Boolean(bs);
                  return (
                    <li key={record.id} className="px-3 py-3 sm:px-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-primary">{record.user_name}</p>
                          <p className="text-[11px] text-primary/50">
                            {showBs && bs ? `${bs.neWithWeekday} · ` : `${adLabel} · `}
                            {record.check_in_at ? formatClock(record.check_in_at) : '—'}
                            {' → '}{record.check_out_at ? formatClock(record.check_out_at) : record.is_open ? 'on shift' : '—'}
                          </p>
                          {showBs && <p className="text-[10px] text-primary/40">{adLabel}</p>}
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-primary/70">{formatMinutes(record.worked_minutes)}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.className}`}>{style.label}</span>
                        {(() => {
                          const badge = verificationBadge(record);
                          return (
                            <span
                              title={
                                typeof record.face_match_score === 'number'
                                  ? `Face match score ${record.face_match_score.toFixed(2)}`
                                  : 'How this check-in was verified'
                              }
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => (editing === record.id ? setEditing(null) : startEdit(record))}
                          className="rounded-lg border border-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary/70 hover:bg-primary/5"
                        >
                          {editing === record.id ? 'Cancel' : 'Correct'}
                        </button>
                      </div>

                      {editing === record.id && (
                        <div className="mt-3 grid gap-3 rounded-xl bg-primary/[0.03] p-3 sm:grid-cols-4">
                          <div>
                            <Label className="text-[11px]">Status</Label>
                            <select
                              value={correction.status}
                              onChange={(e) => setCorrection({ ...correction, status: e.target.value })}
                              className="mt-1 h-9 w-full rounded-lg border border-primary/15 bg-white px-2 text-xs"
                            >
                              {['present', 'late', 'half_day', 'absent', 'on_leave', 'holiday'].map((s) => (
                                <option key={s} value={s}>{attendanceStatusStyle(s).label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <Label className="text-[11px]">Check in</Label>
                            <Input
                              type="datetime-local" value={correction.check_in_at}
                              onChange={(e) => setCorrection({ ...correction, check_in_at: e.target.value })}
                              className="mt-1 h-9 rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <Label className="text-[11px]">Check out</Label>
                            <Input
                              type="datetime-local" value={correction.check_out_at}
                              onChange={(e) => setCorrection({ ...correction, check_out_at: e.target.value })}
                              className="mt-1 h-9 rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <Label className="text-[11px]">Reason (required)</Label>
                            <div className="mt-1 flex gap-2">
                              <Input
                                value={correction.reason}
                                onChange={(e) => setCorrection({ ...correction, reason: e.target.value })}
                                placeholder="e.g. forgot to check out"
                                className="h-9 rounded-lg text-xs"
                              />
                              <Button
                                size="sm" className="h-9 rounded-lg px-3"
                                disabled={busy || !correction.reason.trim()}
                                onClick={() => submitCorrection(record)}
                              >
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <TablePagination
            page={recordsViewPage}
            totalPages={recordsTotalPages}
            totalCount={records.length}
            rangeStart={recordsRangeStart}
            rangeEnd={recordsRangeEnd}
            onPage={setRecordsPage}
          />
        </section>
      )}

      {/* ── Faces ───────────────────────────────────────────────── */}
      {tab === 'faces' && (
        <section className="space-y-3">
          {!facesAvailable && (
            <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Face verification is not running on this server
                {facesUnavailableReason ? ` (${facesUnavailableReason})` : ''}. Check-ins still work and are
                marked <strong>Unverified</strong>, so nothing blocks your team — but the anti-fraud
                checks are inactive until the models are installed.
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-primary/10 bg-white">
            <div className="flex items-center justify-between border-b border-primary/10 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-primary">Face enrolments</h2>
                <p className="text-[11px] text-primary/50">
                  Enrolment photos are shown for review; the face templates themselves never leave the server.
                </p>
              </div>
              <Button variant="outline" size="sm" className="rounded-lg text-xs" onClick={loadFaces}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
              </Button>
            </div>

            {faces.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-primary/50">No face enrolments yet.</p>
            ) : (
              <ul className="divide-y divide-primary/5">
                {faces.map((profile) => (
                  <li key={profile.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex gap-1.5">
                        {profile.templates.length === 0 ? (
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-primary/20 text-primary/30">
                            <ScanFace className="h-4 w-4" />
                          </div>
                        ) : (
                          profile.templates.map((template) => (
                            template.frame_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={template.id}
                                src={template.frame_url}
                                alt={`Enrolment angle ${template.angle || 'unknown'}`}
                                className="h-10 w-10 rounded-lg border border-primary/10 object-cover"
                              />
                            ) : null
                          ))
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-primary">{profile.user_name}</p>
                        <p className="truncate text-[11px] text-primary/50">
                          {profile.templates.length} angle{profile.templates.length === 1 ? '' : 's'}
                          {profile.enrolled_at ? ` · enrolled ${formatClock(profile.enrolled_at)}` : ' · not enrolled'}
                          {profile.last_verified_at ? ` · last verified ${formatClock(profile.last_verified_at)}` : ''}
                        </p>
                      </div>

                      {profile.is_locked && (
                        <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          Locked
                        </span>
                      )}
                      {profile.is_exempt_now && (
                        <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                          Exempt
                        </span>
                      )}
                      {!profile.is_active && (
                        <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                          Needs re-enrolment
                        </span>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {profile.is_locked && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => unlockFace(profile)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Unlock className="h-3 w-3" /> Unlock
                          </button>
                        )}
                        {profile.templates.length > 0 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => resetFace(profile)}
                            className="inline-flex items-center gap-1 rounded-lg border border-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary/70 hover:bg-primary/5 disabled:opacity-50"
                          >
                            <Lock className="h-3 w-3" /> Reset
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => toggleExempt(profile)}
                          className="rounded-lg border border-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary/70 hover:bg-primary/5 disabled:opacity-50"
                        >
                          {profile.is_exempt ? 'Remove exemption' : 'Exempt'}
                        </button>
                        <button
                          type="button"
                          onClick={() => showAttempts(profile.id)}
                          className="rounded-lg border border-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary/70 hover:bg-primary/5"
                        >
                          {openAttempts === profile.id ? 'Hide history' : 'History'}
                        </button>
                      </div>
                    </div>

                    {openAttempts === profile.id && (
                      <ul className="mt-2 space-y-1 rounded-xl bg-primary/[0.03] p-2">
                        {attempts.length === 0 ? (
                          <li className="px-1 py-1 text-[11px] text-primary/50">No attempts recorded.</li>
                        ) : (
                          attempts.map((attempt) => (
                            <li key={attempt.id} className="flex items-center justify-between gap-2 px-1 text-[11px] text-primary/70">
                              <span className="truncate">
                                {formatClock(attempt.created_on)} · {attempt.kind} · {attempt.outcome}
                                {attempt.detail ? ` · ${attempt.detail}` : ''}
                              </span>
                              <span className="shrink-0 tabular-nums text-primary/50">
                                {typeof attempt.score === 'number' ? attempt.score.toFixed(2) : ''}
                              </span>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* ── Devices ─────────────────────────────────────────────── */}
      {tab === 'devices' && (
        <section className="overflow-hidden rounded-2xl border border-primary/10 bg-white">
          <div className="flex items-center justify-between border-b border-primary/10 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-primary">Registered devices</h2>
              <p className="text-[11px] text-primary/50">
                A new phone cannot clock anyone in until it is approved here.
              </p>
            </div>
            <Button variant="outline" size="sm" className="rounded-lg text-xs" onClick={loadDevices}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
          {devices.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-primary/50">No devices registered yet.</p>
          ) : (
            <ul className="divide-y divide-primary/5">
              {devices.map((device) => (
                <li key={device.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Smartphone className={`h-4 w-4 shrink-0 ${device.is_trusted ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-primary">{device.user_name}</p>
                    <p className="truncate text-[11px] text-primary/50">
                      {device.label || 'Unknown device'} · {device.fingerprint.slice(0, 14)}…
                      {device.last_seen_at ? ` · last used ${formatClock(device.last_seen_at)}` : ''}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    device.is_trusted
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}>
                    {device.is_trusted ? 'Trusted' : 'Pending approval'}
                  </span>
                  {device.is_trusted ? (
                    <button
                      type="button" onClick={() => revoke(device.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" /> Revoke
                    </button>
                  ) : (
                    <button
                      type="button" onClick={() => approve(device.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      <Plus className="h-3 w-3" /> Approve
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── Policy ──────────────────────────────────────────────── */}
      {tab === 'policy' && settingsDraft && (
        <section className="space-y-4 rounded-2xl border border-primary/10 bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-primary">Check-in policy</h2>
            <p className="text-[11px] text-primary/50">
              These controls apply to every staff member of this restaurant.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label className="text-xs">Shift start</Label>
              <Input
                type="time" value={settingsDraft.shift_start ?? ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, shift_start: e.target.value || null })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Shift end</Label>
              <Input
                type="time" value={settingsDraft.shift_end ?? ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, shift_end: e.target.value || null })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Grace period (minutes)</Label>
              <Input
                type="number" min={0} value={settingsDraft.grace_minutes}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, grace_minutes: Number(e.target.value) })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Check-in radius (metres)</Label>
              <Input
                type="number" min={20} value={settingsDraft.geo_radius_m}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, geo_radius_m: Number(e.target.value) })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Minimum shift (minutes)</Label>
              <Input
                type="number" min={0} value={settingsDraft.min_shift_minutes}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, min_shift_minutes: Number(e.target.value) })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
            </div>
            <div>
              {/* The guard against a forgotten check-out: without it a shift
                  opened at 22:00 counted as "on shift" for the rest of that day
                  and all of the next, until the nightly job ran. */}
              <Label className="text-xs">Close a shift left open after (hours)</Label>
              <Input
                type="number" min={0}
                value={settingsDraft.max_shift_hours ?? 12}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, max_shift_hours: Number(e.target.value) })}
                className="mt-1 h-9 rounded-lg text-xs"
              />
              <p className="mt-1 text-[10px] text-primary/40">
                Nobody checked out by then, so the shift is closed and flagged for review. The same window
                decides who counts as on shift now. 0 turns the auto-close off.
              </p>
            </div>
          </div>

          {/* The radius above is measured from the *branch* coordinates, and the
              server skips the geo-fence entirely when they are missing — staff
              see "Branch location not set" while the manager sees nothing. The
              API already reports this as `geofence_configured`; render it here,
              next to the radius it governs. Coordinates live on the restaurant
              row (Settings → Location), which is the same row this policy reads. */}
          {typeof settingsDraft.geofence_configured === 'boolean' && (
            <div className={`flex flex-wrap items-start gap-3 rounded-xl border p-3 ${
              settingsDraft.geofence_configured
                ? 'border-emerald-200 bg-emerald-50'
                : settingsDraft.require_geo_fence
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-primary/10 bg-primary/[0.02]'
            }`}>
              {settingsDraft.geofence_configured
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold ${
                  settingsDraft.geofence_configured ? 'text-emerald-800' : 'text-amber-900'
                }`}>
                  {settingsDraft.geofence_configured ? 'Branch location saved' : 'Branch location not set'}
                </p>
                <p className={`text-[11px] leading-relaxed ${
                  settingsDraft.geofence_configured ? 'text-emerald-700' : 'text-amber-800'
                }`}>
                  {settingsDraft.geofence_configured
                    ? 'Check-ins are measured against the distance from these coordinates.'
                    : settingsDraft.require_geo_fence
                      ? 'The radius above is not being applied — a check-in is accepted however far away it is. Save the branch location to switch the check on.'
                      : 'Save the branch location before switching the radius check on above.'}
                </p>
              </div>
            </div>
          )}

          {/* Every row the geo-fence can be measured from. A row with no
              coordinates is skipped by the server — which is exactly what staff
              see as "Branch location not set" under Clock in — so give the
              manager one picker per row here instead of a link to another page. */}
          {branches.length > 0 && (
            <div className="space-y-2 rounded-xl border border-primary/10 p-3 sm:p-4">
              <div>
                <h3 className="text-xs font-bold text-primary">Branch locations</h3>
                <p className="text-[11px] text-primary/50">
                  The radius is measured from the location each staff member is assigned to.
                  A row with no coordinates is not checked. Deactivated branches are greyed out.
                </p>
              </div>

              <ul className="space-y-2">
                {branches.map((row) => {
                  const saved = row.latitude != null && row.longitude != null;
                  const inactive = row.status === false;
                  const open = openLocationId === row.id;
                  return (
                    <li
                      key={row.id}
                      className={`overflow-hidden rounded-xl border ${
                        inactive ? 'border-dashed border-primary/10 bg-primary/[0.02]' : 'border-primary/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-xs font-semibold ${
                            inactive ? 'text-primary/45' : 'text-primary'
                          }`}>
                            {row.name}
                            {row.is_root && (
                              <span className="ml-1 font-normal text-primary/40">· main location</span>
                            )}
                          </p>
                          <p className={`truncate text-[11px] ${
                            inactive ? 'text-primary/35' : 'text-primary/50'
                          }`}>
                            {saved ? `${row.latitude}, ${row.longitude}` : 'No coordinates saved'}
                          </p>
                        </div>
                        {inactive ? (
                          // A deactivated branch cannot clock anyone in, so a missing
                          // coordinate here is not an active problem — stay visible
                          // (it may be about to be re-enabled) but stop shouting.
                          <span className="shrink-0 rounded-full border border-primary/10 bg-white px-2 py-0.5 text-[10px] font-bold text-primary/40">
                            Inactive
                          </span>
                        ) : (
                          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            saved
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-amber-200 bg-amber-50 text-amber-700'
                          }`}>
                            {saved ? 'Saved' : 'Not set'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenLocationId(open ? null : row.id)}
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            inactive
                              ? 'border-primary/10 text-primary/40 hover:bg-primary/5'
                              : 'border-primary/15 text-primary/70 hover:bg-primary/5'
                          }`}
                        >
                          {open ? 'Close' : saved ? 'Change' : 'Set location'}
                        </button>
                      </div>

                      {open && (
                        <div className="border-t border-primary/10 bg-primary/[0.02] p-3">
                          <LocationSettings
                            restaurantId={row.id}
                            initialLatitude={row.latitude != null ? String(row.latitude) : null}
                            initialLongitude={row.longitude != null ? String(row.longitude) : null}
                            initialAddress={row.address}
                            restaurantName={row.name}
                            title={`Location — ${row.name}`}
                            intro={
                              <p className="mt-1 text-xs text-gray-500">
                                Drag the pin to where staff stand when they clock in, then save.
                              </p>
                            }
                            // A branch row is written through the branch endpoint: the
                            // main restaurant endpoint exposes brand rows only.
                            onSave={
                              row.is_root
                                ? undefined
                                : async (coords) => { await updateBranch(row.id, coords); }
                            }
                            onUpdate={() => {
                              loadBranchLocations();
                              loadSettings();
                            }}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {POLICY_TOGGLES.map(({ key, title, hint, disabled }) => (
              <label
                key={key}
                aria-disabled={disabled || undefined}
                className={`flex items-start gap-3 rounded-xl border p-3 ${
                  disabled
                    ? 'cursor-not-allowed border-dashed border-primary/10 bg-primary/[0.02]'
                    : 'cursor-pointer border-primary/10 hover:bg-primary/[0.03]'
                }`}
              >
                <input
                  type="checkbox"
                  // A reserved control is always shown off and cannot be changed.
                  checked={disabled ? false : Boolean(settingsDraft[key])}
                  disabled={disabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.checked } as AttendanceSettings)}
                  className={`mt-0.5 h-4 w-4 accent-[#7a1f1f] ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                />
                <span className="min-w-0">
                  <span className={`block text-xs font-semibold ${disabled ? 'text-primary/45' : 'text-primary'}`}>
                    {title}
                  </span>
                  <span className="block text-[11px] text-primary/50">{hint}</span>
                </span>
              </label>
            ))}
          </div>

          {/* ── Face lock ─────────────────────────────────────────── */}
          <div className="space-y-4 rounded-xl border border-primary/10 bg-primary/[0.02] p-3 sm:p-4">
            <div className="flex items-start gap-2">
              <ScanFace className="mt-0.5 h-4 w-4 shrink-0 text-primary/60" />
              <div>
                <h3 className="text-xs font-bold text-primary">Face lock</h3>
                <p className="text-[11px] text-primary/50">
                  The server extracts the face template and decides the match — the browser never
                  holds biometric data. This is a deterrent against a colleague clocking in for
                  someone else, not a certified identity check.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Enforcement</Label>
                <select
                  value={settingsDraft.face_lock_mode ?? 'required'}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, face_lock_mode: e.target.value as AttendanceSettings['face_lock_mode'] })}
                  className="mt-1 h-9 w-full rounded-lg border border-primary/15 bg-white px-2 text-xs text-primary"
                >
                  <option value="off">Off — ignore faces</option>
                  <option value="enroll">Enrol only — prompt, never block</option>
                  <option value="required">Required — block on mismatch</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">Enforcement starts</Label>
                <Input
                  type="datetime-local"
                  value={toLocalInput(settingsDraft.enforcement_starts_at ?? null)}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, enforcement_starts_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  className="mt-1 h-9 rounded-lg text-xs"
                />
                <p className="mt-1 text-[10px] text-primary/40">
                  Staff without an enrolment are flagged, not blocked, before this moment.
                </p>
              </div>
              <div>
                <Label className="text-xs">Match threshold</Label>
                <Input
                  type="number" step="0.01" min={0.1} max={0.9}
                  value={settingsDraft.face_match_threshold ?? 0.363}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, face_match_threshold: Number(e.target.value) })}
                  className="mt-1 h-9 rounded-lg text-xs"
                />
                <p className="mt-1 text-[10px] text-primary/40">
                  SFace cosine similarity. Higher is stricter; 0.363 is the documented default.
                </p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ['liveness_required', 'Require a liveness challenge', 'Blink / turn-head frames are checked server-side before the match counts.'],
                ['allow_self_reset', 'Let staff re-enrol themselves', 'Otherwise only a manager can clear an enrolment.'],
                ['allow_upload_fallback', 'Allow a saved photo fallback', 'Off is safer. Turn this on only for devices without a camera.'],
              ] as const).map(([key, title, hint]) => (
                <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-primary/10 bg-white p-3 hover:bg-primary/[0.03]">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsDraft[key])}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.checked } as AttendanceSettings)}
                    className="mt-0.5 h-4 w-4 accent-[#7a1f1f]"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-primary">{title}</span>
                    <span className="block text-[11px] text-primary/50">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={saveSettings} disabled={busy} className="rounded-lg">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save policy
            </Button>
          </div>
          {settings && (
            <p className="text-right text-[11px] text-primary/40">
              Location, selfie and device checks are on by default — turn any of them off above.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
