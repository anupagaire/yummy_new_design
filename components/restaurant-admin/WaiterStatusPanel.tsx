'use client';

import { useCallback, useEffect, useState } from 'react';
import { Users, RefreshCw } from 'lucide-react';

import { fetchPresence, type PresenceResponse } from '@/lib/orderWorkflow';

const REFRESH_MS = 30000;

/**
 * Compact "who is on the floor" strip for the admin orders page.
 *
 * Shows how many waiters (and kitchen staff) are currently logged in and each
 * waiter's active order count — the same numbers the auto-assignment balancer
 * uses to pick the least-busy waiter.
 */
export default function WaiterStatusPanel() {
  const [presence, setPresence] = useState<PresenceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setPresence(await fetchPresence('waiter'));
    } catch {
      // Presence is informational — a failure must never disturb the page.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(load, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const users = presence?.users ?? [];
  const onlineCount = users.length;

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/5">
            <Users className="h-4 w-4 text-primary/70" />
          </span>
          <div>
            <p className="text-sm font-bold text-secondary">Waiters on duty</p>
            <p className="text-[11px] text-secondary/70">
              {loading
                ? 'Checking…'
                : onlineCount === 0
                  ? 'Nobody is logged in — new orders stay unassigned.'
                  : `${onlineCount} logged in · fewest active orders gets the next order`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-secondary/60 transition hover:bg-gray-50"
          aria-label="Refresh waiters"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {users.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {users.map((waiter) => (
            <li
              key={waiter.id}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
              title={`${waiter.name} · ${waiter.active_orders} active order(s)`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {waiter.name}
              <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] text-emerald-700">
                {waiter.active_orders} active
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
