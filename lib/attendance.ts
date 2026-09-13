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

const API = process.env.NEXT_PUBLIC_API_URL;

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
  device?: number | null;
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

export interface TodayAttendanceResponse {
  date: string;
  record: AttendanceRecord | null;
  on_shift: boolean;
}

export interface LiveAttendanceResponse {
  count: number;
  results: AttendanceRecord[];
}

export interface AttendanceSettings {
  id?: number;
  restaurant?: number;
  shift_start: string | null;
  shift_end: string | null;
  grace_minutes: number;
  working_days: number[];
  require_geo_fence: boolean;
  geo_radius_m: number;
  require_selfie: boolean;
  bind_device: boolean;
  require_pin: boolean;
  require_checkout: boolean;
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
  constructor(message: string, code = 'attendance_error') {
    super(message);
    this.code = code;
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

/** Ask for a high-accuracy GPS fix; rejects with a friendly message. */
export function getPosition(timeoutMs = 12000): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new AttendanceRequestError(
        'This device cannot provide a location. Check-in needs location access.',
        'location_required',
      ));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        latitude: parseFloat(pos.coords.latitude.toFixed(6)),
        longitude: parseFloat(pos.coords.longitude.toFixed(6)),
        accuracy: pos.coords.accuracy ?? null,
      }),
      () => reject(new AttendanceRequestError(
        'Location permission is required to check in. Allow location access and try again.',
        'location_required',
      )),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

/**
 * Downscale a selfie to a small JPEG so a check-in works on a slow
 * connection. Falls back to the original file when a canvas is unavailable.
 */
export async function compressSelfie(file: File, maxSize = 720): Promise<Blob> {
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
    throw new AttendanceRequestError(String(message), body?.code || 'attendance_error');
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

export function checkInAttendance(payload: {
  coords: Coords | null;
  selfie: Blob | File | null;
  pin?: string;
}): Promise<{ detail: string; created: boolean; attendance: AttendanceRecord }> {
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
  if (payload.selfie) form.append('selfie', payload.selfie, 'selfie.jpg');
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

export function fetchStaffDevices(): Promise<{ results: StaffDeviceRecord[] }> {
  return request('/api/v1/attendance-devices/');
}

export function approveStaffDevice(id: number): Promise<StaffDeviceRecord> {
  return request(`/api/v1/attendance-devices/${id}/approve/`, { method: 'POST' });
}

export function revokeStaffDevice(id: number): Promise<StaffDeviceRecord> {
  return request(`/api/v1/attendance-devices/${id}/revoke/`, { method: 'POST' });
}

/** Absolute URL for the payroll CSV (opened in a new tab so auth headers apply). */
export function attendanceExportUrl(month?: string): string {
  const base = (API || '').replace(/\/+$/, '');
  const query = month ? `?month=${month}` : '';
  return `${base}/api/v1/attendance/export/${query}`;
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
