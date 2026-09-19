'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCircle2, HandPlatter, Loader2 } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import {
  acknowledgeWaiterCall,
  fetchWaiterCalls,
  responderLabel,
  waitingLabel,
  type WaiterCall,
  type WaiterCallBoard,
} from '@/lib/waiterCalls';

/**
 * The shared waiter-call queue.
 *
 * Why this exists: a waiter call used to be a notification on every dashboard
 * with no way to claim it. Two staff members walked to the same table — or
 * nobody did, because each assumed someone else had it. Here every open call
 * carries a "Got it — going" button, the first press wins, and the presses that
 * lost say who is already going instead of silently disappearing.
 *
 * The panel keeps its own poll running because the realtime stream is merely
 * best-effort: if Redis is down, the boards still converge within a few seconds.
 */

const POLL_MS = 20_000;
/** How long an "already handled by X" line stays on screen. */
const ANSWERED_VISIBLE_MS = 60_000;

export default function WaiterCallsPanel({ compact = false }: { compact?: boolean }) {
  const [board, setBoard] = useState<WaiterCallBoard | null>(null);
  const [answered, setAnswered] = useState<WaiterCall[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const realtime = useRealtimeStream();

  const load = useCallback(async () => {
    try {
      const data = await fetchWaiterCalls();
      setBoard(data);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load waiter calls.');
    }
  }, []);

  useEffect(() => {
    void load();
    const poll = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(poll);
  }, [load]);

  // Keep the "waiting N min" line honest without refetching.
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(tick);
  }, []);

  // Something happened (a call arrived, or somebody else took one): re-read.
  // Both events are handled the same way on purpose — the server is the only
  // authority on who owns a call.
  useEffect(() => {
    if (!realtime) return;
    const created = realtime.subscribe('waiter_call_created', () => void load());
    const updated = realtime.subscribe('waiter_call_updated', () => void load());
    return () => {
      created();
      updated();
    };
  }, [realtime, load]);

  // Expire the local "someone is going" lines so the panel does not keep a
  // claim on screen forever after the fact.
  useEffect(() => {
    if (answered.length === 0) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - ANSWERED_VISIBLE_MS;
      setAnswered((prev) =>
        prev.filter((c) => {
          const at = c.acknowledged_at ? new Date(c.acknowledged_at).getTime() : 0;
          return at >= cutoff;
        }),
      );
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [answered.length]);

  const take = useCallback(
    async (call: WaiterCall) => {
      setBusyId(call.id);
      setError('');
      setNotice('');
      try {
        const result = await acknowledgeWaiterCall(call.id);
        if (result.claimed) {
          setNotice(`You are on your way to ${call.place_label}.`);
          setAnswered((prev) => [
            { ...(result.call ?? call), acknowledged_at: new Date().toISOString() },
            ...prev,
          ]);
        } else {
          // Somebody else got there first — this is the "already done" case.
          setNotice(result.detail || `${responderLabel(call)} is already on the way.`);
          setAnswered((prev) => [
            { ...(result.call ?? call), acknowledged_at: new Date().toISOString() },
            ...prev,
          ]);
        }
        void load();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not take this call.');
      } finally {
        setBusyId(null);
      }
    },
    [load],
  );

  const open = board?.open ?? [];
  // Recently answered server-side, plus anything answered on this screen before
  // the next poll lands: both mean "already handled by X".
  const going: WaiterCall[] = [
    ...answered,
    ...(board?.answered ?? []).filter(
      (c) => !answered.some((a) => a.public_id === c.public_id),
    ),
  ];

  if (open.length === 0 && going.length === 0 && !notice && !error) return null;

  return (
    <section
      className={`rounded-2xl border border-accent/30 bg-accent/[0.06] ${
        compact ? 'p-3' : 'p-4'
      }`}
      aria-label="Waiter calls"
    >
      <header className="flex flex-wrap items-center gap-2">
        <BellRing className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-accent`} />
        <h2 className={`font-bold text-primary ${compact ? 'text-sm' : 'text-base'}`}>
          Waiter calls
        </h2>
        {open.length > 0 && (
          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
            {open.length} waiting
          </span>
        )}
        <span className="ml-auto text-[11px] font-medium text-primary/50">
          One person takes it — everybody else sees who.
        </span>
      </header>

      {notice && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {notice}
        </p>
      )}
      {error && <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>}

      {open.length > 0 && (
        <ul className="mt-3 space-y-2">
          {open.map((call) => (
            <li
              key={call.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/25 bg-white px-3 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-primary">{call.place_label}</span>
                  <span className="rounded-full bg-primary/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary/60">
                    {call.source === 'kitchen' ? 'Kitchen' : 'Guest'}
                  </span>
                  <span className="text-[11px] font-medium text-primary/50">
                    {waitingLabel(call, now)}
                  </span>
                </span>
                {/* A guest call is already described by its place label; the
                    message only adds something for staff-raised calls. */}
                {call.source !== 'customer' && call.message && (
                  <span className="mt-0.5 block text-xs text-primary/60">{call.message}</span>
                )}
              </span>

              <button
                type="button"
                onClick={() => void take(call)}
                disabled={busyId === call.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent/90 disabled:opacity-50"
              >
                {busyId === call.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <HandPlatter className="h-3.5 w-3.5" />
                )}
                Got it — going
              </button>
            </li>
          ))}
        </ul>
      )}

      {going.length > 0 && (
        <div className="mt-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-primary/40">
            Already handled
          </p>
          <ul className="mt-1 space-y-1">
            {going.slice(0, 4).map((call) => (
              <li
                key={`going-${call.public_id}`}
                className="flex items-center gap-2 text-xs font-semibold text-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {responderLabel(call)} is going to {call.place_label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
