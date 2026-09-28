'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  AlarmClock,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ChevronRight,
  HandPlatter,
  RefreshCw,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import {
  acceptOrder,
  claimOrder,
  setOrderStatus,
  statusMeta,
  type WorkflowOrder,
} from '@/lib/orderWorkflow';
import {
  alertOrderIdOf,
  callAgeLabel,
  readStoredAlert,
  writeStoredAlert,
  type KitchenAlert,
} from '@/lib/waiterGlanceAlert';

/**
 * Glance mode — the waiter board collapsed to a single order.
 *
 * The board (`WaiterBoard`) is four columns and a dozen controls per card, which
 * is right at the pass on a tablet and useless on a phone held while walking or
 * on a watch-sized screen. This view shows exactly one order, one primary action
 * and a Next control, with everything sized for a thumb.
 *
 * It reuses the board's own data and mutations — `useWorkspaceOrders` (same SSE
 * + poll freshness) and the `claimOrder` / `acceptOrder` / `setOrderStatus`
 * calls — so it can never drift from what the full board does.
 */

const TERMINAL = new Set(['delivered', 'cancelled', 'abandoned']);
const DEFAULT_PREP_MINUTES = 15;
const MAX_ITEMS_SHOWN = 3;

function locationLabel(order: WorkflowOrder): string {
  if (order.table_number) return `Table ${order.table_number}`;
  if (order.room_number) return `Room ${order.room_number}`;
  return 'Takeaway';
}

