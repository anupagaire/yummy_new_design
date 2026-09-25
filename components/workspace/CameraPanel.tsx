'use client';

/**
 * Live camera tile + panel for the operational boards.
 *
 * Rendering differs per source because browsers disagree about what they can
 * play, and the point is that the board always shows *something* useful:
 *
 * * `mjpeg` / `hls` — the camera URL goes straight into the element,
 * * `snapshot` / `rtsp` — the authenticated proxy is polled, each frame becomes
 *   a blob URL (the camera password never reaches the browser),
 * * `embed` — the vendor/NVR page in an iframe.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Cctv, RefreshCw, WifiOff } from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import {
  directFrameUrl, fetchCameraFrame, fetchWorkspaceCameras, type Camera,
} from '@/lib/cctv';
import { canSeeCameras } from '@/lib/roles';

/** Used when a camera arrives without the server's own interval. */
const POLL_MS = 3000;

/**
 * Would the browser refuse this address on the page as served?
 *
 * An http:// subresource inside an https:// page is mixed content: Chrome, Edge
 * and Safari block it outright, with no prompt and no way for the page to tell
 * the difference between "blocked" and "camera off". Detecting it up front is
 * what lets the tile fall back to the server route instead of showing a broken
 * image and a misleading error.
 */
function isBlockedAsMixedContent(url: string): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    url.toLowerCase().startsWith('http://')
  );
}

