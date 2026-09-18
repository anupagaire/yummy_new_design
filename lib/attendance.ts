'use client';

/**
 * Client helpers for staff attendance.
 *
 * Attendance is an explicit check-in/out event — logging in does nothing.
 * A check-in carries three proofs, matching the server policy:
 *
 *   1. **Location** — GPS coordinates, verified against the branch radius.
 *   2. **Device** — a stable browser fingerprint, so a second phone needs
 *      manager approval before it can clock someone in.
 *   3. **Selfie** — captured from the front camera.
 *
 * The server is always the enforcement point; this module only collects and
 * submits the evidence.
 */

import { apiFetch } from './api';
import { downloadFile } from './download';

// ── Types ────────────────────────────────────────────────────────────────

export interface AttendanceRecord {
  id: number;
  user: number;
  user_name?: string;
  restaurant: number;
  date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  worked_minutes: number;
  status: string;
  status_display?: string;
  is_open: boolean;
  source: string;
  flagged: boolean;
  is_corrected: boolean;
  correction_reason?: string;
  notes?: string;
  check_in_lat?: string | null;
  check_in_lng?: string | null;
  check_in_selfie?: string | null;
  /** `upload` marks a saved photo — only reachable when the camera is unusable. */
  selfie_capture?: 'camera' | 'upload';
  device?: number | null;
  face_verified?: boolean;
  liveness_passed?: boolean;
  face_match_score?: number | null;
  verification_state?: FaceVerificationState;
}

export type FaceLockMode = 'off' | 'enroll' | 'required';

export type FaceVerificationState =
  | 'none'
  | 'face'
  | 'liveness_only'
  | 'failed'
  | 'pending_enrolment'
  | 'exempt'
  | 'unavailable';

/** A staff member's own face-lock state. Never carries biometric data. */
export interface FaceStatus {
  mode: FaceLockMode;
  required: boolean;
  liveness_required: boolean;
  allow_self_reset: boolean;
  /** When false, the check-in camera never offers the saved-photo fallback. */
  allow_upload_fallback: boolean;
  enforcement_starts_at: string | null;
  threshold: number;
  /** False when the server has no models/OpenCV — check-ins then fail open. */
  available: boolean;
  enrolled: boolean;
  profile: {
    enrolled_at: string | null;
    model: string;
    version: number;
    quality_score: number | null;
    last_verified_at: string | null;
    is_locked: boolean;
    is_exempt: boolean;
    is_exempt_now: boolean;
    template_count: number;
  } | null;
}

export interface FaceChallenge {
  challenge_id: string;
  challenge: string;
  label: string;
  frames: number;
  interval_ms: number;
  expires_in: number;
  notice?: string;
}

/** Manager view of an enrolment. No vectors, only metadata and audit frames. */
export interface FaceProfileRecord {
  id: number;
  user: number;
  user_name: string;
  user_email: string;
  enrolled_at: string | null;
  model: string;
  version: number;
  quality_score: number | null;
  last_verified_at: string | null;
  failed_attempts: number;
  locked_until: string | null;
  is_active: boolean;
  is_locked: boolean;
  is_exempt: boolean;
  is_exempt_now: boolean;
  exempt_reason: string;
  exempt_until: string | null;
  templates: { id: number; angle: string; quality_score: number | null; frame_url: string | null }[];
}

export interface FaceAttemptRecord {
  id: number;
  user: number;
  kind: 'verify' | 'enroll' | 'reset';
  outcome: string;
  score: number | null;
  ip: string | null;
  detail: string;
  created_on: string;
}

export interface AttendanceSummary {
  days_recorded: number;
  present: number;
  late: number;
  absent: number;
  total_worked_minutes: number;
}

export interface MyAttendanceResponse {
  from: string;
  to: string;
  joined_on: string | null;
  summary: AttendanceSummary;
  results: AttendanceRecord[];
}

