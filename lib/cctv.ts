'use client';

/**
 * Client helpers for the CCTV cameras.
 *
 * Snapshot frames are fetched through `apiFetch` and turned into an object URL
 * rather than being pointed at with `<img src>`: the backend proxy is
 * authenticated with the caller's JWT (so the camera password never reaches the
 * browser), and an `<img>` tag cannot send that header.
 */

import { apiFetch } from './api';
import { extractApiError, requestJson, unwrap } from './orderWorkflow';

export type CameraSourceType = 'snapshot' | 'mjpeg' | 'hls' | 'rtsp' | 'embed';
export type CameraZone =
  | 'kitchen' | 'counter' | 'bar' | 'entrance' | 'dining' | 'storage' | 'other';

export interface CameraViewport {
  id: number;
  name: string;
  zone: CameraZone;
  zone_label: string;
  source_type: CameraSourceType;
  source_label: string;
  /** Direct browser URL for MJPEG/HLS; empty for RTSP/embed/snapshot. */
  playback_url: string;
  embed_url: string;
  /** Authenticated proxy path — fetch via `fetchCameraFrame`. */
  snapshot_path: string;
  snapshot_interval_ms: number;
  is_active: boolean;
  show_in_billing: boolean;
  show_in_kitchen: boolean;
  status: string;
  last_error: string;
  last_checked_at: string | null;
}

export interface Camera extends CameraViewport {
  restaurant: number;
  stream_url: string;
  snapshot_url: string;
  username: string;
  has_password: boolean;
  sort_order: number;
  notes: string;
}

/**
 * A camera exactly as the API sends it: the model fields flat, with everything
 * the dashboard renders rounded up under `viewport`. The components expect the
 * two merged — `Camera extends CameraViewport` — so the merge happens here, at
 * the edge, instead of in every tile. Without it `snapshot_path` and
 * `playback_url` are always undefined and the tiles have nothing to load.
 */
type CameraRow = Camera & { viewport?: Partial<CameraViewport> };

function toCamera(row: CameraRow): Camera {
  const { viewport, ...flat } = row;
  // A serialized camera always carries `viewport`; the cast spares every caller
  // from optional-chaining fields a tile cannot render without anyway.
  return { ...flat, ...(viewport ?? {}) } as Camera;
}

export interface CameraDraft {
  name: string;
  zone: CameraZone;
  source_type: CameraSourceType;
  stream_url: string;
  snapshot_url: string;
  embed_url: string;
  username: string;
  password?: string;
  is_active: boolean;
  show_in_billing: boolean;
  show_in_kitchen: boolean;
  notes: string;
}

export const CAMERA_ZONES: { value: CameraZone; label: string }[] = [
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'counter', label: 'Billing counter' },
  { value: 'bar', label: 'Bar' },
  { value: 'entrance', label: 'Entrance' },
  { value: 'dining', label: 'Dining floor' },
  { value: 'storage', label: 'Storage' },
  { value: 'other', label: 'Other' },
];

export const CAMERA_SOURCES: {
  value: CameraSourceType;
  label: string;
  help: string;
  needsStream: boolean;
  needsEmbed: boolean;
  needsSnapshot: boolean;
}[] = [
  {
    value: 'snapshot',
    label: 'Snapshot images (works with almost every camera)',
    help: 'The server fetches a fresh JPEG every few seconds. Credentials stay on the server, so this works even for a password-protected camera.',
    needsStream: false,
    needsEmbed: false,
    needsSnapshot: true,
  },
  {
    value: 'mjpeg',
    label: 'Live MJPEG stream (HTTP)',
    help: 'Smoothest live view and plays directly in the browser. Most cameras expose an MJPEG URL ending in /video or /mjpg.',
    needsStream: true,
    needsEmbed: false,
    needsSnapshot: false,
  },
  {
    value: 'hls',
    label: 'HLS stream (.m3u8)',
    help: 'Plays natively in Safari; other browsers may need an HLS player.',
    needsStream: true,
    needsEmbed: false,
    needsSnapshot: false,
  },
  {
    value: 'rtsp',
    label: 'RTSP stream (needs a snapshot URL to view)',
    help: 'Browsers cannot play RTSP. The address is kept for a gateway, and the snapshot URL is what the dashboard shows.',
    needsStream: true,
    needsEmbed: false,
    needsSnapshot: true,
  },
  {
    value: 'embed',
    label: 'Embedded viewer / NVR page',
    help: 'Shows the camera or NVR web page inside the dashboard.',
    needsStream: false,
    needsEmbed: true,
    needsSnapshot: false,
  },
];

