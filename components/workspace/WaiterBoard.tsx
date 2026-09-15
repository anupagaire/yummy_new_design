'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, HandPlatter, UserPlus, Utensils } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import CoverageBanner from '@/components/workspace/CoverageBanner';
import DispatchBar from '@/components/workspace/DispatchBar';
import OrderCard from '@/components/workspace/OrderCard';
import OrderTimeline from '@/components/workspace/OrderTimeline';
import StatusPill from '@/components/workspace/StatusPill';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceRefresh } from '@/components/workforce/WorkforceLayout';
import { useCoverage } from '@/hooks/useCoverage';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';

function EmptyColumn({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-primary/15 p-6 text-center text-sm text-primary/40">
      {label}
    </div>
  );
}

/**
 * The serving board.
 *
 * ``covering`` switches it from "my orders" (a waiter's own queue, with a
 * claimable list of unassigned orders) to "everything that needs serving" — the
 * shape the billing counter or the owner needs when no waiter is on the floor.
 * Without that switch a counter user would open an empty board, because the
 * waiter view filters on `assigned_to=me` and nothing is assigned to them.
 */
export default function WaiterBoard({
  covering = false,
  showBill = false,
}: {
  covering?: boolean;
  showBill?: boolean;
}) {
  const { orders, loading, error, reload } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    assignedToMe: !covering,
    active: true,
  });
  const {
    orders: unassignedOrders,
    loading: unassignedLoading,
    reload: reloadUnassigned,
  } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    unassigned: true,
    active: true,
  });

  const { coverage, duty } = useCoverage();
  const waiterState = duty('waiter');
  const [actionError, setActionError] = useState('');
  const [calledMessage, setCalledMessage] = useState('');
  const realtime = useRealtimeStream();
  const highlightId = useHighlightedOrder(!loading && !unassignedLoading);

  // The kitchen can call the assigned waiter directly — surface it clearly.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<{ message?: string }>('waiter_called', (data) => {
      if (covering) return; // the counter sees the alert in its own notification list
      setCalledMessage(data?.message || 'An order is ready to be served.');
      window.setTimeout(() => setCalledMessage(''), 12000);
    });
    return () => unsubscribe();
  }, [realtime, covering]);

  const columns = useMemo(
    () => ({
      assigned: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
      preparing: orders.filter((o) => o.status === 'preparing'),
      ready: orders.filter((o) => o.status === 'ready'),
    }),
    [orders],
  );

  const refreshAll = useCallback(async () => {
    await Promise.all([reload(true), reloadUnassigned(true)]);
  }, [reload, reloadUnassigned]);

  // Wire the shared header refresh button to this board's data.
  useWorkspaceRefresh(refreshAll);

  return (
    <>
      <CoverageBanner duty="waiter" state={waiterState} coverage={coverage} />

      {calledMessage && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-semibold text-primary">
          <BellRing className="h-4 w-4 animate-bounce" />
          {calledMessage}
        </div>
      )}

      {(error || actionError) && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {actionError || error}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-primary/40">
          {covering ? 'Live queue · every open order' : 'Live queue · my orders'}
        </span>
        <span className="text-[11px] font-semibold text-primary/40">
          Showing {orders.length} order{orders.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-700">
              <UserPlus className="h-4 w-4" /> Unassigned / New
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                {unassignedOrders.length}
              </span>
            </h2>
            {unassignedLoading ? (
              <div className="h-24 animate-pulse rounded-2xl bg-white" />
            ) : unassignedOrders.length === 0 ? (
              <EmptyColumn label="Nothing waiting to be claimed" />
            ) : (
              unassignedOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  highlight
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    onDone={refreshAll}
                    onError={setActionError}
                  />
                  <OrderTimeline orderId={order.id} />
                </OrderCard>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-emerald-700">
              <BellRing className="h-4 w-4" /> Ready to serve
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800">
                {columns.ready.length}
              </span>
            </h2>
            {columns.ready.length === 0 ? (
              <EmptyColumn label="Nothing ready yet" />
            ) : (
              columns.ready.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  highlight
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    onDone={refreshAll}
                    onError={setActionError}
                  />
                  <OrderTimeline orderId={order.id} />
                </OrderCard>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary/60">
              <Utensils className="h-4 w-4" /> Being prepared
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary/70">
                {columns.preparing.length}
              </span>
            </h2>
            {columns.preparing.length === 0 ? (
              <EmptyColumn label="No orders in the kitchen" />
            ) : (
              columns.preparing.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    onDone={refreshAll}
                    onError={setActionError}
                  />
                  <OrderTimeline orderId={order.id} />
                </OrderCard>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary/60">
              <HandPlatter className="h-4 w-4" /> Just assigned
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary/70">
                {columns.assigned.length}
              </span>
            </h2>
            {columns.assigned.length === 0 ? (
              <EmptyColumn label="No new assignments" />
            ) : (
              columns.assigned.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    onDone={refreshAll}
                    onError={setActionError}
                  />
                  <StatusPill status={order.status} label="Waiting for kitchen" />
                  <OrderTimeline orderId={order.id} />
                </OrderCard>
              ))
            )}
          </section>
        </div>
      )}
    </>
  );
}