/** Compact "waiting" age, e.g. "just now", "7m", "1h 20m". */
function waitingLabel(order: WorkflowOrder): string {
  const diff = Math.max(0, Date.now() - new Date(order.created_on).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function itemName(order: WorkflowOrder, index: number): string {
  const item = order.items[index];
  return item.display_name || item.custom_name || item.menu?.name || `Item #${item.id}`;
}

interface PrimaryAction {
  key: string;
  label: string;
  /** Tailwind classes for the button background. */
  tone: string;
  icon: ReactNode;
  run: () => Promise<unknown>;
}

/**
 * The single action offered for an order.
 *
 * Priority mirrors the board's `DispatchBar`, minus everything a waiter does not
 * press on the floor while carrying food:
 *   ready        → serve (the job)
 *   unassigned   → claim (waiter-only; the API hard-gates it)
 *   new/confirmed→ start (a waiter may run the kitchen line when it is stuck)
 *   preparing    → nothing to do but wait
 */
function primaryAction(order: WorkflowOrder, canClaim: boolean): PrimaryAction | null {
  if (TERMINAL.has(order.status)) return null;

  if (order.status === 'ready') {
    return {
      key: 'serve',
      label: 'Mark served',
      tone: 'bg-emerald-500 text-white hover:bg-emerald-400',
      icon: <HandPlatter className="h-5 w-5" />,
      run: () => setOrderStatus(order.id, 'delivered'),
    };
  }

  if (canClaim && !order.assigned_waiter) {
    return {
      key: 'claim',
      label: 'Claim order',
      tone: 'bg-sky-500 text-white hover:bg-sky-400',
      icon: <UserPlus className="h-5 w-5" />,
      run: () => claimOrder(order.id),
    };
  }

  if (order.status === 'pending' || order.status === 'confirmed') {
    return {
      key: 'accept',
      label: 'Start',
      tone: 'bg-amber-500 text-white hover:bg-amber-400',
      icon: <AlarmClock className="h-5 w-5" />,
      run: () => acceptOrder(order.id, DEFAULT_PREP_MINUTES),
    };
  }

  return null;
}

/**
 * What a waiter should look at first: ready to serve, then claimable, then new,
 * then merely being prepared. Oldest first inside each bucket.
 */
function rank(order: WorkflowOrder): number {
  if (order.status === 'ready') return 0;
  if (!order.assigned_waiter) return 1;
  if (order.status === 'pending' || order.status === 'confirmed') return 2;
  return 3;
}

export default function WaiterGlance() {
  const { currentUser } = useAuth();
  const isWaiter = (currentUser?.role ?? '').toLowerCase() === 'waiter';
  // Only a dedicated waiter may claim — the API rejects it for covering roles,
  // so the button is not offered to them.
  const canClaim = isWaiter;

  const mine = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    assignedToMe: true,
    active: true,
  });
  const unassigned = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    unassigned: true,
    active: true,
  });
  const { reload: reloadMine } = mine;
  const { reload: reloadUnassigned } = unassigned;

  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  // A kitchen call sticks until the waiter dismisses it or handles that order —
  // unlike the full board, which drops the message after 12s. On a glance screen
  // the waiter may not be looking at the moment it arrives.
  const [kitchenAlert, setKitchenAlert] = useState<KitchenAlert | null>(null);
  const realtime = useRealtimeStream();
  // Buzz once per call: the same signal can arrive on more than one event.
  const lastAlertRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  // Read by `run` without re-subscribing, to retire a call for the order it
  // handled.
  const alertRef = useRef<KitchenAlert | null>(null);
  useEffect(() => {
    alertRef.current = kitchenAlert;
  }, [kitchenAlert]);

  // Restore a call that was on screen before the page reloaded (a waiter hitting
  // refresh, a watch browser evicting the tab). Stale calls are filtered out by
  // `readStoredAlert`, so an order finished hours ago never reappears.
  useEffect(() => {
    if (!isWaiter) return;
    const stored = readStoredAlert();
    if (stored) setKitchenAlert(stored);
  }, [isWaiter]);

  const dismissAlert = useCallback(() => {
    setKitchenAlert(null);
    writeStoredAlert(null);
  }, []);

  // Re-render on a slow tick so "called 3m ago" stays true while the banner sits
  // on screen, and refresh immediately when the call arrives or is restored.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!kitchenAlert) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [kitchenAlert]);

  const queue = useMemo(() => {
    const seen = new Set<number>();
    const combined: WorkflowOrder[] = [];
    for (const order of [...mine.orders, ...unassigned.orders]) {
      if (seen.has(order.id) || TERMINAL.has(order.status)) continue;
      seen.add(order.id);
      combined.push(order);
    }
    return combined.sort((a, b) => {
      const byRank = rank(a) - rank(b);
      if (byRank !== 0) return byRank;
      return new Date(a.created_on).getTime() - new Date(b.created_on).getTime();
    });
  }, [mine.orders, unassigned.orders]);

  const loading = mine.loading || unassigned.loading;
  const index = queue.length ? Math.min(cursor, queue.length - 1) : 0;
  const current = queue[index];
  const action = current ? primaryAction(current, canClaim) : null;
  const currentId = current ? current.id : null;

  const reload = useCallback(async () => {
    await Promise.all([reloadMine(true), reloadUnassigned(true)]);
  }, [reloadMine, reloadUnassigned]);

  const run = useCallback(
    async (key: string, fn: () => Promise<unknown>, orderId: number | null) => {
      setBusy(key);
      setError('');
      try {
        await fn();
        // Handling the order the kitchen called about retires that call.
        if (orderId != null && alertRef.current?.orderId === orderId) dismissAlert();
        await reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Action failed.');
      } finally {
        setBusy(null);
      }
    },
    [dismissAlert, reload],
  );

  const goNext = useCallback(() => {
    setCursor((c) => (queue.length ? (c + 1) % queue.length : 0));
  }, [queue.length]);

  const goPrev = useCallback(() => {
    setCursor((c) => (queue.length ? (c - 1 + queue.length) % queue.length : 0));
  }, [queue.length]);

  // Keyboard: ← / → cycle, Enter runs the primary action. On a glance screen the
  // whole point is acting without aiming at a small control.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key === 'Enter' && action && busy === null) {
        event.preventDefault();
        run(action.key, action.run, currentId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [action, busy, currentId, goNext, goPrev, run]);

  /**
   * Raise the kitchen-call alert: banner + an incoming-call style buzz.
   *
   * `navigator.vibrate` is unsupported on iOS Safari (and desktop), where the
   * banner and its pulse are the only signal — the buzz is never relied upon to
   * work.
   */
  const raiseAlert = useCallback((next: Omit<KitchenAlert, 'at'>) => {
    const now = Date.now();
    const repeat = lastAlertRef.current.key === next.key && now - lastAlertRef.current.at < 10000;
    lastAlertRef.current = { key: next.key, at: now };
    const alert: KitchenAlert = { ...next, at: now };
    setKitchenAlert(alert);
    // Written here (rather than in an effect) so a reload straight after the call
    // still finds it; dismiss/`run` are the only other writers.
    writeStoredAlert(alert);
    if (repeat) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([180, 90, 180, 90, 320]);
    }
  }, []);

  // The kitchen's calls to the floor, on whichever signal it sends:
  //   waiter_called — the kitchen pressed "Call waiter" on a specific order
  //   order_ready   — the kitchen marked food ready (the waiter's cue to serve)
  // Only a dedicated waiter is the target — a covering counter sees these in its
  // own notification list, matching the full board.
  useEffect(() => {
    if (!realtime || !isWaiter) return;
    type CallPayload = { message?: string; order_id?: number; id?: number };

    const unsubscribeCalled = realtime.subscribe<CallPayload>('waiter_called', (data) => {
      const orderId = alertOrderIdOf(data);
      raiseAlert({
        // Keyed per order, not per event: an order the kitchen both marks ready
        // and calls a waiter on buzzes once, and the banner just takes the more
        // specific message.
        key: `order:${orderId ?? 'any'}`,
        message:
          data?.message ||
          (orderId ? `Order #${orderId} is ready to be served.` : 'The kitchen is calling you.'),
        orderId,
      });
    });

    const unsubscribeReady = realtime.subscribe<CallPayload>('order_ready', (data) => {
      const orderId = alertOrderIdOf(data);
      raiseAlert({
        key: `order:${orderId ?? 'any'}`,
        message: orderId
          ? `Order #${orderId} is ready — go serve it.`
          : 'An order is ready to serve.',
        orderId,
      });
    });

    return () => {
      unsubscribeCalled();
      unsubscribeReady();
    };
  }, [isWaiter, raiseAlert, realtime]);

  /** Jump the cursor to the order a call is about, when it is on the screen. */
  const focusOrder = useCallback(
    (orderId: number) => {
      const i = queue.findIndex((order) => order.id === orderId);
      if (i >= 0) setCursor(i);
    },
    [queue],
  );

  const alertOrderId = kitchenAlert?.orderId ?? null;
  const meta = current ? statusMeta(current.status) : null;
  const extraItems = current ? Math.max(0, current.items.length - MAX_ITEMS_SHOWN) : 0;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#0B1220] text-white">
      <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <Link
          href="/waiter"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white/60 transition hover:bg-white/10 hover:text-white"
          title="Back to the full waiter board"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Board
        </Link>
        <span className="text-[11px] font-bold tracking-widest uppercase text-white/45">Glance</span>
        <button
          type="button"
          onClick={() => reload()}
          disabled={loading}
          aria-label="Refresh"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {kitchenAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className="mx-3 mb-2 flex items-start gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2"
        >
          <BellRing className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-amber-300" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-amber-100">{kitchenAlert.message}</p>
            {/* `aria-live="off"` keeps the 30s tick out of the assertive region:
                the call is announced once, not re-read as the age changes. */}
            <p
              aria-live="off"
              className="mt-0.5 text-[10px] font-semibold tracking-wide text-amber-200/70 uppercase"
            >
              {callAgeLabel(kitchenAlert.at, now)}
            </p>
            {alertOrderId != null && (
              <button
                type="button"
                onClick={() => focusOrder(alertOrderId)}
                className="mt-1 text-[11px] font-semibold text-amber-200 underline underline-offset-2 hover:text-amber-100"
              >
                Show order #{alertOrderId}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={dismissAlert}
            aria-label="Dismiss kitchen call"
            className="shrink-0 rounded-lg p-1 text-amber-200/70 transition hover:bg-white/10 hover:text-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mx-3 mb-2 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
          {error}
        </p>
      )}

      {loading && !current ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-white/70" />
        </div>
      ) : !current ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-400" />
          <p className="text-base font-bold">All clear</p>
          <p className="text-xs text-white/50">No order needs you right now.</p>
        </div>
      ) : (
        <>
          <main className="flex flex-1 flex-col gap-3 px-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-white/45">
                {index + 1} / {queue.length}
              </span>
              {meta && (
                <span
                  className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                  style={{ background: meta.bg, color: meta.color }}
                >
                  {meta.label}
                </span>
              )}
            </div>

            <div>
              <h1 className="text-3xl leading-none font-extrabold tracking-tight">{locationLabel(current)}</h1>
              <p className="mt-1 text-xs font-semibold text-white/50">
                #{current.id} · waiting {waitingLabel(current)}
                {current.customer_name ? ` · ${current.customer_name}` : ''}
              </p>
            </div>

            <ul className="space-y-1.5 rounded-2xl bg-white/[0.06] px-3 py-2.5">
              {current.items.slice(0, MAX_ITEMS_SHOWN).map((item, i) => (
                <li key={item.id} className="flex items-start gap-2 text-sm">
                  <span className="min-w-5 font-extrabold text-amber-300">{item.quantity}×</span>
                  <span className="min-w-0 flex-1 break-words">{itemName(current, i)}</span>
                </li>
              ))}
              {extraItems > 0 && (
                <li className="pl-7 text-xs font-semibold text-white/45">+{extraItems} more</li>
              )}
            </ul>

            {current.notes ? (
              <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-xs text-amber-200">Note: {current.notes}</p>
            ) : null}
          </main>

          <div className="mt-3 space-y-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {action ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => run(action.key, action.run, currentId)}
                className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-extrabold shadow-lg transition disabled:opacity-50 ${action.tone}`}
              >
                {action.icon}
                {busy === action.key ? 'Saving…' : action.label}
              </button>
            ) : (
              <div className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.06] text-sm font-semibold text-white/50">
                <Utensils className="h-4 w-4" />
                In the kitchen — nothing to do yet
              </div>
            )}

            <button
              type="button"
              onClick={goNext}
              disabled={queue.length < 2}
              className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/15 text-sm font-bold text-white/80 transition hover:bg-white/10 disabled:opacity-40"
            >
              Next order
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
