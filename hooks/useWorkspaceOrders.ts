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

/**
 * Convert a UI date scope into inclusive local `YYYY-MM-DD` bounds.
 *
 * Boards default to "today" so an order from last week can never sit in the
 * kitchen queue looking like current work.
 */
export function dateScopeRange(scope: DateScope): { from?: string; to?: string } {
  const iso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const today = new Date();
  if (scope === 'all') return {};
  if (scope === 'today') return { from: iso(today), to: iso(today) };
  if (scope === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    return { from: iso(y), to: iso(y) };
  }
  const start = new Date(today);
  start.setDate(start.getDate() - 6);
  return { from: iso(start), to: iso(today) };
}

interface UseWorkspaceOrdersOptions {
  /** Comma-separated statuses to fetch (server-side filter). */
  status?: string;
  /** Waiter board: only fetch orders assigned to the current user. */
  assignedToMe?: boolean;
  /** Safety-net polling interval. SSE handles the real-time path. */
  pollMs?: number;
  pageSize?: number;
  /** Initial date scope for the board (default: today). */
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
  pollMs = 15000,
  pageSize = 50,
  dateScope: initialDateScope = 'today',
}: UseWorkspaceOrdersOptions = {}) {
  const [orders, setOrders] = useState<WorkflowOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateScope, setDateScope] = useState<DateScope>(initialDateScope);
  const inFlight = useRef(false);

  const realtime = useRealtimeStream();

  const load = useCallback(
    async (silent = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (!silent) setLoading(true);
      try {
        const { from, to } = dateScopeRange(dateScope);
        const next = await fetchAdminOrders({
          status,
          assignedToMe,
          pageSize,
          dateFrom: from,
          dateTo: to,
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
    [status, assignedToMe, pageSize, dateScope],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // Real-time: any order event refetches this board immediately.
  useEffect(() => {
    if (!realtime) return;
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
  }, [realtime, load]);

  // Fallback refresh: slow poll + focus/visibility.
  useEffect(() => {
    const interval = window.setInterval(() => load(true), pollMs);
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
  }, [load, pollMs]);

  return { orders, setOrders, loading, error, reload: load, dateScope, setDateScope };
}
