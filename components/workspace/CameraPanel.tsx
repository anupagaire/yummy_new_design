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
import { Cctv, RefreshCw } from 'lucide-react';

import { fetchCameraFrame, fetchWorkspaceCameras, type Camera } from '@/lib/cctv';

const POLL_MS = 3000;

export function CameraTile({ camera }: { camera: Camera }) {
  const [frame, setFrame] = useState<string | null>(null);
  const [error, setError] = useState('');
  const objectUrl = useRef<string | null>(null);

  const isProxied = camera.source_type === 'snapshot' || camera.source_type === 'rtsp';

  const loadFrame = useCallback(async () => {
    try {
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
  }, [camera.snapshot_path]);

  useEffect(() => {
    if (!isProxied) return;
    let cancelled = false;
    const tick = () => {
      if (!cancelled) loadFrame();
    };
    // The first frame is fetched on the next macrotask rather than
    // synchronously in the effect body, which would cascade a render before
    // paint; subsequent frames ride the poll interval.
    const first = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(interval);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    };
  }, [isProxied, loadFrame]);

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
        ) : isProxied ? (
          frame ? (
            <img
              src={frame}
              alt={camera.name}
              className="h-full w-full object-cover"
            />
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
  /** Hidden entirely when the outlet has no cameras for this surface. */
  className?: string;
}

export default function CameraPanel({ surface, title = 'Cameras', className = '' }: CameraPanelProps) {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setCameras(await fetchWorkspaceCameras(surface));
    } catch {
      // Cameras are a convenience — never break the board over them.
      setCameras([]);
    } finally {
      setLoading(false);
    }
  }, [surface]);

  useEffect(() => {
    load();
    // A camera added mid-shift should appear without a page reload.
    const interval = window.setInterval(load, 60000);
    return () => window.clearInterval(interval);
  }, [load]);

  if (loading || cameras.length === 0) return null;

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
