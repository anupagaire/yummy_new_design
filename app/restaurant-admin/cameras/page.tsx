'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Cctv, Loader2, Plus, RefreshCw, Trash2, Zap,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { CameraTile } from '@/components/workspace/CameraPanel';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useRequirePermission } from '@/hooks/usePermission';
import {
  CAMERA_SOURCES, CAMERA_ZONES, checkAllCameras, checkCamera, createCamera, deleteCamera,
  fetchCameras, updateCamera, type Camera, type CameraCheckDone, type CameraSourceType,
  type CameraZone,
} from '@/lib/cctv';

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

export default function CamerasPage() {
  useRequirePermission('operationsSettings');
  const realtime = useRealtimeStream();

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = useCallback(async () => {
    try {
      setCameras(await fetchCameras());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cameras.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const meta = CAMERA_SOURCES.find((s) => s.value === (draft?.source_type ?? 'snapshot'))!;

  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: draft.name.trim(),
        zone: draft.zone,
        source_type: draft.source_type,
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
        <div className="flex items-center gap-2">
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

      {cameras.length === 0 && !draft && (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-4 text-xs text-amber-900">
          <p className="font-bold">No cameras yet</p>
          <p className="mt-1">
            Add one below with its IP address. If you are unsure which URL to use, pick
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
                  {camera.last_error && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-700">{camera.last_error}</p>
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

      {draft ? (
        <div className="rounded-2xl border border-[#513012]/20 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-[#513012]">
            {draft.id ? 'Edit camera' : 'Add a camera'}
          </h2>

          <div className="mt-3 grid gap-4 sm:grid-cols-2">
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
                  setDraft({ ...draft, source_type });
                }}
                className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
              >
                {CAMERA_SOURCES.map((source) => (
                  <option key={source.value} value={source.value}>{source.label}</option>
                ))}
              </select>
              <p className="text-[11px] text-gray-500">{meta.help}</p>
            </div>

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

          <div className="mt-4 flex items-center gap-2">
          <Button
  className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 disabled:hover:bg-[#513012] dark:disabled:hover:bg-[#8B5A2B]"
  onClick={submit}
  disabled={busy || !draft.name.trim()}
>
  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
  {draft.id ? 'Save camera' : 'Add camera'}
</Button>
            <Button variant="outline" className="text-sm" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          className="text-sm"
          onClick={() => setDraft({ ...EMPTY_DRAFT })}
        >
          <Plus className="h-4 w-4" /> Add a camera
        </Button>
      )}
    </div>
  );
}
