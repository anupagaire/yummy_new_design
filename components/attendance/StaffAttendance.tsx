'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, CalendarDays, Camera, CheckCircle2, ChevronLeft, ChevronRight, Clock3,
  KeyRound, Loader2, LogIn, LogOut, RefreshCw, ShieldCheck, Smartphone, Timer,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import CalendarModeToggle from '@/components/attendance/CalendarModeToggle';
import CameraCapture, { type CapturedFrame } from '@/components/attendance/CameraCapture';
import FaceEnrollModal from '@/components/attendance/FaceEnrollModal';
import FaceLockRow from '@/components/attendance/FaceLockRow';
import LocationStatus from '@/components/attendance/LocationStatus';
import { useCalendarMode } from '@/hooks/useCalendarMode';
import {
  NEPALI_MONTHS_EN, NEPALI_MONTHS_NE, NEPALI_WEEKDAYS_NE_SHORT,
  bsMonthLength, bsToGregorian, formatBsDate, gregorianToBs, toDevanagari, toIsoDate,
} from '@/lib/nepaliDate';
import {
  AttendancePolicy, AttendanceRecord, AttendanceRequestError, FaceStatus,
  LocationReadiness, MyAttendanceResponse, PositionResult,
  checkInAttendance, checkOutAttendance, compressSelfie, describeLocationReadiness,
  fetchFaceChallenge, fetchFaceStatus, fetchMyAttendance, fetchTodayAttendance,
  formatClock, formatMinutes, getDeviceLabel, getPosition, getPositionBestEffort,
  getDeviceFingerprint,
  attendanceStatusStyle,
} from '@/lib/attendance';

/** How the capture sheet should collect frames for the current action. */
interface CapturePlan {
  title: string;
  hint?: string;
  prompts?: string[];
  burst?: { count: number; intervalMs: number };
  /**
   * Present (possibly empty when liveness is off) for a capture that submits a
   * check-in directly. Absent for the plain "take a photo first" path.
   */
  challengeId?: string;
  /** Liveness challenge kind, used to animate the demonstration in the sheet. */
  motion?: string;
}