export async function fetchCameras(params: { zone?: string } = {}): Promise<Camera[]> {
  const query = new URLSearchParams();
  if (params.zone) query.set('zone', params.zone);
  query.set('page_size', '100');
  const data = await requestJson(`/api/v1/cctv/cameras/?${query.toString()}`);
  // Paginated list endpoint; accept a bare array as well.
  const payload = unwrap<CameraRow[] | { results?: CameraRow[] }>(data);
  const rows = Array.isArray(payload) ? payload : (payload?.results ?? []);
  return rows.map(toCamera);
}

/** Cameras flagged for one workspace surface (billing / kitchen). */
export async function fetchWorkspaceCameras(
  surface: 'billing' | 'kitchen',
): Promise<Camera[]> {
  const data = await requestJson(`/api/v1/cctv/cameras/workspace/?surface=${surface}`);
  const payload = unwrap<CameraRow[] | { results?: CameraRow[] }>(data);
  const rows = Array.isArray(payload) ? payload : (payload?.results ?? []);
  return rows.map(toCamera);
}

export async function createCamera(draft: CameraDraft): Promise<Camera> {
  const data = await requestJson('/api/v1/cctv/cameras/', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
  return toCamera(unwrap<CameraRow>(data));
}

export async function updateCamera(id: number, draft: Partial<CameraDraft>): Promise<Camera> {
  const data = await requestJson(`/api/v1/cctv/cameras/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(draft),
  });
  return toCamera(unwrap<CameraRow>(data));
}

export async function deleteCamera(id: number): Promise<void> {
  await requestJson(`/api/v1/cctv/cameras/${id}/`, { method: 'DELETE' });
}

export interface CameraCheckResult {
  id: number;
  ok: boolean;
  error: string;
  status: string;
}

/** What one `check-all` run reports, delivered on the realtime stream. */
export interface CameraCheckDone {
  checked: number;
  online: number;
  results: CameraCheckResult[];
}

/** Probe one camera; the backend records the result. */
export async function checkCamera(id: number): Promise<CameraCheckResult> {
  const data = await requestJson(`/api/v1/cctv/cameras/${id}/check/`, { method: 'POST' });
  return unwrap(data);
}

/**
 * Queue a probe of every camera.
 *
 * Returns as soon as the probes are *started* — a slow camera used to hold this
 * request open for its full timeout, one after another, so "Test all" on ten
 * cameras could sit on a spinner for forty seconds. The tally arrives on the
 * realtime stream as `camera_check_done` (see `CameraCheckDone`).
 */
export async function checkAllCameras(): Promise<{ queued: number; detail: string }> {
  const data = await requestJson('/api/v1/cctv/cameras/check-all/', { method: 'POST' });
  return unwrap(data);
}

/**
 * Fetch one frame from the authenticated snapshot proxy.
 *
 * The backend shares a frame between viewers for a moment and collapses
 * simultaneous misses into a single camera request, so several boards looking at
 * the same camera do not multiply the load on it.
 *
 * Returns a blob object URL — the caller must `URL.revokeObjectURL` it once the
 * frame is replaced, or the tab leaks memory across a live view.
 */
export async function fetchCameraFrame(snapshotPath: string): Promise<string> {
  const res = await apiFetch(snapshotPath, { cache: 'no-store' });
  if (!res.ok) {
    let message = `Could not load the camera frame (${res.status}).`;
    try {
      const body = await res.json();
      message = extractApiError(body, message);
    } catch {
      /* non-JSON error body — keep the generic message */
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
