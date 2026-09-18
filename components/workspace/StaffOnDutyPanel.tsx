'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, ChefHat, HandPlatter, ReceiptText, Send, UserRound } from 'lucide-react';

import CoverageBanner from '@/components/workspace/CoverageBanner';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useCoverage } from '@/hooks/useCoverage';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import { dispatchOrdersBulk, fetchPresence, type PresenceUser, type WorkflowOrder } from '@/lib/orderWorkflow';
import { WORKSPACE_GROUP } from '@/lib/roles';

const ROLE_ICON: Record<string, typeof ChefHat> = {
  kitchen: ChefHat,
  waiter: HandPlatter,
  billing: ReceiptText,
};

function minutesAgo(iso?: string | null): string {
  if (!iso) return 'never';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

/**
 * Who is on duty, per role, with the two hand-off actions that matter:
 * "notify everyone in this role" and "push these waiting orders to that role".
 *
 * This is the panel the counter/owner uses when the kitchen staff have no device
 * logged in: it shows the truth (nobody online) and gives a one-tap way to push
 * the work to them anyway — the notification waits for them in the app.
 */
export default function StaffOnDutyPanel({ orders }: { orders?: WorkflowOrder[] }) {
  const { coverage, duty, reload } = useCoverage();
  const realtime = useRealtimeStream();
  const connected = realtime?.connected ?? false;
  // The panel can own its queue (any board can drop it in) or use the caller's
  // for the bulk "send the waiting orders to this role" actions. When the
  // caller passes one, this hook must not fetch it a second time — the billing
  // console used to pull the exact same `/admin/orders/?active=1` list twice
  // every few seconds.
  const { orders: fetchedOrders } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready,delivered',
    active: true,
    pageSize: 100,
    enabled: !orders,
  });
  const openOrdersList = orders ?? fetchedOrders;
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const presence = await fetchPresence();
      setUsers(presence.users ?? []);
    } catch {
      setUsers([]);
    }
  }, []);

  // `presence_changed` arrives over SSE (who came on/off duty), so this list no
  // longer depends on a fast poll. The interval is a safety net, backs off
  // while the stream is live, and pauses entirely on a hidden tab.
  useEffect(() => {
    loadUsers();
    const intervalMs = connected ? 180_000 : 60_000;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadUsers();
    }, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') loadUsers();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadUsers, connected]);

  // Somebody coming on or off duty refreshes the member list immediately.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe('presence_changed', () => loadUsers());
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, loadUsers]);

  const openOrders = openOrdersList.filter(
    (order) => !['delivered', 'cancelled', 'abandoned'].includes(order.status),
  );
  const pendingKitchen = openOrders.filter(
    (order) => order.status === 'pending' || order.status === 'confirmed',
  );
  const readyToServe = openOrders.filter((order) => order.status === 'ready');
  const toBill = openOrdersList.filter(
    (order) => order.status === 'delivered' && !order.is_billed,
  );

  const pushAll = async (target: 'kitchen' | 'waiter', ids: number[]) => {
    if (ids.length === 0) return;
    setBusy(`push-${target}`);
    setError('');
    setNotice('');
    try {
      const result = await dispatchOrdersBulk({ ids, target });
      setNotice(
        `Sent ${result.dispatched} order(s) to ${target} · ${result.notified} notification(s).`,
      );
      if (result.errors.length) {
        setError(`${result.errors.length} order(s) could not be sent.`);
      }
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dispatch the orders.');
    } finally {
      setBusy(null);
    }
  };

  // `coverage.roles` is keyed by *role name* ("Kitchen", "Billing Counter"), not
  // by duty key — reading `counts['kitchen']` returned `undefined` for every
  // role, which is why this panel always showed "offline" and "no device" next
  // to a banner saying the role was on duty.
  const counts = coverage?.roles ?? {};

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(['kitchen', 'waiter', 'billing'] as const).map((key) => {
        const Icon = ROLE_ICON[key];
        const state = duty(key);
        const role = counts[WORKSPACE_GROUP[key]];
        const online = role?.online ?? 0;
        const members = users.filter((user) =>
          user.roles.includes(WORKSPACE_GROUP[key]),
        );
        return (
          <div
            key={key}
            className="rounded-2xl border border-primary/10 bg-white p-3 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
                <Icon className="h-4 w-4" />
                {WORKSPACE_GROUP[key]}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    online > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {online > 0 ? `${online} online` : 'offline'}
                </span>
                {!role?.has_device && (
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700">
                    no device
                  </span>
                )}
              </h3>

              {key === 'kitchen' && pendingKitchen.length > 0 && (
                <button
                  type="button"
                  disabled={busy === 'push-kitchen'}
                  onClick={() => pushAll('kitchen', pendingKitchen.map((o) => o.id))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 px-3 py-2 text-xs font-bold text-primary/70 transition hover:bg-primary/5 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {busy === 'push-kitchen'
                    ? 'Sending…'
                    : `Send ${pendingKitchen.length} waiting to kitchen`}
                </button>
              )}
              {key === 'waiter' && readyToServe.length > 0 && (
                <button
                  type="button"
                  disabled={busy === 'push-waiter'}
                  onClick={() => pushAll('waiter', readyToServe.map((o) => o.id))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 px-3 py-2 text-xs font-bold text-primary/70 transition hover:bg-primary/5 disabled:opacity-50"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {busy === 'push-waiter'
                    ? 'Sending…'
                    : `Ask waiters for ${readyToServe.length} ready`}
                </button>
              )}
              {key === 'billing' && toBill.length > 0 && (
                <span className="text-[11px] font-semibold text-primary/50">
                  {toBill.length} order(s) waiting to be billed
                </span>
              )}
            </div>

            <div className="mt-2">
              <CoverageBanner duty={key} state={state} coverage={coverage} compact />
            </div>

            {members.length === 0 ? (
              <p className="text-[11px] text-primary/50">
                Nobody logged in for this role.
              </p>
            ) : (
              <ul className="mt-1 space-y-1">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-primary/[0.03] px-2.5 py-1.5"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-primary">
                      <UserRound className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{member.name}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-primary/50">
                      {member.active_orders} active · seen {minutesAgo(member.last_seen_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {(notice || error) && (
        <p
          className={`text-xs font-semibold sm:col-span-2 lg:col-span-3 ${
            error ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {error || notice}
        </p>
      )}
    </section>
  );
}