/** Client-side location error codes (see `geoError` in lib/attendance). */
const LOCATION_ERROR_CODES = [
  'insecure_context',
  'location_permission_denied',
  'location_unavailable',
  'location_timeout',
  'location_unsupported',
  'location_required',
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** How many history rows "Recent days" lists before offering "Show more". */
const RECENT_PAGE = 8;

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

/**
 * The *fix* for a rejected check-in, keyed by error code.
 *
 * This is appended to the error message, so it must only ever add something the
 * message does not already say: the message states what went wrong, this states
 * what to do about it. One sentence of each, never the same one twice.
 *
 * Two families are deliberately absent:
 *
 *  - **Location** (`location_timeout`, `location_permission_denied`, …) — those
 *    messages are authored in `lib/attendance.ts` and already carry the full
 *    instruction. Appending one made the banner stutter: "Getting your location
 *    took too long. Step near a window or outdoors and try again. Step near a
 *    window or outdoors so the device can get a fix…"
 *  - **Face lock-out and rate limits** (`face_locked`, `face_rate_limited`) —
 *    every server message for these already ends with the action ("Ask your
 *    manager to unlock it", "Wait a few minutes and try again"), so any hint was
 *    a second copy of it.
 */
function rejectionHint(code: string): string | null {
  switch (code) {
    case 'outside_geo_fence':
      return 'Move closer to the restaurant (or ask your manager to widen the check-in radius) and try again.';
    case 'selfie_required':
      // The server sends two variants here; "take a photo" is only in one of
      // them, so the hint names the step that is always the blocker.
      return 'Allow camera access for this site.';
    case 'untrusted_device':
      return 'The approval happens in the attendance board.';
    case 'bad_pin':
      return 'Try again, or ask your manager to reset it.';
    case 'not_a_working_day':
      return 'Ask your manager to add it in attendance settings.';
    // ── Face lock ──────────────────────────────────────────────────────
    case 'face_enrollment_required':
      return 'The setup below takes about a minute.';
    case 'face_mismatch':
      return 'If it keeps failing, ask your manager to reset your face profile.';
    case 'liveness_failed':
      return 'Copy the animation and keep your face inside the oval.';
    case 'frame_quality_rejected':
      return 'Hold the phone steady.';
    case 'challenge_required':
    case 'challenge_expired':
      return 'Tap Clock in to start a fresh one.';
    case 'consent_required':
      return 'Tick the box below to continue.';
    case 'face_unavailable':
      return 'Your manager can switch it on.';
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
  const [selfie, setSelfie] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [selfieSource, setSelfieSource] = useState<'camera' | 'upload' | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capture, setCapture] = useState<CapturePlan | null>(null);
  const [face, setFace] = useState<FaceStatus | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [faceNotice, setFaceNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [readiness, setReadiness] = useState<LocationReadiness | null>(null);
  const [fix, setFix] = useState<PositionResult | null>(null);
  const [policy, setPolicy] = useState<AttendancePolicy | undefined>(undefined);
  const [locationTesting, setLocationTesting] = useState(false);
  const [locationError, setLocationError] = useState<{ code: string; message: string } | null>(null);
  // Personal check-in PIN, only shown when the outlet's policy asks for one.
  // Never stored client-side: it is sent with the check-in and discarded.
  const [pin, setPin] = useState('');
  // English (AD) or Nepali (Bikram Sambat) calendar, remembered per device.
  const [calendarMode, setCalendarMode] = useCalendarMode();
  // Which month the calendar and Recent days show. 0 = this month, negative
  // walks back. A BS month does not line up with an AD one, so the step is
  // applied within whichever calendar is on screen.
  const [monthOffset, setMonthOffset] = useState(0);
  // How many history rows are on screen; grown by "Show more".
  const [recentLimit, setRecentLimit] = useState(RECENT_PAGE);

  /** Today's date as `YYYY-MM-DD`, used to ring the current day in the grid. */
  const todayIso = toIsoDate(new Date());

  /**
   * The month the calendar and the history list are showing.
   *
   * AD months run 1st-to-end; a BS month has its own length and start weekday,
   * so the step is applied within the active calendar and mapped back to the AD
   * dates the records are keyed by. `from`/`to` bound the history request, which
   * is why a past month is now reachable at all.
   */
  const view = useMemo(() => {
    const base = new Date();
    if (calendarMode === 'bs') {
      const todayBs = gregorianToBs({
        year: base.getFullYear(),
        month: base.getMonth() + 1,
        day: base.getDate(),
      });
      if (todayBs) {
        let year = todayBs.year;
        let month = todayBs.month + monthOffset;
        while (month < 1) { month += 12; year -= 1; }
        while (month > 12) { month -= 12; year += 1; }
        const daysInMonth = bsMonthLength(year, month);
        const firstAd = bsToGregorian({ year, month, day: 1 });
        const lastAd = bsToGregorian({ year, month, day: daysInMonth });
        if (firstAd && lastAd) {
          return {
            mode: 'bs' as const,
            from: toIsoDate(firstAd),
            to: toIsoDate(lastAd),
            year,
            month,
            daysInMonth,
            leading: new Date(firstAd.year, firstAd.month - 1, firstAd.day).getDay(),
          };
        }
      }
    }
    const first = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
    const last = new Date(base.getFullYear(), base.getMonth() + monthOffset + 1, 0);
    return {
      mode: 'ad' as const,
      from: toIsoDate(first),
      to: toIsoDate(last),
      year: first.getFullYear(),
      month: first.getMonth() + 1,
      daysInMonth: last.getDate(),
      leading: first.getDay(),
    };
  }, [calendarMode, monthOffset]);

  // A different month starts its history list back at the first page.
  useEffect(() => { setRecentLimit(RECENT_PAGE); }, [view.from, view.to]);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const [todayRes, historyRes, faceRes] = await Promise.all([
        fetchTodayAttendance(),
        fetchMyAttendance(view.from, view.to),
        // Face status is informational — a failure here must not blank the page.
        fetchFaceStatus().catch(() => null),
      ]);
      setToday(todayRes.record);
      setHistory(historyRes);
      setPolicy(todayRes.policy);
      setFace(faceRes);
    } catch (err: any) {
      setError({ msg: err?.message || 'Could not load your attendance.', hint: null });
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [view.from, view.to]);

  // The first paint shows the skeleton; walking to another month keeps the page
  // on screen instead of flashing the whole thing away.
  const firstLoad = useRef(true);
  useEffect(() => {
    load(firstLoad.current ? undefined : { silent: true });
    firstLoad.current = false;
  }, [load]);

  // Preflight the browser's location state so the status chip is accurate
  // before the user taps Clock in. `permissions.query` never prompts.
  useEffect(() => {
    let cancelled = false;
    describeLocationReadiness()
      .then((result) => { if (!cancelled) setReadiness(result); })
      .catch(() => { /* chip falls back to its neutral state */ });
    return () => { cancelled = true; };
  }, []);

  const testLocation = async () => {
    setLocationTesting(true);
    setLocationError(null);
    try {
      const result = await getPosition();
      setFix(result);
      setReadiness(await describeLocationReadiness().catch(() => readiness));
    } catch (err: any) {
      const code = err instanceof AttendanceRequestError ? err.code : 'location_unavailable';
      setLocationError({ code, message: err?.message || 'Could not read your location.' });
      setReadiness(await describeLocationReadiness().catch(() => readiness));
    } finally {
      setLocationTesting(false);
    }
  };

  // Live shift timer.
  useEffect(() => {
    if (!today?.check_in_at || today?.check_out_at) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [today?.check_in_at, today?.check_out_at]);

  const clearSelfie = () => {
    setSelfie(null);
    setPreview(null);
    setSelfieSource(null);
  };

  /** Face lock is active for this user, so Clock in drives the camera directly. */
  const faceEnforced = Boolean(face && face.mode !== 'off' && face.enrolled);

  /**
   * Whether the server will actually measure a distance.
   *
   * Mirrors `_check_geo`: the radius only applies when the fence is on *and* the
   * branch has coordinates saved. A branch with none is common while a venue is
   * being set up, and there the fence is inert — so demanding a fix would block
   * a check-in over a location that is never used. Waiting on a fix that cannot
   * arrive is what produced "Getting your location took too long" on devices
   * with no GPS fix available.
   */
  const locationEnforced = Boolean(
    policy?.require_geo_fence && policy?.branch?.configured,
  );

  /**
   * Whether this outlet still asks for a check-in photo.
   *
   * Both the capture strip and the Clock in button key off this, so turning the
   * policy off removes the camera prompt entirely — otherwise staff are told to
   * take a photo the server never even inspects. Defaults to `true` while the
   * policy is loading, matching the server default.
   */
  const selfieRequired = policy?.require_selfie ?? true;

  const submitFaceCheckIn = async (
    frameBlobs: Blob[],
    challengeId: string,
    source: 'camera' | 'upload' = 'camera',
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setFaceNotice(null);
    setLocationError(null);
    try {
      const coords = locationEnforced
        ? await getPosition()
        : await getPositionBestEffort();
      if (coords) setFix(coords);
      const res = await checkInAttendance({
        coords,
        frames: frameBlobs,
        challengeId: challengeId || undefined,
        pin: pin || undefined,
        // The fallback photo is labelled honestly, so the manager can see it in
        // the audit trail rather than it passing as a live capture.
        selfieCapture: source,
      });
      setToday(res.attendance);
      setPin('');
      setNotice(res.created ? `Checked in at ${formatClock(res.attendance.check_in_at)}. Have a good shift!` : res.detail);
      if (res.face?.verified) {
        const score = typeof res.face.score === 'number' ? ` (match ${res.face.score.toFixed(2)})` : '';
        setFaceNotice(`Face verified${score}.`);
      }
      setReadiness(await describeLocationReadiness().catch(() => readiness));
      await load();
    } catch (err: any) {
      const code = err instanceof AttendanceRequestError ? err.code : 'attendance_error';
      setError({ msg: err?.message || 'Check-in failed.', hint: rejectionHint(code) });
      if (LOCATION_ERROR_CODES.includes(code)) {
        setLocationError({ code, message: err?.message || 'Location could not be read.' });
        setReadiness(await describeLocationReadiness().catch(() => readiness));
      }
    } finally {
      setBusy(false);
    }
  };

  /** A freshly captured frame. Uploads are compressed; camera frames are
   *  already downscaled by the capture sheet. */
  const applyCapture = async (frames: CapturedFrame[]) => {
    const first = frames[0];
    if (!first) return;
    setCameraOpen(false);

    // A capture started from Clock in carries a challengeId (empty when
    // liveness is off) and submits immediately.
    if (capture && capture.challengeId !== undefined) {
      const plan = capture;
      setCapture(null);
      setPreview(frames[frames.length - 1]?.preview ?? null);
      await submitFaceCheckIn(
        frames.map((frame) => frame.blob),
        plan.challengeId ?? '',
        frames.some((frame) => frame.source === 'upload') ? 'upload' : 'camera',
      );
      return;
    }

    setCapture(null);
    const blob = first.source === 'upload' ? await compressSelfie(first.blob) : first.blob;
    setSelfie(blob);
    setPreview(first.preview);
    setSelfieSource(first.source);
  };

  /**
   * Clock in. With face lock on, the camera becomes the entry point: the
   * liveness challenge is requested here because the token is single-use and
   * expires in about a minute.
   */
  const handleClockInClick = async () => {
    if (!faceEnforced) {
      await handleCheckIn();
      return;
    }
    setError(null);
    setNotice(null);
    setFaceNotice(null);

    if (face?.liveness_required) {
      setBusy(true);
      try {
        const challenge = await fetchFaceChallenge();
        setCapture({
          title: 'Liveness check',
          hint: challenge.label,
          burst: { count: challenge.frames, intervalMs: challenge.interval_ms },
          challengeId: challenge.challenge_id,
          motion: challenge.challenge,
        });
        setCameraOpen(true);
      } catch (err: any) {
        const code = err instanceof AttendanceRequestError ? err.code : 'attendance_error';
        setError({ msg: err?.message || 'Could not start the liveness check.', hint: rejectionHint(code) });
      } finally {
        setBusy(false);
      }
      return;
    }

    setCapture({
      title: 'Check-in photo',
      hint: 'Look straight at the camera',
      prompts: ['Look at the camera'],
      challengeId: '',
    });
    setCameraOpen(true);
  };

  const handleCheckIn = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setLocationError(null);
    try {
      const coords = locationEnforced
        ? await getPosition()
        : await getPositionBestEffort();
      if (coords) setFix(coords);
      const res = await checkInAttendance({
        coords,
        selfie,
        pin: pin || undefined,
        selfieCapture: selfieSource ?? undefined,
      });
      setToday(res.attendance);
      setPin('');
      clearSelfie();
      setNotice(res.created ? `Checked in at ${formatClock(res.attendance.check_in_at)}. Have a good shift!` : res.detail);
      setReadiness(await describeLocationReadiness().catch(() => readiness));
      await load();
    } catch (err: any) {
      const code = err instanceof AttendanceRequestError ? err.code : 'attendance_error';
      setError({ msg: err?.message || 'Check-in failed.', hint: rejectionHint(code) });
      // Surface location failures on the status chip too, so the diagnostics
      // sheet explains them without the user re-reading the banner.
      if (LOCATION_ERROR_CODES.includes(code)) {
        setLocationError({ code, message: err?.message || 'Location could not be read.' });
        setReadiness(await describeLocationReadiness().catch(() => readiness));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // Check-out never enforces the radius, so a device that cannot produce a
      // fix must not sit through the full ~29s of retry tiers before closing
      // the shift.
      const coords = locationEnforced
        ? await getPosition().catch(() => null)
        : await getPositionBestEffort();
      const res = await checkOutAttendance({ coords, pin: pin || undefined });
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
  // Memoised so the month-calendar `useMemo` below does not re-run on every
  // render just because `?? []` produced a fresh array each time.
  const records = useMemo(() => history?.results ?? [], [history]);

  // ── Month calendar ──────────────────────────────────────────────────
  // The same attendance records are shown in either the English (AD) or the
  // Nepali (Bikram Sambat) calendar. A BS month has its own length (29–32 days)
  // and start weekday, so each cell carries the AD ISO date it maps to — that is
  // what the records are keyed by.
  const calendar = useMemo(() => {
    const byAdDate = new Map(records.map((r) => [r.date, r]));
    const cells: { day: number | null; record?: AttendanceRecord; adIso?: string }[] = [];

    for (let i = 0; i < view.leading; i += 1) cells.push({ day: null });
    for (let day = 1; day <= view.daysInMonth; day += 1) {
      let adIso = '';
      if (view.mode === 'bs') {
        const ad = bsToGregorian({ year: view.year, month: view.month, day });
        adIso = ad ? toIsoDate(ad) : '';
      } else {
        adIso = `${view.year}-${String(view.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
      cells.push({ day, adIso, record: byAdDate.get(adIso) });
    }

    if (view.mode === 'bs') {
      return {
        mode: 'bs' as const,
        label: `${NEPALI_MONTHS_NE[view.month - 1]} ${toDevanagari(view.year)}`,
        sublabel: `${NEPALI_MONTHS_EN[view.month - 1]} ${view.year}`,
        weekdayLabels: NEPALI_WEEKDAYS_NE_SHORT,
        cells,
      };
    }
    return {
      mode: 'ad' as const,
      label: `${MONTH_NAMES[view.month - 1]} ${view.year}`,
      sublabel: '',
      weekdayLabels: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
      cells,
    };
  }, [records, view]);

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
      <CameraCapture
        open={cameraOpen}
        onClose={() => { setCameraOpen(false); setCapture(null); }}
        onCapture={applyCapture}
        title={capture?.title ?? 'Check-in photo'}
        hint={capture?.hint ?? 'Hold still and look at the camera'}
        prompts={capture?.prompts}
        burst={capture?.burst}
        motion={capture?.motion ?? null}
        // Every check-in capture happens right after the staff member tapped
        // Clock in (liveness) or Take photo, so the intent is already stated:
        // start the countdown and shoot rather than asking for a second tap.
        autoCapture
        // Only offer the saved-photo fallback when the restaurant allows it —
        // otherwise it is a way around the live-capture requirement.
        allowUploadFallback={face?.allow_upload_fallback ?? false}
      />

      <FaceEnrollModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onEnrolled={async () => {
          setEnrollOpen(false);
          setFaceNotice('Face lock is set up. You are all set for future check-ins.');
          await load();
        }}
      />

      {error && <Alert type="error" msg={error.hint ? `${error.msg} ${error.hint}` : error.msg} />}
      {notice && <Alert type="success" msg={notice} />}
      {faceNotice && <Alert type="info" msg={faceNotice} />}

      {/* ── Clock card ─────────────────────────────────────────────── */}
      <section
        className={`overflow-hidden rounded-2xl border shadow-sm ${
          onShift ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-card' : 'border-primary/10 bg-white'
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
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary/55">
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
                onClick={handleClockInClick}
                disabled={busy || (selfieRequired && !selfie && !faceEnforced)}
                size="lg"
                className="h-12 w-full rounded-xl bg-emerald-600 text-sm font-bold hover:bg-emerald-700 sm:w-44"
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
                Clock in
              </Button>
            )}
            <LocationStatus
              readiness={readiness}
              policy={policy}
              fix={fix}
              errorCode={locationError?.code ?? null}
              errorMessage={locationError?.message ?? null}
              testing={locationTesting}
              onTest={testLocation}
            />
            <span className="flex items-center gap-1.5 text-[11px] text-primary/45">
              <Smartphone className="h-3.5 w-3.5" /> {getDeviceLabel()}
            </span>
          </div>
        </div>

        {/* Photo capture. With face lock on, Clock in opens the camera itself,
            so this strip would only be a confusing second entry point. Hidden
            entirely when the policy no longer asks for a selfie. */}
        {!onShift && !faceEnforced && selfieRequired && (
          <div className="flex items-center gap-3 border-t border-primary/10 bg-white/70 px-4 py-3 dark:bg-card/70 sm:px-6">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Check-in photo preview" className="h-14 w-14 rounded-xl object-cover ring-2 ring-emerald-300" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-dashed border-primary/20 text-primary/40">
                <Camera className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-primary">
                {!selfie
                  ? 'Take a live photo to check in'
                  : selfieSource === 'upload'
                    ? 'Saved photo attached'
                    : 'Photo ready'}
              </p>
              <p className="text-[11px] text-primary/50">
                {!selfie
                  ? 'Opens the camera · used only to verify attendance.'
                  : selfieSource === 'upload'
                    ? 'Uploaded photos are marked unverified for your manager.'
                    : 'Tap Clock in — your location is captured automatically.'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCapture({ title: 'Check-in photo', hint: 'Hold still and look at the camera', prompts: ['Look at the camera'] });
                setCameraOpen(true);
              }}
              className="shrink-0 rounded-lg text-xs"
            >
              {selfie ? 'Retake' : 'Take photo'}
            </Button>
          </div>
        )}

        {/* PIN — the extra factor a shared counter tablet asks for. The server
            hashes it; an account with no PIN on file is flagged, not blocked, so
            leaving this blank never costs someone their shift. */}
        {policy?.require_pin && (
          <div className="flex flex-wrap items-center gap-3 border-t border-primary/10 bg-white/70 px-4 py-3 dark:bg-card/70 sm:px-6">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <KeyRound className="h-4 w-4 text-primary/50" /> Check-in PIN
            </span>
            <input
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 8))}
              inputMode="numeric"
              autoComplete="off"
              aria-label="Check-in PIN"
              placeholder="••••"
              className="h-9 w-24 rounded-lg border border-primary/15 bg-white px-2.5 text-sm tracking-[0.3em] text-primary outline-none focus:border-primary/40"
            />
            <p className="min-w-0 flex-1 text-[11px] text-primary/50">
              Set by your manager in Staff Management. If you have not been given one,
              leave it blank — the check-in is recorded but flagged.
            </p>
          </div>
        )}

        {/* Face lock status / setup */}
        {!onShift && <FaceLockRow face={face} onSetup={() => setEnrollOpen(true)} />}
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
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary/55">{tile.label}</p>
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

      {/* ── Month calendar + Recent days, side by side on desktop ─── */}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <section className="rounded-2xl border border-primary/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-primary">{calendar.label}</h2>
            {calendar.sublabel && (
              <p className="text-[11px] text-primary/50">{calendar.sublabel}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-primary/10">
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o - 1)}
                aria-label="Previous month"
                className="rounded-l-full px-2 py-1.5 text-primary/60 transition hover:bg-primary/5"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => Math.min(o + 1, 0))}
                disabled={monthOffset >= 0}
                aria-label="Next month"
                className="rounded-r-full px-2 py-1.5 text-primary/60 transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {monthOffset !== 0 && (
              <button
                type="button"
                onClick={() => setMonthOffset(0)}
                className="rounded-full border border-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary/60 hover:bg-primary/5"
              >
                This month
              </button>
            )}
            <CalendarModeToggle mode={calendarMode} onChange={setCalendarMode} />
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary/60 hover:bg-primary/5"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>
        </div>
        {/* Constrained so a 7-column month does not stretch into giant squares on
            a wide desktop layout. */}
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendar.weekdayLabels.map((d, i) => (
              <span key={`${d}-${i}`} className="text-[10px] font-bold uppercase text-primary/45">{d}</span>
            ))}
            {calendar.cells.map((cell, index) => {
              if (cell.day === null) return <span key={`pad-${index}`} />;
              const style = cell.record ? attendanceStatusStyle(cell.record.status) : null;
              const isToday = cell.adIso === todayIso;
              const bs = calendarMode === 'bs' && cell.adIso ? formatBsDate(cell.adIso) : null;
              const title = cell.adIso
                ? `${cell.adIso}${bs ? ` · ${bs.en}` : ''}${cell.record ? ` · ${style!.label}` : ''}`
                : undefined;
              return (
                <div
                  key={cell.day}
                  title={title}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
                    cell.record ? style!.className : 'bg-primary/[0.04] text-primary/50'
                  } ${isToday ? 'ring-2 ring-primary/40' : ''}`}
                >
                  <span>{calendarMode === 'bs' ? toDevanagari(cell.day) : cell.day}</span>
                  {cell.record && <span className={`h-1.5 w-1.5 rounded-full ${style!.dot}`} />}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Recent records ─────────────────────────────────────────── */}
      <section className="rounded-2xl border border-primary/10 bg-white shadow-sm">
        <h2 className="border-b border-primary/10 px-4 py-3 text-sm font-bold text-primary sm:px-5">Recent days</h2>
        {records.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-primary/60 sm:px-5">
            No attendance recorded in this month.
          </p>
        ) : (
          <ul className="divide-y divide-primary/5">
            {records.slice(0, recentLimit).map((record) => {
              const style = attendanceStatusStyle(record.status);
              const bs = formatBsDate(record.date);
              const adLabel = new Date(`${record.date}T00:00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
              const showBs = calendarMode === 'bs' && Boolean(bs);
              return (
                <li key={record.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-primary">
                      {showBs && bs ? bs.neWithWeekday : adLabel}
                    </p>
                    {showBs && <p className="text-[10px] text-primary/50">{adLabel}</p>}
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
        {records.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-primary/10 px-4 py-2.5 sm:px-5">
            <p className="text-[11px] text-primary/50">
              Showing {Math.min(recentLimit, records.length)} of {records.length} day
              {records.length === 1 ? '' : 's'}
            </p>
            {records.length > recentLimit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRecentLimit((limit) => limit + RECENT_PAGE)}
                className="rounded-lg text-xs"
              >
                Show more
              </Button>
            )}
          </div>
        )}
      </section>
      </div>

      <p className="px-1 text-[11px] leading-relaxed text-primary/45">
        Check-in is verified with your location
        {selfieRequired ? ', a selfie' : ''}
        {policy?.require_pin ? ', your personal PIN' : ''} and this device
        (<span className="font-semibold">{getDeviceFingerprint().slice(0, 12)}…</span>).
        Signing in alone never counts as attendance.
      </p>
    </div>
  );
}
