'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, CalendarDays, CheckCircle2, Clock3, Download, Loader2,
  Plus, RefreshCw, Save, ShieldCheck, Smartphone, Trash2, Users,
} from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AttendanceRecord, AttendanceSettings, StaffDeviceRecord,
  approveStaffDevice, attendanceExportUrl, attendanceStatusStyle,
  correctAttendance, fetchAttendanceList, fetchAttendanceSettings,
  fetchLiveAttendance, fetchStaffDevices, formatClock, formatMinutes,
  revokeStaffDevice, updateAttendanceSettings,
} from '@/lib/attendance';

type Tab = 'live' | 'records' | 'devices' | 'policy';
type Scope = 'today' | 'week' | 'month';

const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: 'live', label: 'Live now', icon: Users },
  { key: 'records', label: 'Records', icon: CalendarDays },
  { key: 'devices', label: 'Devices', icon: Smartphone },
  { key: 'policy', label: 'Policy', icon: ShieldCheck },
];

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
  const [live, setLive] = useState<AttendanceRecord[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [devices, setDevices] = useState<StaffDeviceRecord[]>([]);
  const [settings, setSettings] = useState<AttendanceSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<AttendanceSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [correction, setCorrection] = useState({ status: 'present', check_in_at: '', check_out_at: '', reason: '' });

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

  // Live updates: a check-in/out on any device refreshes the board.
  useEffect(() => {
    if (!realtime) return;
    const refresh = () => load();
    const unsub = realtime.subscribe('attendance_changed', refresh);
    const interval = window.setInterval(refresh, 60000);
    return () => { unsub(); window.clearInterval(interval); };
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

  useEffect(() => {
    if (tab === 'devices') loadDevices();
    if (tab === 'policy') loadSettings();
  }, [tab, loadDevices, loadSettings]);

  const saveSettings = async () => {
    if (!settingsDraft) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const updated = await updateAttendanceSettings(settingsDraft);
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
            onClick={() => window.open(attendanceExportUrl(), '_blank')}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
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
                <div key={record.id} className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4">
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
                onClick={() => setScope(key)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  scope === key ? 'border-primary bg-primary text-white' : 'border-primary/15 text-primary/60 hover:bg-primary/5'
                }`}
              >
                {key === 'today' ? 'Today' : key === 'week' ? 'This week' : 'This month'}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-primary/45">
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
                {records.map((record) => {
                  const style = attendanceStatusStyle(record.status);
                  return (
                    <li key={record.id} className="px-3 py-3 sm:px-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-primary">{record.user_name}</p>
                          <p className="text-[11px] text-primary/50">
                            {new Date(`${record.date}T00:00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
                            {' · '}{record.check_in_at ? formatClock(record.check_in_at) : '—'}
                            {' → '}{record.check_out_at ? formatClock(record.check_out_at) : record.is_open ? 'on shift' : '—'}
                          </p>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-primary/70">{formatMinutes(record.worked_minutes)}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.className}`}>{style.label}</span>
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
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ['require_geo_fence', 'Require location inside the radius', 'A check-in from outside the branch is rejected.'],
              ['require_selfie', 'Require a check-in selfie', 'Stops a colleague clocking in for someone else.'],
              ['bind_device', 'Bind each staff member to one device', 'A second phone needs manager approval.'],
              ['require_pin', 'Require a personal PIN', 'Extra factor for shared tablets.'],
              ['auto_mark_absent', 'Mark absentees automatically', 'Staff with no check-in are marked absent at the end of the day.'],
              ['kiosk_qr_enabled', 'Kiosk mode (coming soon)', 'A rotating QR on a branch tablet.'],
            ] as const).map(([key, title, hint]) => (
              <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-primary/10 p-3 hover:bg-primary/[0.03]">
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