export interface BranchGeofence {
  latitude: number | null;
  longitude: number | null;
  /** False when the branch has no coordinates, which silently disables the fence. */
  configured: boolean;
}

/**
 * The check-in policy the server will actually enforce, plus the branch
 * coordinates so the UI can show the distance *before* submitting.
 */
export interface AttendancePolicy {
  require_geo_fence: boolean;
  geo_radius_m: number;
  require_selfie: boolean;
  bind_device: boolean;
  require_pin: boolean;
  branch: BranchGeofence;
}

export interface TodayAttendanceResponse {
  date: string;
  record: AttendanceRecord | null;
  on_shift: boolean;
  policy?: AttendancePolicy;
}

export interface LiveAttendanceSummary {
  /** On shift *now* — forgotten shifts past the window are excluded. */
  on_shift: number;
  late: number;
  absent: number;
  not_checked_in: number;
  /** Open shifts nobody checked out of (older than the shift window). */
  not_checked_out?: number;
  /** Staff who have used attendance at this brand before. */
  expected: number;
}

export interface LiveAttendanceResponse {
  count: number;
  results: AttendanceRecord[];
  summary?: LiveAttendanceSummary;
}

export interface AttendanceSettings {
  id?: number;
  restaurant?: number;
  shift_start: string | null;
  // Face lock policy
  face_lock_mode?: FaceLockMode;
  enforcement_starts_at?: string | null;
  face_match_threshold?: number;
  liveness_required?: boolean;
  allow_self_reset?: boolean;
  allow_upload_fallback?: boolean;
  /** False when the branch has no coordinates, which silently disables the fence. */
  geofence_configured?: boolean;
  shift_end: string | null;
  grace_minutes: number;
  working_days: number[];
  require_geo_fence: boolean;
  geo_radius_m: number;
  require_selfie: boolean;
  bind_device: boolean;
  require_pin: boolean;
  require_checkout: boolean;
  /** Hours an open shift may run before it is closed as a forgotten check-out. */
  max_shift_hours: number;
  min_shift_minutes: number;
  auto_mark_absent: boolean;
  kiosk_qr_enabled: boolean;
}

export interface StaffDeviceRecord {
  id: number;
  user: number;
  user_name?: string;
  restaurant: number;
  fingerprint: string;
  label: string;
  is_trusted: boolean;
  approved_by?: number | null;
  approved_at?: string | null;
  last_seen_at?: string | null;
  created_on?: string;
}

