'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchAdminOrders, type WorkflowOrder } from '@/lib/orderWorkflow';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';

const ORDER_EVENTS = [
  'order_created',
  'order_updated',
  'order_assigned',
  'order_accepted',
  'order_ready',
  'waiter_called',
  'order_cancelled',
  'order_served',
];

export type DateScope = 'today' | 'yesterday' | '7d' | 'all';

interface UseWorkspaceOrdersOptions {
  /** Comma-separated statuses to fetch (server-side filter). */
  status?: string;
  /** Waiter board: only fetch orders assigned to the current user. */
  assignedToMe?: boolean;
  /** Waiter board: only fetch orders with no waiter yet (claimable queue). */
  unassigned?: boolean;
  /**
   * Live work queue: open + unbilled orders, **never date-bounded**.
   *
   * A work item that still needs action must not be hidden by a calendar filter
   * — that was the reported "admin shows a pending order, boards show none"
   * bug. The stale-order sweep bounds this list instead.
   */
  active?: boolean;
  /** Only billed orders (billing history tab). */
  isBilled?: boolean;
  /** Safety-net polling interval. SSE handles the real-time path. */
  pollMs?: number;
  pageSize?: number;
  /**
   * Set to false when the caller supplies its own order list (e.g. a parent
   * board passes `orders` into the duty panel). The hook then fetches nothing,
   * so the same queue is not pulled twice from the API.
   */
  enabled?: boolean;
  /**
   * Initial date scope for history views (default: today). Ignored when
   * `active` is set, because the live queue is never date-bounded.
   */
  dateScope?: DateScope;
}

/**
 * Loads orders for a workspace board and keeps them fresh:
 * SSE events trigger an immediate silent refetch, with a slow poll and
 * focus/visibility refetches as a fallback when the stream is unavailable.
 */
export function useWorkspaceOrders({
  status,
  assignedToMe = false,
  unassigned = false,
  active = false,
  isBilled,
  pollMs = 15000,
  pageSize = 100,
  enabled = true,
  dateScope: initialDateScope = 'today',
}: UseWorkspaceOrdersOptions = {}) {
  const [orders, setOrders] = useState<WorkflowOrder[]>([]);
  // A disabled hook is never "loading" — its consumer already has the data.
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const [dateScope, setDateScope] = useState<DateScope>(initialDateScope);
  const inFlight = useRef(false);

  const realtime = useRealtimeStream();
  const connected = realtime?.connected ?? false;

  const load = useCallback(
    async (silent = false) => {
      if (!enabled || inFlight.current) return;
      inFlight.current = true;
      if (!silent) setLoading(true);
      try {
        const next = await fetchAdminOrders({
          status,
          assignedToMe,
          unassigned,
          active,
          isBilled,
          pageSize,
          // The live queue ignores the date scope entirely; only history views
          // pass a window (and the server resolves it with the app timezone).
          dateScope: active ? undefined : dateScope,
        });
        setOrders(next);
        setError('');
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Could not load orders.');
        }
      } finally {
        inFlight.current = false;
        setLoading(false);
      }
    },
    [enabled, status, assignedToMe, unassigned, active, isBilled, pageSize, dateScope],
  );

  useEffect(() => {
    if (!enabled) return;
    load(false);
  }, [enabled, load]);

  // Real-time: any order event refetches this board immediately.
  useEffect(() => {
    if (!enabled || !realtime) return;
    const unsubs = ORDER_EVENTS.map((event) =>
      realtime.subscribe(event, () => load(true)),
    );
    return () => {
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          /* noop */
        }
      });
    };
  }, [enabled, realtime, load]);

  // Fallback refresh: slow poll + focus/visibility.
  //
  // SSE is the fast path, so while the stream is live the poll only has to
  // catch a *dropped* event — it backs off (a counter screen otherwise fired a
  // full list fetch every 15 s all day long). A hidden tab is not polled at
  // all, and the focus/visibility handlers refetch the moment somebody looks at
  // the board again, so nothing is ever stale on screen.
  useEffect(() => {
    if (!enabled) return;
    const intervalMs = connected ? Math.max(pollMs * 3, 45_000) : pollMs;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load(true);
    }, intervalMs);
    const onFocus = () => load(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load(true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, load, pollMs, connected]);

  return { orders, setOrders, loading, error, reload: load, dateScope, setDateScope };
}
