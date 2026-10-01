'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BellRing, HandPlatter, UserPlus, Utensils, Watch } from 'lucide-react';

import AddItemModal from '@/components/restaurant-admin/AddItemModal';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import CoverageBanner from '@/components/workspace/CoverageBanner';
import DispatchBar from '@/components/workspace/DispatchBar';
import NewOrderButton from '@/components/workspace/NewOrderButton';
import OrderCard from '@/components/workspace/OrderCard';
import OrderTimeline from '@/components/workspace/OrderTimeline';
import WaiterCallsPanel from '@/components/workspace/WaiterCallsPanel';
import StatusPill from '@/components/workspace/StatusPill';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceRefresh } from '@/components/workforce/WorkforceLayout';
import { useAuth } from '@/context/AuthContext';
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
 * A dedicated Waiter gets *their* queue (only orders assigned to them, plus a
 * claimable list of unassigned ones). Every other role — the billing counter,
 * the kitchen, an owner — opens the same board as cover: everything that needs
 * serving, because nothing is assigned to them and their own filtered view would
 * simply be empty.
 */
export default function WaiterBoard({
  covering = false,
  showBill = false,
}: {
  covering?: boolean;
  showBill?: boolean;
}) {
  const { currentUser, canSeePrices } = useAuth();
  // Covered mode: explicit prop, or simply "the viewer is not a waiter".
  const showsAll = covering || (currentUser?.role ?? '').toLowerCase() !== 'waiter';
  // Only a dedicated waiter may claim (the API hard-gates `claim` on the role).
  const canClaimOrders = !showsAll;

  const { orders, loading, error, reload } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    assignedToMe: !showsAll,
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

  // `loading` is aliased because `useWorkspaceOrders` above already owns that name.
  const { coverage, duty, loading: coverageLoading } = useCoverage();
  const waiterState = duty('waiter');
  const [actionError, setActionError] = useState('');
  const [calledMessage, setCalledMessage] = useState('');
  // Order whose "Add item" dialog is open (null = closed).
  const [addItemOrderId, setAddItemOrderId] = useState<number | null>(null);
  const realtime = useRealtimeStream();
  const highlightId = useHighlightedOrder(!loading && !unassignedLoading);

  // The kitchen can call the assigned waiter directly — surface it clearly.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<{ message?: string }>('waiter_called', (data) => {
      if (showsAll) return; // the counter sees the alert in its own notification list
      setCalledMessage(data?.message || 'An order is ready to be served.');
      window.setTimeout(() => setCalledMessage(''), 12000);
    });
    return () => unsubscribe();
  }, [realtime, showsAll]);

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
      <CoverageBanner duty="waiter" state={waiterState} coverage={coverage} loading={coverageLoading} />

      {/* Guest "call a waiter" requests, with the claim button. Every board
          shows the same queue, so the second person to look knows somebody is
          already going. */}
      <div className="mb-4">
        <WaiterCallsPanel />
      </div>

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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[11px] font-semibold text-primary/40">
            {showsAll ? 'Live queue · every open order' : 'Live queue · my orders'}
          </span>
          <span className="text-[11px] font-semibold text-primary/40">
            Showing {orders.length} order{orders.length === 1 ? '' : 's'}
          </span>
        </div>
        {/* A waiter takes the guest's order at the table, so "new order" and
            "add item" live here too — without prices, see NewOrderButton. */}
        <div className="flex items-center gap-2">
          <NewOrderButton onCreated={refreshAll} />
          {/* Hands-free, one-order view for a phone at the pass or a watch-sized
              screen (see WaiterGlance). */}
          <Link
            href="/waiter/glance"
            title="One order at a time, sized for a phone or watch"
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-3 py-2 text-xs font-semibold text-primary/70 transition hover:bg-primary/5"
          >
            <Watch className="h-3.5 w-3.5" />
            Glance
          </Link>
        </div>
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
                    canClaim={canClaimOrders}
                    onAddItem={setAddItemOrderId}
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
                    onAddItem={setAddItemOrderId}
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
                    onAddItem={setAddItemOrderId}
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
                    onAddItem={setAddItemOrderId}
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

      {/* Prices follow the caller: a waiter may add a *menu* item (the server
          prices it) but must never see a price. */}
      <AddItemModal
        isOpen={addItemOrderId !== null}
        orderId={addItemOrderId ?? 0}
        onClose={() => setAddItemOrderId(null)}
        onItemAdded={refreshAll}
        showPrices={canSeePrices}
      />
    </>
  );
}