export class AttendanceRequestError extends Error {
  code: string;
  /** HTTP status when the error came from the API; 0 for client-side failures. */
  status: number;
  constructor(message: string, code = 'attendance_error', status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// ── Evidence collection ──────────────────────────────────────────────────

/** Stable per-browser device id used for device binding. */
export function getDeviceFingerprint(): string {
  if (typeof window === 'undefined') return '';
  const KEY = 'attendance_device_fp';
  let fp = window.localStorage.getItem(KEY);
  if (!fp) {
    const random = Math.random().toString(36).slice(2) + Date.now().toString(36);
    fp = `web-${random}`;
    window.localStorage.setItem(KEY, fp);
  }
  return fp;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac/i.test(ua)
          ? 'Mac'
          : 'Browser';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Safari\//.test(ua)
        ? 'Safari'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : 'Browser';
  return `${platform} · ${browser}`;
}

export interface Coords {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

/** Which acquisition tier produced the fix (surfaced in the diagnostics sheet). */
export type PositionTier = 'high' | 'low' | 'cached';

export interface PositionResult extends Coords {
  tier: PositionTier;
  capturedAt: number;
}

/**
 * What the browser will actually allow, checked *before* asking for a fix.
 *
 * This exists because the previous implementation mapped every geolocation
 * failure onto "permission denied", which is wrong and sent users chasing a
 * permission they had already granted.
 */
export interface LocationReadiness {
  /** `navigator.geolocation` exists at all. */
  supported: boolean;
  /** Geolocation is only available in a secure context (https:// or localhost). */
  secureContext: boolean;
  /** `unknown` = the Permissions API is unavailable, so we must just try. */
  permission: 'granted' | 'prompt' | 'denied' | 'unknown';
  origin: string;
}

/** Browser `GeolocationPositionError` codes. */
const GEO_PERMISSION_DENIED = 1;
const GEO_POSITION_UNAVAILABLE = 2;
const GEO_TIMEOUT = 3;

/**
 * Only `code` is read, so a caller that knows the reason but has no
 * `GeolocationPositionError` (a Permissions API denial, say) can still name it.
 */
function geoError(err: { code?: number } | null, secureContext: boolean): AttendanceRequestError {
  // In an insecure context Chrome reports this as a generic denial. The origin
  // restriction is the real cause, so name it explicitly.
  if (!secureContext) {
    return new AttendanceRequestError(
      'Location needs a secure connection. Open this site over https:// (or on localhost) and try again.',
      'insecure_context',
    );
  }
  switch (err?.code) {
    case GEO_PERMISSION_DENIED:
      return new AttendanceRequestError(
        'Your browser is blocking location for this site. Open the site settings (lock icon in the address bar), set Location to Allow, then try again.',
        'location_permission_denied',
      );
    case GEO_POSITION_UNAVAILABLE:
      return new AttendanceRequestError(
        'Your device could not get a location fix. Turn on Location Services for this device, step near a window or outdoors, and try again.',
        'location_unavailable',
      );
    case GEO_TIMEOUT:
      return new AttendanceRequestError(
        'Getting your location took too long. Step near a window or outdoors and try again.',
        'location_timeout',
      );
    default:
      return new AttendanceRequestError(
        'Location is required to check in, but this browser would not provide it. Allow location access and try again.',
        'location_required',
      );
  }
}

/** Preflight: secure context + current permission state. Never prompts. */
export async function describeLocationReadiness(): Promise<LocationReadiness> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      supported: false,
      secureContext: typeof window !== 'undefined' ? window.isSecureContext !== false : false,
      permission: 'unknown',
      origin: typeof window !== 'undefined' ? window.location.origin : '',
    };
  }

  const secureContext = typeof window === 'undefined' ? true : window.isSecureContext !== false;

  let permission: LocationReadiness['permission'] = 'unknown';
  try {
    // Older Safari has no permissions.query({name:'geolocation'}) and throws.
    const status = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (status?.state === 'granted' || status?.state === 'prompt' || status?.state === 'denied') {
      permission = status.state;
    }
  } catch {
    permission = 'unknown';
  }

  return {
    supported: true,
    secureContext,
    permission,
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  };
}

function toCoords(pos: GeolocationPosition): Coords {
  return {
    latitude: parseFloat(pos.coords.latitude.toFixed(6)),
    longitude: parseFloat(pos.coords.longitude.toFixed(6)),
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  };
}

interface GeoOptions {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
}

function getCurrentPositionOnce(
  options: GeoOptions,
  secureContext: boolean,
): Promise<Coords> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toCoords(pos)),
      (err) => reject(geoError(err, secureContext)),
      options,
    );
  });
}

/**
 * Last-known fix. `watchPosition` usually delivers a cached position
 * immediately, which rescues desktops and indoor devices that cannot produce a
 * fresh high-accuracy fix within the timeout.
 */
function getCachedPosition(settleMs: number, secureContext: boolean): Promise<Coords> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      navigator.geolocation.clearWatch(watchId);
      fn();
    };

    const timer = window.setTimeout(
      () => finish(() => reject(new AttendanceRequestError(
        'Getting your location took too long. Step near a window or outdoors and try again.',
        'location_timeout',
      ))),
      settleMs,
    );

    const watchId = navigator.geolocation.watchPosition(
      (pos) => finish(() => resolve(toCoords(pos))),
      (err) => finish(() => reject(geoError(err, secureContext))),
      { enableHighAccuracy: false, timeout: settleMs, maximumAge: Infinity },
    );
  });
}

