'use client';

import { useMemo, useState } from 'react';
import { AlarmClock, ChefHat, CheckCircle2, Bell } from 'lucide-react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import OrderCard from '@/components/workspace/OrderCard';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import {
  acceptOrder,
  callWaiter,
  setOrderStatus,
  type WorkflowOrder,
} from '@/lib/orderWorkflow';

const QUICK_MINUTES = [5, 10, 15, 20, 30];

function EmptyColumn({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-primary/15 p-6 text-center text-sm text-primary/40">
      {label}
    </div>
  );
}

function AcceptPanel({
  order,
  busy,
  onAccept,
}: {
  order: WorkflowOrder;
  busy: boolean;
  onAccept: (minutes: number) => void;
}) {
  const [minutes, setMinutes] = useState<number>(15);

  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMinutes(m)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
              minutes === m
                ? 'bg-accent text-white'
                : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
            }`}
          >
            {m}m
          </button>
        ))}
        <input
          type="number"
          min={1}
          max={600}
          value={minutes}
          onChange={(e) => setMinutes(Math.max(1, Number(e.target.value) || 1))}
          className="w-16 rounded-lg border border-primary/15 px-2 py-1.5 text-xs font-semibold text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          aria-label="Preparation time in minutes"
        />
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => onAccept(minutes)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent/90 disabled:opacity-50"
      >
        <AlarmClock className="h-3.5 w-3.5" />
        {busy ? 'Accepting…' : 'Accept & start'}
      </button>
    </div>
  );
}

export default function KitchenPage() {
  // Live work queue — open orders only, with **no date filter** so an order that
  // is still pending can never be hidden from the kitchen at midnight.
  const { orders, loading, error, reload } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    active: true,
  });
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const highlightId = useHighlightedOrder(!loading);

  const columns = useMemo(
    () => ({
      incoming: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
      preparing: orders.filter((o) => o.status === 'preparing'),
      ready: orders.filter((o) => o.status === 'ready'),
    }),
    [orders],
  );

  const run = async (order: WorkflowOrder, fn: () => Promise<unknown>) => {
    setBusyId(order.id);
    setActionError('');
    try {
      await fn();
      await reload(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RoleGuard allow={['kitchen']}>
      <WorkspaceShell
        role="kitchen"
        title="Kitchen Display"
        subtitle="Accept orders with a prep time, then mark them ready."
        onRefresh={() => reload(false)}
      >
        {(error || actionError) && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {actionError || error}
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-primary/40">
            Live queue · all open orders
          </span>
          <span className="text-[11px] font-semibold text-primary/40">
            Showing {orders.length} order{orders.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="grid gap-3 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary/60">
                <Bell className="h-4 w-4" /> Incoming
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary/70">
                  {columns.incoming.length}
                </span>
              </h2>
              {columns.incoming.length === 0 ? (
                <EmptyColumn label="No new orders" />
              ) : (
                columns.incoming.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    highlight
                    pulse={order.id === highlightId}
                  >
                    <AcceptPanel
                      order={order}
                      busy={busyId === order.id}
                      onAccept={(minutes) =>
                        run(order, () => acceptOrder(order.id, minutes))
                      }
                    />
                  </OrderCard>
                ))
              )}
            </section>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary/60">
                <ChefHat className="h-4 w-4" /> Preparing
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary/70">
                  {columns.preparing.length}
                </span>
              </h2>
              {columns.preparing.length === 0 ? (
                <EmptyColumn label="Nothing cooking" />
              ) : (
                columns.preparing.map((order) => (
                  <OrderCard key={order.id} order={order} pulse={order.id === highlightId}>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => run(order, () => setOrderStatus(order.id, 'ready'))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark ready
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => run(order, () => callWaiter(order.id))}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 px-3 py-2 text-xs font-semibold text-primary/70 transition hover:bg-primary/5 disabled:opacity-50"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Call waiter
                    </button>
                  </OrderCard>
                ))
              )}
            </section>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary/60">
                <AlarmClock className="h-4 w-4" /> Ready to serve
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary/70">
                  {columns.ready.length}
                </span>
              </h2>
              {columns.ready.length === 0 ? (
                <EmptyColumn label="No orders waiting" />
              ) : (
                columns.ready.map((order) => (
                  <OrderCard key={order.id} order={order} pulse={order.id === highlightId}>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => run(order, () => callWaiter(order.id))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent/90 disabled:opacity-50"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Call waiter
                    </button>
                  </OrderCard>
                ))
              )}
            </section>
          </div>
        )}
      </WorkspaceShell>
    </RoleGuard>
  );
}
