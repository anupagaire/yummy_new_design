'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, CalendarDays, Camera, CheckCircle2, Clock3, KeyRound, Loader2,
  LogIn, LogOut, RefreshCw, ShieldCheck, Smartphone, Timer,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import CameraCapture, { type CapturedFrame } from '@/components/attendance/CameraCapture';
import FaceEnrollModal from '@/components/attendance/FaceEnrollModal';
import FaceLockRow from '@/components/attendance/FaceLockRow';
import LocationStatus from '@/components/attendance/LocationStatus';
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
      return 'The setup below takes three quick photos.';
    case 'face_mismatch':
      return 'If it keeps failing, ask your manager to reset your face profile.';
    case 'liveness_failed':
      return 'Follow the on-screen instruction (for example, nod or lean in) and keep your face in the oval.';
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

  const monthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [todayRes, historyRes, faceRes] = await Promise.all([
        fetchTodayAttendance(),
        fetchMyAttendance(),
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
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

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
      <CameraCapture
        open={cameraOpen}
        onClose={() => { setCameraOpen(false); setCapture(null); }}
        onCapture={applyCapture}
        title={capture?.title ?? 'Check-in photo'}
        hint={capture?.hint ?? 'Hold still and look at the camera'}
        prompts={capture?.prompts}
        burst={capture?.burst}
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
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-dashed border-primary/20 text-primary/30">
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
        Check-in is verified with your location
        {selfieRequired ? ', a selfie' : ''}
        {policy?.require_pin ? ', your personal PIN' : ''} and this device
        (<span className="font-semibold">{getDeviceFingerprint().slice(0, 12)}…</span>).
        Signing in alone never counts as attendance.
      </p>
    </div>
  );
}