/**
 * Ask for a location fix, degrading gracefully.
 *
 * A single `enableHighAccuracy` attempt was the old behaviour and it failed
 * indoors and on desktops. We now try high accuracy, then a cheaper
 * network-based fix, then any cached position — and we only give up after all
 * three. A hard permission denial is not retried, because a cheaper fix cannot
 * fix a block.
 */
export async function getPosition(): Promise<PositionResult> {
  const readiness = await describeLocationReadiness();

  if (!readiness.supported) {
    throw new AttendanceRequestError(
      'This device cannot provide a location. Check-in needs location access.',
      'location_unsupported',
    );
  }
  if (!readiness.secureContext) {
    throw new AttendanceRequestError(
      'Location needs a secure connection. Open this site over https:// (or on localhost) and try again.',
      'insecure_context',
    );
  }
  if (readiness.permission === 'denied') {
    // Name the denial explicitly. Passing `null` matched no `case` (they all
    // test `err?.code`), so a blocked user fell through to the generic branch
    // and was told this browser "would not provide" a location instead of
    // being told to unblock it in settings.
    throw geoError({ code: GEO_PERMISSION_DENIED }, true);
  }

  const tiers: { tier: PositionTier; options: GeoOptions }[] = [
    { tier: 'high', options: { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 } },
    { tier: 'low', options: { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 } },
  ];

  let lastError: AttendanceRequestError | null = null;
  for (const { tier, options } of tiers) {
    try {
      const coords = await getCurrentPositionOnce(options, readiness.secureContext);
      return { ...coords, tier, capturedAt: Date.now() };
    } catch (err) {
      lastError = err as AttendanceRequestError;
      // Retrying at lower accuracy cannot undo a block.
      if (lastError.code === 'location_permission_denied') throw lastError;
    }
  }

  try {
    const coords = await getCachedPosition(6000, readiness.secureContext);
    return { ...coords, tier: 'cached', capturedAt: Date.now() };
  } catch (err) {
    if ((err as AttendanceRequestError)?.code === 'location_permission_denied') throw err;
  }

  throw lastError ?? new AttendanceRequestError(
    'Your device could not get a location fix. Turn on Location Services and try again.',
    'location_unavailable',
  );
}

/**
 * A location fix for a check-in that does not require one.
 *
 * The server only applies the radius when the fence is on *and* the branch has
 * coordinates saved (see `_check_geo`); in every other case it accepts a
 * check-in carrying no coordinates at all. So when the policy does not need a
 * fix, a desktop or indoor device that cannot produce one must not be blocked —
 * we still ask, because a record with coordinates is more useful, but we cap
 * how long the user waits for the answer.
 *
 * Returns `null` instead of throwing, so callers can submit without coords.
 */
export async function getPositionBestEffort(
  maxWaitMs = 4000,
): Promise<PositionResult | null> {
  try {
    // `Promise.race` attaches a handler to every input, so a rejection that
    // arrives after the timer wins is ignored rather than going unhandled.
    return await Promise.race([
      getPosition(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), maxWaitMs)),
    ]);
  } catch {
    return null;
  }
}

