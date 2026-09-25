'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle, CheckCircle2, Cctv, Crown, Loader2, Plus, RefreshCw, Trash2, Zap,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { CameraTile } from '@/components/workspace/CameraPanel';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useRequireAdmin, useRequirePermission } from '@/hooks/usePermission';
import { planHasFeature, planLimitsKnown } from '@/lib/adminNav';
import { usePlanLimits } from '@/lib/planFeatures';
import {
  CAMERA_ROUTES, CAMERA_SOURCES, CAMERA_ZONES, checkAllCameras, checkCamera, createCamera,
  deleteCamera, fetchCameras, probeDirectFrame, updateCamera, type Camera,
  type CameraCheckDone, type CameraRoute, type CameraSourceType, type CameraZone,
} from '@/lib/cctv';
import { fetchAgents, type PrintAgent } from '@/lib/printing';

/** Sensible placeholder per source type — the URL shape is the hard part. */
const URL_PLACEHOLDER: Record<CameraSourceType, string> = {
  snapshot: 'http://192.168.1.64/ISAPI/Streaming/channels/101/picture',
  mjpeg: 'http://192.168.1.64/videostream.cgi',
  hls: 'http://192.168.1.64/hls/stream.m3u8',
  rtsp: 'rtsp://192.168.1.64:554/Streaming/Channels/101',
  embed: 'http://192.168.1.64/',
};

interface Draft {
  id?: number;
  name: string;
  zone: CameraZone;
  source_type: CameraSourceType;
  route: CameraRoute;
  /** Which bridge fetches it; null = any bridge at this outlet. */
  bridge_agent: number | null;
  stream_url: string;
  snapshot_url: string;
  embed_url: string;
  username: string;
  password: string;
  is_active: boolean;
  show_in_billing: boolean;
  show_in_kitchen: boolean;
  notes: string;
}

const EMPTY_DRAFT: Draft = {
  name: '',
  zone: 'entrance',
  source_type: 'snapshot',
  route: 'server',
  bridge_agent: null,
  stream_url: '',
  snapshot_url: '',
  embed_url: '',
  username: '',
  password: '',
  is_active: true,
  show_in_billing: false,
  show_in_kitchen: false,
  notes: '',
};

const STATUS_META: Record<string, { label: string; cls: string }> = {
  online: { label: 'Online', cls: 'bg-emerald-100 text-emerald-800' },
  offline: { label: 'Unreachable', cls: 'bg-rose-100 text-rose-700' },
  unconfigured: { label: 'Not configured', cls: 'bg-amber-100 text-amber-800' },
  inactive: { label: 'Disabled', cls: 'bg-gray-200 text-gray-700' },
  unknown: { label: 'Not tested', cls: 'bg-gray-100 text-gray-700' },
};

/** "40 s ago" / "3 min ago" — how old the bridge's last frame is. */
function agoLabel(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
}

/**
 * The health of the on-site bridge for one camera, in one line.
 *
 * Ordered by what the operator has to do about it: a camera fault is a camera
 * problem, a machine that stopped reporting is an install problem, and "paused
 * because nobody is watching" is neither — it is what a quiet outlet is supposed
 * to look like, so it must not read like a fault. Without this the only way to
 * tell those three apart was to open Settings → Printers and compare timestamps
 * by hand.
 */
function BridgeHealthLine({ camera }: { camera: Camera }) {
  const bridge = camera.bridge ?? {};
  const frames = bridge.frames ?? 0;
  const since = agoLabel(bridge.at);
  const machine = bridge.agent || 'the on-site bridge';
  const rate = frames === 1 ? '1 frame' : `${frames} frames`;

  if (bridge.error) {
    return (
      <p className="mt-1 text-[11px] font-semibold text-rose-700">
        {machine}: {bridge.error}
        {bridge.at ? ` (last frame ${since})` : ''}
      </p>
    );
  }
  if (!bridge.agent && !bridge.at) {
    return (
      <p className="mt-1 text-[11px] font-semibold text-amber-700">
        No frame has arrived from the bridge yet. Check it is running on this
        outlet&apos;s counter PC (Settings → Printers → Agents).
      </p>
    );
  }
  if (bridge.agent_online === false) {
    return (
      <p className="mt-1 text-[11px] font-semibold text-rose-700">
        {machine} has stopped reporting (last frame {since}) — the bridge looks
        stopped on that PC.
      </p>
    );
  }
  if (bridge.watched === false) {
    return (
      <p className="mt-1 text-[11px] text-gray-500">
        Paused — nobody has this camera open, so the bridge is not fetching it.
        Fetching resumes as soon as a board shows it.
        {frames > 0 ? ` ${rate} in the last 15 min.` : ''}
      </p>
    );
  }
  return (
    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
      Via {machine} · last frame {since} · {rate} in the last 15 min
    </p>
  );
}

