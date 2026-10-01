'use client';

import { useMemo, useState } from 'react';
import { AlarmClock, Bell, ChefHat } from 'lucide-react';

import CameraPanel from '@/components/workspace/CameraPanel';
import CoverageBanner, { CoveringPill } from '@/components/workspace/CoverageBanner';
import DispatchBar from '@/components/workspace/DispatchBar';
import OrderCard from '@/components/workspace/OrderCard';
import OrderTimeline from '@/components/workspace/OrderTimeline';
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
 * The kitchen board.
 *
 * Rendered by `/kitchen` (for the kitchen role) and by `/billing` (for the
 * counter that covers an absent or device-less kitchen), so the two can never
 * show different actions.
 */
export default function KitchenBoard({
  showBill = false,
  canAssign = true,
}: {
  /** Price-visible viewers (billing/admin) can also print the bill here. */
  showBill?: boolean;
  canAssign?: boolean;
}) {
  // Live work queue — open orders only, with **no date filter** so an order that
  // is still pending can never be hidden from the kitchen at midnight.
  const { orders, loading, error, reload } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready',
    active: true,
  });
  // `loading` is aliased because `useWorkspaceOrders` above already owns that name.
  const { coverage, duty, loading: coverageLoading } = useCoverage();
  const kitchenState = duty('kitchen');
  const [actionError, setActionError] = useState('');
  const highlightId = useHighlightedOrder(!loading);
  // Wire the shared header refresh button to this board's data.
  useWorkspaceRefresh(() => reload(true));

  const columns = useMemo(
    () => ({
      incoming: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
      preparing: orders.filter((o) => o.status === 'preparing'),
      ready: orders.filter((o) => o.status === 'ready'),
    }),
    [orders],
  );

  return (
    <>
      <CoverageBanner duty="kitchen" state={kitchenState} coverage={coverage} loading={coverageLoading} />

      {/* Kitchen cameras (pass / storage) — rendered only when configured. */}
      <CameraPanel surface="kitchen" title="Kitchen cameras" className="mb-4" />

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
              {kitchenState?.covered && !kitchenState.needs_admin && (
                <CoveringPill duty="kitchen" label="You accept here" />
              )}
            </h2>
            {columns.incoming.length === 0 ? (
              <EmptyColumn label="No new orders" />
            ) : (
              columns.incoming.map((order) => (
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
                    canAssign={canAssign}
                    onDone={() => reload(true)}
                    onError={setActionError}
                  />
                  <OrderTimeline orderId={order.id} />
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
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    canAssign={canAssign}
                    onDone={() => reload(true)}
                    onError={setActionError}
                  />
                  <OrderTimeline orderId={order.id} />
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
                <OrderCard
                  key={order.id}
                  order={order}
                  showPrice={showBill}
                  pulse={order.id === highlightId}
                >
                  <DispatchBar
                    order={order}
                    showBill={showBill}
                    canAssign={canAssign}
                    onDone={() => reload(true)}
                    onError={setActionError}
                  />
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