export function CameraTile({ camera }: { camera: Camera }) {
  const [frame, setFrame] = useState<string | null>(null);
  const [error, setError] = useState('');
  const objectUrl = useRef<string | null>(null);
  /** One frame in flight at a time — see the poll effect. */
  const inFlight = useRef(false);

  const isStill = camera.source_type === 'snapshot' || camera.source_type === 'rtsp';
  // The operator asked for the camera itself, and the API sent us an address to
  // use. Whether this page is *allowed* to load it is decided next.
  const wantsDirect = camera.route === 'direct' && Boolean(camera.direct_snapshot_url);
  /**
   * Where this tile gets its picture:
   *
   * `direct` — this browser is the client of the camera,
   * `proxy`  — the server proxy is, and the tile shows the frame it returns,
   * `none`   — the source is not a still image at all (embed / hls / mjpeg).
   */
  const stillMode: 'direct' | 'proxy' | 'none' = !isStill
    ? 'none'
    : wantsDirect && !isBlockedAsMixedContent(camera.direct_snapshot_url)
      ? 'direct'
      : 'proxy';
  // Chosen direct, but this https:// board cannot load an http:// camera — the
  // tile keeps working over the proxy, and says why it is not direct.
  const directBlocked = wantsDirect && stillMode === 'proxy';

  const loadFrame = useCallback(async () => {
    try {
      if (stillMode === 'direct') {
        // No request of ours to make: the camera IS the source. Setting the
        // address is the whole load, and the cache buster is what keeps it a
        // live view rather than one picture repeated.
        setFrame(directFrameUrl(camera.direct_snapshot_url));
        setError('');
        return;
      }
      // Guard rail: a snapshot camera with no proxy path used to reach the fetch
      // helper as `undefined` and take the whole board down with a TypeError.
      if (!camera.snapshot_path) {
        throw new Error('This camera has no snapshot address — open Cameras and save it again.');
      }
      const url = await fetchCameraFrame(camera.snapshot_path);
      // Revoke the previous frame only after the new one is in place, so the
      // tile never flickers to an empty box between polls.
      const previous = objectUrl.current;
      objectUrl.current = url;
      setFrame(url);
      setError('');
      if (previous) URL.revokeObjectURL(previous);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Camera unavailable.');
    }
  }, [camera.snapshot_path, camera.direct_snapshot_url, stillMode]);

  useEffect(() => {
    if (stillMode === 'none') return;
    let cancelled = false;
    const tick = () => {
      // A camera that is slow or off holds its request until the proxy times
      // out, which is longer than the poll interval. Without this guard every
      // tick started another request, responses landed out of order and the
      // tile could settle on an older frame than the one already shown.
      if (cancelled || inFlight.current) return;
      // Frames nobody can see are pure waste: a backgrounded tab used to keep
      // pulling a snapshot per camera every few seconds, through the server-side
      // proxy, all night. Becoming visible again fetches one immediately below.
      if (document.visibilityState !== 'visible') return;
      inFlight.current = true;
      loadFrame().finally(() => {
        inFlight.current = false;
        if (cancelled && objectUrl.current) {
          // The tile went away while this frame was on the wire — the cleanup
          // already revoked the previous URL, so revoke the late one too.
          URL.revokeObjectURL(objectUrl.current);
          objectUrl.current = null;
        }
      });
    };
    // The first frame is fetched on the next macrotask rather than
    // synchronously in the effect body, which would cascade a render before
    // paint; subsequent frames ride the poll interval.
    const intervalMs = Math.max(1000, camera.snapshot_interval_ms || POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    const first = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    };
  }, [stillMode, loadFrame, camera.snapshot_interval_ms]);

  // A frame was shown at some point but the latest poll failed: the picture is
  // frozen, not live. Rendering it as if it were live is the one thing a
  // monitoring tile must never do.
  const lostSignal = Boolean(error) && Boolean(frame);

  return (
    <figure className="overflow-hidden rounded-xl border border-primary/10 bg-black/90">
      <div className="relative aspect-video w-full">
        {camera.source_type === 'embed' ? (
          <iframe
            src={camera.embed_url}
            title={camera.name}
            className="h-full w-full border-0"
            allow="fullscreen"
          />
        ) : stillMode !== 'none' ? (
          frame ? (
            <>
              <img
                src={frame}
                alt={camera.name}
                className={`h-full w-full object-cover ${lostSignal ? 'opacity-60' : ''}`}
                // Only the direct route can fail here: a proxied frame either
                // arrives as a blob or throws where it is fetched.
                onError={
                  stillMode === 'direct'
                    ? () => setError(
                        'This browser could not load the camera directly. Check the ' +
                        'address, and that this device is on the camera network.',
                      )
                    : undefined
                }
              />
              {directBlocked && !lostSignal && (
                <span
                  title={
                    'This board is served over https://, so the browser is not allowed to load '
                    + 'an http:// camera directly. Showing the server route instead — use the '
                    + 'camera\'s https address or open the dashboard over http:// to go direct.'
                  }
                  className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-300"
                >
                  Server route
                </span>
              )}
              {lostSignal && (
                <span
                  title={error}
                  className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-300"
                >
                  <WifiOff className="h-3 w-3" /> Frozen frame
                </span>
              )}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-white/60">
              {error || 'Connecting…'}
            </div>
          )
        ) : camera.source_type === 'hls' && camera.playback_url ? (
          <video
            src={camera.playback_url}
            className="h-full w-full object-cover"
            autoPlay
            muted
            playsInline
            controls={false}
          />
        ) : camera.playback_url ? (
          <img src={camera.playback_url} alt={camera.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-white/60">
            No viewable stream configured
          </div>
        )}
      </div>
      <figcaption className="flex items-center gap-1.5 px-2 py-1.5">
        <Cctv className="h-3 w-3 shrink-0 text-white/50" />
        <span className="truncate text-[11px] font-semibold text-white/85">{camera.name}</span>
        <span className="ml-auto shrink-0 text-[10px] text-white/45">{camera.zone_label}</span>
      </figcaption>
    </figure>
  );
}

interface CameraPanelProps {
  surface: 'billing' | 'kitchen';
  title?: string;
  /** Hidden entirely when the viewer may not see cameras, or when the outlet
   *  has none configured for this surface. */
  className?: string;
}

export default function CameraPanel({ surface, title = 'Cameras', className = '' }: CameraPanelProps) {
  // Cameras are the owner's and the admins' alone. The boards belong to the
  // roles that run the floor, and a live view of the counter is not something
  // every one of them should be able to pull up — so the check happens before
  // the fetch, and a staff board never asks for (or receives) a frame. The API
  // refuses them too: hiding this panel is not the guard.
  const { currentUser } = useAuth();
  const allowed = canSeeCameras(currentUser?.role);

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      setCameras(await fetchWorkspaceCameras(surface));
    } catch {
      // Cameras are a convenience — never break the board over them.
      setCameras([]);
    } finally {
      setLoading(false);
    }
  }, [allowed, surface]);

  useEffect(() => {
    if (!allowed) return;
    load();
    // A camera added mid-shift should appear without a page reload. No polling
    // on a hidden tab; returning to the board refreshes immediately.
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [allowed, load]);

  if (!allowed || loading || cameras.length === 0) return null;

  return (
    <section className={`space-y-2 ${className}`}>
      <div className="flex items-center gap-2">
        <Cctv className="h-4 w-4 text-primary/50" />
        <h2 className="text-xs font-bold uppercase tracking-wide text-primary/50">
          {title} ({cameras.length})
        </h2>
        <button
          type="button"
          onClick={load}
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-primary/50 hover:text-primary"
        >
          <RefreshCw className="h-3 w-3" /> Refresh
        </button>
      </div>
      <div
        className={`grid gap-3 ${
          cameras.length === 1 ? 'sm:grid-cols-1' : cameras.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {cameras.map((camera) => (
          <CameraTile key={camera.id} camera={camera} />
        ))}
      </div>
    </section>
  );
}