/** Great-circle distance in metres, for the "how far am I?" readout. */
export function distanceMetres(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/**
 * Downscale a selfie to a small JPEG so a check-in works on a slow
 * connection. Falls back to the original file when a canvas is unavailable.
 */
export async function compressSelfie(file: Blob, maxSize = 720): Promise<Blob> {
  if (typeof document === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

// ── Request helper ───────────────────────────────────────────────────────

async function request(path: string, options: RequestInit = {}) {
  const res = await apiFetch(path, options);
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const message =
      body?.error ||
      body?.message ||
      body?.detail ||
      (body?.errors ? Object.values(body.errors).flat()[0] : null) ||
      'Something went wrong. Please try again.';
    throw new AttendanceRequestError(String(message), body?.code || 'attendance_error', res.status);
  }
  return body;
}

// ── Staff self-service ───────────────────────────────────────────────────

export function fetchMyAttendance(from?: string, to?: string): Promise<MyAttendanceResponse> {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const query = params.toString();
  return request(`/api/v1/attendance/me/${query ? `?${query}` : ''}`);
}

export function fetchTodayAttendance(): Promise<TodayAttendanceResponse> {
  return request('/api/v1/attendance/today/');
}

export interface CheckInResult {
  detail: string;
  created: boolean;
  attendance: AttendanceRecord;
  /** Verdict only — `{ verified, score }` and non-biometric metadata. */
  face?: {
    verified: boolean;
    score: number | null;
    liveness_passed: boolean;
    state: FaceVerificationState;
  };
}

export function checkInAttendance(payload: {
  coords: Coords | null;
  selfie?: Blob | File | null;
  /** The liveness burst. The server derives liveness from these frames. */
  frames?: Blob[];
  /** Single-use token from `fetchFaceChallenge()`. */
  challengeId?: string;
  pin?: string;
  /** `upload` only when the device had no usable camera — admins can see it. */
  selfieCapture?: 'camera' | 'upload';
}): Promise<CheckInResult> {
  const form = new FormData();
  if (payload.coords) {
    form.append('latitude', String(payload.coords.latitude));
    form.append('longitude', String(payload.coords.longitude));
    if (payload.coords.accuracy != null) {
      form.append('accuracy_m', String(Math.round(payload.coords.accuracy)));
    }
  }
  form.append('fingerprint', getDeviceFingerprint());
  form.append('device_label', getDeviceLabel());
  if (payload.pin) form.append('pin', payload.pin);
  if (payload.challengeId) form.append('challenge_id', payload.challengeId);
  if (payload.selfieCapture) form.append('selfie_capture', payload.selfieCapture);
  if (payload.frames?.length) {
    payload.frames.forEach((frame, index) => {
      form.append('frames', frame, `frame-${index}.jpg`);
    });
  } else if (payload.selfie) {
    form.append('selfie', payload.selfie, 'selfie.jpg');
  }
  return request('/api/v1/attendance/check-in/', { method: 'POST', body: form });
}

export function checkOutAttendance(payload: {
  coords: Coords | null;
  pin?: string;
}): Promise<{ detail: string; closed: boolean; attendance: AttendanceRecord }> {
  return request('/api/v1/attendance/check-out/', {
    method: 'POST',
    body: JSON.stringify({
      latitude: payload.coords?.latitude ?? null,
      longitude: payload.coords?.longitude ?? null,
      fingerprint: getDeviceFingerprint(),
      pin: payload.pin || '',
    }),
  });
}

// ── Admin ────────────────────────────────────────────────────────────────

export function fetchAttendanceList(params: {
  from?: string;
  to?: string;
  status?: string;
  user?: number;
} = {}): Promise<{ from: string; to: string; results: AttendanceRecord[] }> {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return request(`/api/v1/attendance/${query ? `?${query}` : ''}`);
}

export function fetchLiveAttendance(): Promise<LiveAttendanceResponse> {
  return request('/api/v1/attendance/live/');
}

export function correctAttendance(
  id: number,
  payload: { status?: string; check_in_at?: string; check_out_at?: string; reason?: string },
): Promise<AttendanceRecord> {
  return request(`/api/v1/attendance/${id}/correct/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAttendanceSettings(): Promise<AttendanceSettings> {
  return request('/api/v1/attendance/settings/');
}

export function updateAttendanceSettings(
  patch: Partial<AttendanceSettings>,
): Promise<AttendanceSettings> {
  return request('/api/v1/attendance/settings/', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

// ── Face lock: staff ─────────────────────────────────────────────────────

export function fetchFaceStatus(): Promise<FaceStatus> {
  return request('/api/v1/attendance/face/me/');
}

/** Ask for a single-use liveness challenge. Needed only when liveness is on. */
export function fetchFaceChallenge(): Promise<FaceChallenge> {
  return request('/api/v1/attendance/face/challenge/', { method: 'POST' });
}

/** Enrol from 2–3 live frames. The server extracts the embeddings. */
export function enrollFace(payload: {
  frames: Blob[];
  angles: string[];
  consent: boolean;
}): Promise<{ detail: string; templates: number; quality_score: number | null; duplicate_warning: boolean }> {
  const form = new FormData();
  payload.frames.forEach((frame, index) => {
    form.append('frames', frame, `face-${index}.jpg`);
  });
  payload.angles.forEach((angle) => form.append('angles', angle));
  form.append('consent', payload.consent ? 'true' : 'false');
  return request('/api/v1/attendance/face/enroll/', { method: 'POST', body: form });
}

export function resetMyFace(): Promise<{ detail: string }> {
  return request('/api/v1/attendance/face/me/', { method: 'DELETE' });
}

// ── Face lock: admin ─────────────────────────────────────────────────────

export function fetchFaceProfiles(): Promise<{
  results: FaceProfileRecord[];
  available: boolean;
  unavailable_reason: string | null;
}> {
  return request('/api/v1/attendance-faces/');
}

export function resetFaceProfile(id: number, reason = ''): Promise<{ detail: string }> {
  return request(`/api/v1/attendance-faces/${id}/reset/`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function unlockFaceProfile(id: number): Promise<{ detail: string }> {
  return request(`/api/v1/attendance-faces/${id}/unlock/`, { method: 'POST' });
}

export function exemptFaceProfile(
  id: number,
  payload: { exempt: boolean; reason?: string; days?: number },
): Promise<{ detail: string }> {
  return request(`/api/v1/attendance-faces/${id}/exempt/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchFaceAttempts(id: number): Promise<{ results: FaceAttemptRecord[] }> {
  return request(`/api/v1/attendance-faces/${id}/attempts/`);
}

export function fetchStaffDevices(): Promise<{ results: StaffDeviceRecord[] }> {
  return request('/api/v1/attendance-devices/');
}

export function approveStaffDevice(id: number): Promise<StaffDeviceRecord> {
  return request(`/api/v1/attendance-devices/${id}/approve/`, { method: 'POST' });
}

export function revokeStaffDevice(id: number): Promise<StaffDeviceRecord> {
  return request(`/api/v1/attendance-devices/${id}/revoke/`, { method: 'POST' });
}

/**
 * Download the payroll CSV for a month (`YYYY-MM`, current month by default).
 *
 * Fetched through `apiFetch` rather than `window.open`: the API reads the JWT
 * from the `Authorization` header, which a new tab cannot send, so the old
 * popup approach just showed a 401 page. `downloadFile` also picks up the
 * server's `attendance-<from>-<to>.csv` filename.
 */
export async function downloadAttendanceCsv(month?: string): Promise<void> {
  const query = month ? `?month=${month}` : '';
  const today = new Date().toISOString().slice(0, 10);
  await downloadFile(`/api/v1/attendance/export/${query}`, `attendance-${today}.csv`);
}

// ── Formatting helpers ───────────────────────────────────────────────────

export function formatMinutes(minutes: number | null | undefined): string {
  const total = Math.max(0, Math.round(minutes ?? 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function formatClock(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

const STATUS_STYLES: Record<string, { label: string; className: string; dot: string }> = {
  present: { label: 'Present', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  late: { label: 'Late', className: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  half_day: { label: 'Half day', className: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  absent: { label: 'Absent', className: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
  on_leave: { label: 'On leave', className: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  holiday: { label: 'Holiday', className: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
};

export function attendanceStatusStyle(status: string) {
  return STATUS_STYLES[status] ?? {
    label: status,
    className: 'bg-gray-100 text-gray-600 border-gray-200',
    dot: 'bg-gray-400',
  };
}
