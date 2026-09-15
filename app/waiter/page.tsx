'use client';

import { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, HandPlatter, UserPlus, Utensils } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import OrderCard from '@/components/workspace/OrderCard';
import StatusPill from '@/components/workspace/StatusPill';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import { claimOrder, setOrderStatus, type WorkflowOrder } from '@/lib/orderWorkflow';

function EmptyColumn({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-primary/15 p-6 text-center text-sm text-primary/40">
      {label}
    </div>
  );
}

export default function WaiterPage() {
  // Live queue for this waiter: open orders assigned to them, with no date
  // filter so a fresh order can never be date-hidden.
  const { orders, loading, error, reload } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    assignedToMe: true,
    active: true,
  });
  // Orders nobody owns yet — visible so a waiter can claim one instead of the
  // order being invisible when auto-assignment found no online waiter.
  const {
    orders: unassignedOrders,
    loading: unassignedLoading,
    reload: reloadUnassigned,
  } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    unassigned: true,
    active: true,
  });
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [calledMessage, setCalledMessage] = useState('');
  const realtime = useRealtimeStream();
  const highlightId = useHighlightedOrder(!loading && !unassignedLoading);

  // The kitchen can call the assigned waiter directly — surface it clearly.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<{ message?: string }>('waiter_called', (data) => {
      setCalledMessage(data?.message || 'An order is ready to be served.');
      window.setTimeout(() => setCalledMessage(''), 12000);
    });
    return () => unsubscribe();
  }, [realtime]);

  const columns = useMemo(
    () => ({
      assigned: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
      preparing: orders.filter((o) => o.status === 'preparing'),
      ready: orders.filter((o) => o.status === 'ready'),
    }),
    [orders],
  );

  const serve = async (order: WorkflowOrder) => {
    setBusyId(order.id);
    setActionError('');
    try {
      await setOrderStatus(order.id, 'delivered');
      await reload(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not mark the order served.');
    } finally {
      setBusyId(null);
    }
  };

  const claim = async (order: WorkflowOrder) => {
    setBusyId(order.id);
    setActionError('');
    try {
      await claimOrder(order.id);
      await Promise.all([reload(true), reloadUnassigned(true)]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not claim the order.');
      await reloadUnassigned(true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RoleGuard allow={['waiter']}>
      <WorkspaceShell
        role="waiter"
        title="My Orders"
        subtitle="Orders assigned to you — serve them as they become ready."
        onRefresh={() => reload(false)}
      >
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
            Live queue · all open orders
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
                    highlight
                    pulse={order.id === highlightId}
                  >
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => claim(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {busyId === order.id ? 'Claiming…' : 'Claim order'}
                    </button>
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
                    highlight
                    pulse={order.id === highlightId}
                  >
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => serve(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {busyId === order.id ? 'Saving…' : 'Mark served'}
                    </button>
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
                  <OrderCard key={order.id} order={order} pulse={order.id === highlightId}>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary/50">
                      <HandPlatter className="h-3.5 w-3.5" /> Waiting for the kitchen
                    </span>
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
                  <OrderCard key={order.id} order={order} pulse={order.id === highlightId}>
                    <StatusPill status={order.status} label="Waiting for kitchen" />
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
