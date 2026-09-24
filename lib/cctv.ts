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
/**
 * Who fetches the still frame.
 *
 * `server` — the authenticated proxy fetches it: the camera password stays on
 * the server and the frame works from any network, but the server itself has to
 * be able to reach the camera address.
 *
 * `bridge` — the on-site Print Bridge fetches it from the restaurant's own
 * network and pushes it up: the route for a dashboard the server hosts
 * off-site, where neither the server nor the browser can reach a private
 * camera address.
 *
 * `direct` — the browser fetches it: no server round-trip and the only route
 * that works when the *server* cannot reach the camera, at the cost of the
 * viewer being on the camera's network, the password reaching the browser, and
 * no https:// board (a browser blocks an http:// camera there).
 */
export type CameraRoute = 'server' | 'bridge' | 'direct';
export type CameraZone =
  | 'kitchen' | 'counter' | 'bar' | 'entrance' | 'dining' | 'storage' | 'other';

/**
 * What the on-site bridge last did for one camera.
 *
 * Only present on a camera set to the `bridge` route (and empty until that
 * bridge has reported anything at all). It exists because a dark tile has four
 * different causes, and only one of them is a camera fault: the counter PC can be
 * off, the bridge can be paused because nobody is watching, the camera itself can
 * be refusing, or frames can simply never have arrived. The operator gets all
 * four from here without opening the Printers page.
 */
export interface CameraBridgeStatus {
  /** The machine that last sent a frame, as named in Settings → Printers. */
  agent?: string;
  agent_id?: number;
  /** Whether that machine is still reporting (off means the PC is switched off). */
  agent_online?: boolean;
  /** When the last frame arrived (ISO), when one ever did. */
  at?: string | null;
  /** Frames received in the current window — evidence the loop is turning. */
  frames?: number;
  /** Whether a dashboard is showing this camera right now. */
  watched?: boolean;
  /** The last thing the camera said, when it said no. */
  error?: string;
  error_at?: string | null;
}

export interface CameraViewport {
  id: number;
  name: string;
  zone: CameraZone;
  zone_label: string;
  source_type: CameraSourceType;
  source_label: string;
  /** Who fetches the still frame — the proxy, or this browser. */
  route: CameraRoute;
  /** Direct browser URL for MJPEG/HLS; empty for RTSP/embed/snapshot. */
  playback_url: string;
  embed_url: string;
  /** Authenticated proxy path — fetch via `fetchCameraFrame`. */
  snapshot_path: string;
  /**
   * Camera address for the direct route, credentials embedded. Empty for a
   * server-routed camera — the API only sends it where it is needed, so a
   * password never travels in a response nobody asked to use it.
   */
  direct_snapshot_url: string;
  snapshot_interval_ms: number;
  /** Bridge-routed cameras only — see `CameraBridgeStatus`. */
  bridge?: CameraBridgeStatus;
  is_active: boolean;
  show_in_billing: boolean;
  show_in_kitchen: boolean;
  status: string;
  last_error: string;
  last_checked_at: string | null;
}

export interface Camera extends CameraViewport {
  restaurant: number;
  /**
   * The bridge pinned to fetch this camera, or null for "any bridge at this
   * outlet". Only meaningful on the `bridge` route — see `CameraDraft`.
   */
  bridge_agent: number | null;
  /** Name of the pinned bridge, for display. Blank when none is pinned. */
  bridge_agent_name: string;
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
  route: CameraRoute;
  /**
   * Which on-site bridge fetches this camera. `null` leaves it open to every
   * bridge at the outlet, which is what a single-PC install wants. Only sent on
   * the `bridge` route.
   */
  bridge_agent: number | null;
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

/**
 * Who fetches the still frame. Offered as a choice rather than a hidden
 * default, because which one is right depends on where the board is and where
 * the server is — see `CameraRoute`.
 */
export const CAMERA_ROUTES: { value: CameraRoute; label: string; help: string }[] = [
  {
    value: 'server',
    label: 'Through the server (needs the server to reach the camera)',
    help: 'The server fetches each frame and shares it between screens, so the camera password never reaches the browser. It needs the dashboard server to be able to reach the camera address — impossible when the server is hosted off-site and the camera is on the restaurant network.',
  },
  {
    value: 'bridge',
    label: 'Through the on-site bridge (works from anywhere)',
    help: 'The Print Bridge running on the counter PC fetches each frame from the camera on the restaurant network and sends it to the dashboard, so the camera itself never has to be reachable from the internet. This is the route for a dashboard hosted off-site. It needs the bridge installed and running at this outlet — with more than one bridge here, pick which machine fetches this camera below.',
  },
  {
    value: 'direct',
    label: 'Direct from this device (same network only)',
    help: 'This screen loads the camera itself — no server round-trip, and the only route that works when the server cannot reach the camera. Costs: the password is embedded in the page for this camera, the viewer must be on the camera network, and it cannot work on an https:// dashboard while the camera is http://.',
  },
];

/**
 * A camera address with a one-shot cache buster.
 *
 * A live view is the same URL every few seconds, and an IP camera advertises no
 * cache headers — without this the browser happily re-shows the frame it already
 * has, and the tile freezes while looking healthy.
 */
export function directFrameUrl(url: string): string {
  if (!url) return '';
  return `${url}${url.includes('?') ? '&' : '?'}_cctv=${Date.now()}`;
}

/**
 * Load one frame straight from the camera, in this browser.
 *
 * This is the only honest reachability test for a direct camera: the address is
 * reachable from the *restaurant's* network, which the API is usually not on, so
 * asking the server to probe it would report a failure no board ever sees.
 * Resolves only once the image actually decoded.
 */
export function probeDirectFrame(url: string, timeoutMs = 6000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error('This camera has no address the browser can load.'));
      return;
    }
    const image = new Image();
    const timer = window.setTimeout(() => {
      image.onload = null;
      image.onerror = null;
      image.src = '';
      reject(new Error(`No answer from ${url} within ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);
    image.onload = () => {
      window.clearTimeout(timer);
      resolve();
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      reject(
        new Error(
          'This browser could not load the camera address. Check the URL, the ' +
            'username/password, and that this device is on the camera network.',
        ),
      );
    };
    image.src = directFrameUrl(url);
  });
}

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