export default function CamerasPage() {
  // Owner/admin only, which `operationsSettings` alone does not express — a
  // branch manager passes that key. The API answers 403 for them, so the guard
  // sits ahead of the fetches rather than letting the page load a wall of
  // failures.
  useRequireAdmin();
  useRequirePermission('operationsSettings');
  const realtime = useRealtimeStream();
  const { limits: planLimits } = usePlanLimits();
  // Only gate once the limits have actually loaded: an empty object means the
  // fetch failed, and an upsell shown to a Yearly customer after a network blip
  // would be worse than showing them the page. The API enforces the same flag.
  const lockedByPlan =
    planLimitsKnown(planLimits) && !planHasFeature(planLimits, 'cctv_enabled');

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  // The outlet's paired bridges, so a camera can be pinned to the machine on
  // the same LAN when the outlet runs more than one.
  const [agents, setAgents] = useState<PrintAgent[]>([]);

  /**
   * Re-read the list without touching the error banner.
   *
   * Used by the bridge-health poll: a network blip must not replace a good list
   * with an error card the operator has to dismiss.
   */
  const refreshQuietly = useCallback(async () => {
    try {
      setCameras(await fetchCameras());
    } catch {
      /* keep showing the last known cameras */
    }
  }, []);

  const load = useCallback(async () => {
    try {
      // The bridge list is only needed by the form, so a failure to read it
      // (no permission, printing app down) must not blank the whole page.
      const [nextCameras, nextAgents] = await Promise.all([
        fetchCameras(),
        fetchAgents().catch(() => [] as PrintAgent[]),
      ]);
      setCameras(nextCameras);
      setAgents(nextAgents);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cameras.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // A camera list from a plan that does not include CCTV can only come back
    // 403, so there is nothing to fetch while the upsell is on screen.
    if (lockedByPlan) {
      setLoading(false);
      return;
    }
    load();
  }, [load, lockedByPlan]);

  /**
   * "Test all" answers in two steps now.
   *
   * The POST only *starts* the probes (202): every camera is fetched in parallel
   * in the background, so the request no longer blocks for the slowest one. The
   * tally comes back here on the same SSE stream the rest of the dashboard uses,
   * which is also what makes the result visible even if the manager has navigated
   * away and back while the cameras were answering.
   */
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<CameraCheckDone>('camera_check_done', (payload) => {
      if (!payload) return;
      flash(`${payload.online}/${payload.checked} cameras answered.`);
      load();
    });
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, load]);

  /**
   * Keep bridge health current while this page is open.
   *
   * The line is only worth having if it is live — "last frame 2 s ago" means
   * nothing if the page has been sitting there for an hour — and it must also
   * keep the cameras *watched*, which is what the tiles below do. Polled slowly,
   * and only when an outlet actually has a bridge camera.
   */
  const hasBridgeCamera = cameras.some((camera) => camera.route === 'bridge');
  useEffect(() => {
    if (lockedByPlan || !hasBridgeCamera) return;
    const timer = window.setInterval(refreshQuietly, 15000);
    return () => window.clearInterval(timer);
  }, [lockedByPlan, hasBridgeCamera, refreshQuietly]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const meta = CAMERA_SOURCES.find((s) => s.value === (draft?.source_type ?? 'snapshot'))!;
  const routeMeta = CAMERA_ROUTES.find((r) => r.value === (draft?.route ?? 'server'))!;
  const activeAgents = agents.filter((agent) => agent.is_active);

  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: draft.name.trim(),
        zone: draft.zone,
        source_type: draft.source_type,
        route: draft.route,
        // Only meaningful on the bridge route: clearing it elsewhere keeps the
        // row from carrying a pin that no longer means anything.
        bridge_agent: draft.route === 'bridge' ? draft.bridge_agent : null,
        stream_url: draft.stream_url.trim(),
        snapshot_url: draft.snapshot_url.trim(),
        embed_url: draft.embed_url.trim(),
        username: draft.username.trim(),
        is_active: draft.is_active,
        show_in_billing: draft.show_in_billing,
        show_in_kitchen: draft.show_in_kitchen,
        notes: draft.notes.trim(),
      };
      // Only send the password when the owner typed one: an empty string would
      // otherwise wipe a working credential.
      const body = draft.password ? { ...payload, password: draft.password } : payload;

      if (draft.id) {
        await updateCamera(draft.id, body);
        flash('Camera updated.');
      } else {
        await createCamera(body);
        flash('Camera added. Run a test to confirm the address is right.');
      }
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the camera.');
    } finally {
      setBusy(false);
    }
  };

  const test = async (camera: Camera) => {
    setBusy(true);
    setError('');
    try {
      // A direct camera is fetched by the browser, from a network the server is
      // usually not on — so probing it here would report a failure no board ever
      // sees. Test it the way it is actually used instead.
      if (camera.route === 'direct' && camera.direct_snapshot_url) {
        try {
          await probeDirectFrame(camera.direct_snapshot_url);
          flash(`"${camera.name}" answered this browser directly.`);
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'no answer';
          setError(`"${camera.name}": ${reason}`);
        }
        return;
      }
      const result = await checkCamera(camera.id);
      flash(result.ok ? `"${camera.name}" answered.` : `"${camera.name}": ${result.error}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not test the camera.');
    } finally {
      setBusy(false);
    }
  };

  const testAll = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await checkAllCameras();
      // Only "queued" is known yet; the tally arrives on the SSE stream above,
      // and `load()` there refreshes the statuses.
      flash(result.detail || `Checking ${result.queued} camera(s)…`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run the checks.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (camera: Camera) => {
    if (!window.confirm(`Remove "${camera.name}"?`)) return;
    try {
      await deleteCamera(camera.id);
      flash('Camera removed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the camera.');
    }
  };

  const toggle = async (camera: Camera) => {
    try {
      await updateCamera(camera.id, { is_active: !camera.is_active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the camera.');
    }
  };

  if (lockedByPlan) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <h1 className="flex items-center gap-2 text-lg font-bold text-[#513012]">
          <Cctv className="h-5 w-5" /> Cameras
        </h1>
        <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 text-amber-900">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Crown className="h-4 w-4" /> CCTV cameras are not in your current plan
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            Watching the counter, kitchen and entrance from the boards your staff already use
            is part of the Yearly and Enterprise plans. Upgrade and this section — and the
            camera tiles on those boards — switch on with your existing cameras.
          </p>
          <Button asChild size="sm" className="mt-3 bg-[#513012] text-white hover:bg-[#3f250e]">
            <Link href="/restaurant-admin/subscription">See plans</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading cameras…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-[#513012]">
            <Cctv className="h-5 w-5" /> Cameras
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-gray-500">
            Watch the counter, kitchen and entrance from the same screens your staff already use.
            Snapshot cameras work with almost any model and keep the camera password on the
            server; MJPEG gives a smoother live view. Browsers cannot play RTSP directly, so an
            RTSP camera also needs a JPEG snapshot address.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 dark:disabled:hover:bg-[#8B5A2B]"
            onClick={() => setDraft({ ...EMPTY_DRAFT })}
          >
            <Plus className="h-4 w-4" /> Add a camera
          </Button>
          <Button variant="outline" onClick={testAll} disabled={busy || cameras.length === 0} className="text-sm">
            <Zap className="h-4 w-4" /> Test all
          </Button>
          <Button variant="outline" onClick={load} className="text-sm">
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" className="text-xs font-bold" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}

      {cameras.length === 0 && (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-4 text-xs text-amber-900">
          <p className="font-bold">No cameras yet</p>
          <p className="mt-1">
            Add one with its IP address. If you are unsure which URL to use, pick
            <strong> Snapshot images</strong> and try the address your camera app already opens.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {cameras.map((camera) => {
          const status = STATUS_META[camera.status] ?? STATUS_META.unknown;
          return (
            <article key={camera.id} className="space-y-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-[#513012]">{camera.name}</h2>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>
                      {status.label}
                    </span>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                      {camera.zone_label}
                    </span>
                    {camera.show_in_billing && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        at counter
                      </span>
                    )}
                    {camera.show_in_kitchen && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        in kitchen
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {camera.source_label}
                    {camera.has_password ? ' · password saved' : ''}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-gray-400">
                    {camera.route === 'direct'
                      ? 'Direct from the board showing it'
                      : camera.route === 'bridge'
                        ? camera.bridge_agent_name
                          ? `Fetched by ${camera.bridge_agent_name}`
                          : 'Fetched by any bridge at this outlet'
                        : 'Fetched by the server'}
                  </p>
                  {/* The bridge line already names this failure, with the machine
                      that saw it — a second copy here would only be noise. */}
                  {camera.route === 'bridge' ? (
                    <BridgeHealthLine camera={camera} />
                  ) : (
                    camera.last_error && (
                      <p className="mt-1 text-[11px] font-semibold text-rose-700">{camera.last_error}</p>
                    )
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="text-xs" onClick={() => test(camera)} disabled={busy}>
                    <Zap className="h-3.5 w-3.5" /> Test
                  </Button>
                  <Button
                    variant="outline"
                    className="text-xs"
                    onClick={() => setDraft({
                      id: camera.id,
                      name: camera.name,
                      zone: camera.zone,
                      source_type: camera.source_type,
                      route: camera.route,
                      bridge_agent: camera.bridge_agent,
                      stream_url: camera.stream_url,
                      snapshot_url: camera.snapshot_url,
                      embed_url: camera.embed_url,
                      username: camera.username,
                      password: '',
                      is_active: camera.is_active,
                      show_in_billing: camera.show_in_billing,
                      show_in_kitchen: camera.show_in_kitchen,
                      notes: camera.notes,
                    })}
                  >
                    Edit
                  </Button>
                  <Button variant="outline" className="text-xs" onClick={() => toggle(camera)}>
                    {camera.is_active ? 'Disable' : 'Enable'}
                  </Button>
                  <Button variant="outline" className="text-xs text-rose-700" onClick={() => remove(camera)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {camera.is_active ? (
                <CameraTile camera={camera} />
              ) : (
                <p className="rounded-xl border border-dashed border-gray-300 p-4 text-center text-[11px] text-gray-400">
                  Camera disabled.
                </p>
              )}
            </article>
          );
        })}
      </div>

      {/*
        Same as the printer form: a modal, because appending it below the grid
        meant "Edit" on the first camera opened the fields off-screen, a full
        page away from the card the operator was working on.
      */}
      <Dialog open={draft !== null} onOpenChange={(open) => { if (!open) setDraft(null); }}>
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[92vh] gap-0 overflow-hidden p-0 sm:max-w-2xl"
        >
          {draft && (
            <>
              <div className="border-b border-gray-100 px-5 py-4">
                <DialogTitle className="text-base font-bold text-[#513012]">
                  {draft.id ? 'Edit camera' : 'Add a camera'}
                </DialogTitle>
                <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">
                  {draft.id
                    ? 'Leave the password blank to keep the one already saved.'
                    : 'Snapshot cameras work with almost any model — start there if you are unsure.'}
                </p>
              </div>

              <div className="max-h-[62vh] overflow-y-auto px-5 py-4">
                <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Name</Label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Main entrance"
                className="h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Where it points</Label>
              <select
                value={draft.zone}
                onChange={(e) => setDraft({ ...draft, zone: e.target.value as CameraZone })}
                className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
              >
                {CAMERA_ZONES.map((zone) => (
                  <option key={zone.value} value={zone.value}>{zone.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-semibold text-gray-700">How do we get the picture?</Label>
              <select
                value={draft.source_type}
                onChange={(e) => {
                  const source_type = e.target.value as CameraSourceType;
                  // Only a still-image source is ever fetched by the browser, so
                  // the route falls back to the server when the source cannot
                  // use it — otherwise a stale 'direct' would follow the camera
                  // into a source where it means nothing.
                  const needsStill = CAMERA_SOURCES.find((s) => s.value === source_type)?.needsSnapshot;
                  setDraft({ ...draft, source_type, route: needsStill ? draft.route : 'server' });
                }}
                className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
              >
                {CAMERA_SOURCES.map((source) => (
                  <option key={source.value} value={source.value}>{source.label}</option>
                ))}
              </select>
              <p className="text-[11px] text-gray-500">{meta.help}</p>
            </div>

            {meta.needsSnapshot && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold text-gray-700">Who fetches the picture?</Label>
                <select
                  value={draft.route}
                  onChange={(e) => setDraft({ ...draft, route: e.target.value as CameraRoute })}
                  className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                >
                  {CAMERA_ROUTES.map((route) => (
                    <option key={route.value} value={route.value}>{route.label}</option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-500">{routeMeta.help}</p>
                {/* Which bridge fetches the frame. Blank ("Any bridge") is the
                    right answer for a one-PC outlet, so the choice only has to
                    be made where a second machine exists. */}
                {draft.route === 'bridge' && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold text-gray-700">Which bridge fetches it?</Label>
                    {activeAgents.length === 0 ? (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                        No bridge is paired at this outlet yet. Pair one under
                        <strong> Settings → Printers → Print Bridge agents</strong>, or use the
                        server route until then.
                      </p>
                    ) : (
                      <>
                        <select
                          value={draft.bridge_agent ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              bridge_agent: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                        >
                          <option value="">Any bridge at this outlet</option>
                          {activeAgents.map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.name}
                              {agent.is_online ? ' (online)' : ' (offline)'}
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-gray-500">
                          Leave it on “Any bridge” unless the outlet runs more than one — then pick
                          the machine on the same network as this camera, so a PC that cannot reach
                          it is never the one asked to fetch it.
                        </p>
                      </>
                    )}
                  </div>
                )}
                {draft.route === 'direct' && typeof window !== 'undefined' && window.location.protocol === 'https:' && (
                  <p className="text-[11px] font-semibold text-amber-700">
                    This dashboard is on https:// — a browser cannot load an http:// camera from
                    here. Boards will fall back to the server route until the camera has an https
                    address or the board is opened over http://.
                  </p>
                )}
              </div>
            )}

            {draft.source_type !== 'embed' && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold text-gray-700">
                  Camera address {draft.source_type === 'rtsp' ? '(RTSP)' : ''}
                </Label>
                <Input
                  value={draft.stream_url}
                  onChange={(e) => setDraft({ ...draft, stream_url: e.target.value })}
                  placeholder={URL_PLACEHOLDER[draft.source_type]}
                  className="h-9"
                />
              </div>
            )}

            {(meta.needsSnapshot || draft.source_type === 'mjpeg' || draft.source_type === 'hls') && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold text-gray-700">
                  Snapshot (JPEG) address {draft.source_type === 'snapshot' ? '' : '(optional)'}
                </Label>
                <Input
                  value={draft.snapshot_url}
                  onChange={(e) => setDraft({ ...draft, snapshot_url: e.target.value })}
                  placeholder={URL_PLACEHOLDER.snapshot}
                  className="h-9"
                />
                <p className="text-[11px] text-gray-500">
                  The still image the dashboard shows. Leave it empty for an MJPEG/HLS camera — the
                  stream itself is used.
                </p>
              </div>
            )}

            {draft.source_type === 'embed' && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold text-gray-700">Viewer page URL</Label>
                <Input
                  value={draft.embed_url}
                  onChange={(e) => setDraft({ ...draft, embed_url: e.target.value })}
                  placeholder={URL_PLACEHOLDER.embed}
                  className="h-9"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Username (optional)</Label>
              <Input
                value={draft.username}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                autoComplete="off"
                className="h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">
                Password {draft.id ? '(leave blank to keep)' : '(optional)'}
              </Label>
              <Input
                type="password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                autoComplete="new-password"
                className="h-9"
              />
              <p className="text-[11px] text-gray-500">
                Kept on the server only — never shown again or sent to the browser.
              </p>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-semibold text-gray-700">Note (optional)</Label>
              <Input
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="e.g. covers the cash counter"
                className="h-9"
              />
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">Show at the billing counter</p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  Adds this camera to the counter board (entrance, till).
                </p>
              </div>
              <Switch
                checked={draft.show_in_billing}
                onCheckedChange={(checked) => setDraft({ ...draft, show_in_billing: checked })}
              />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">Show on the kitchen board</p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  Useful for the pass, storage or a back door.
                </p>
              </div>
              <Switch
                checked={draft.show_in_kitchen}
                onCheckedChange={(checked) => setDraft({ ...draft, show_in_kitchen: checked })}
              />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">Active</p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  Disabled cameras are hidden from every board.
                </p>
              </div>
              <Switch
                checked={draft.is_active}
                onCheckedChange={(checked) => setDraft({ ...draft, is_active: checked })}
              />
            </div>
          </div>

              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
                  <span className="mr-auto truncate text-[11px] text-gray-500">
                    {draft.id ? `Editing “${draft.name || 'camera'}”` : 'Not saved yet'}
                  </span>
                  <Button
                    variant="outline"
                    className="text-sm"
                    onClick={() => setDraft(null)}
                    disabled={busy}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 dark:disabled:hover:bg-[#8B5A2B]"
                    onClick={submit}
                    disabled={busy || !draft.name.trim()}
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {draft.id ? 'Save camera' : 'Add camera'}
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
    </div>
  );
}
