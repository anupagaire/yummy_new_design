'use client';

import { useMemo, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { toast } from 'sonner';

import AddItemModal from '@/components/restaurant-admin/AddItemModal';
import RemoveItemModal from '@/components/restaurant-admin/RemoveItemModal';
import CameraPanel from '@/components/workspace/CameraPanel';
import CounterTerminal from '@/components/printing/CounterTerminal';
import CoverageBanner from '@/components/workspace/CoverageBanner';
import DateScopeFilter from '@/components/workspace/DateScopeFilter';
import DispatchBar from '@/components/workspace/DispatchBar';
import NewOrderButton from '@/components/workspace/NewOrderButton';
import OrderCard, { locationLabel, orderAge } from '@/components/workspace/OrderCard';
import OrderTimeline from '@/components/workspace/OrderTimeline';
import SettlePanel from '@/components/workspace/SettlePanel';
import StatusPill from '@/components/workspace/StatusPill';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceRefresh } from '@/components/workforce/WorkforceLayout';
import { useCoverage } from '@/hooks/useCoverage';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import type { WorkflowOrder } from '@/lib/orderWorkflow';

type Tab = 'to_bill' | 'billed' | 'all';

const TABS: { key: Tab; label: string }[] = [
  { key: 'to_bill', label: 'To bill' },
  { key: 'billed', label: 'Billed' },
  { key: 'all', label: 'All orders' },
];

/** The order to show first: one that is ready to settle, else the newest. */
function defaultOrderId(list: WorkflowOrder[]): number | null {
  const billable = list.find((order) => order.status === 'delivered' && !order.is_billed);
  return (billable ?? list[0])?.id ?? null;
}

/**
 * "06 Oct, 20:15" — when the order was placed.
 *
 * The queue list is scanned by eye, and on the history tabs (Billed / All
 * orders) two orders for the same table are otherwise indistinguishable: only
 * the date+time tells them apart.
 */
function orderDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * The billing counter queue, as a master–detail console.
 *
 * A counter with a queue does not read order cards one at a time: it needs the
 * whole queue in view *and* the money controls on the same screen as the order
 * it is settling. So the left column is a compact list — many tables at once,
 * and the list keeps its own scroll while the detail column follows — and the
 * right column is the selected order with the settle panel already open, wide
 * enough that its own two-column layout fits without a scroll.
 *
 * The selection is **derived**, not stored and synced: a chosen order wins while
 * it is still in the list, and once it leaves — which is exactly what settling
 * does — the next billable order is shown. That is what carries the counter
 * straight on to the next customer.
 */
export default function BillingBoard() {
  const [tab, setTab] = useState<Tab>('to_bill');
  const isToBill = tab === 'to_bill';

  // "To bill" is the live work queue: every open, unbilled order with **no date
  // filter**, so a table that is still open can never fall off the counter at
  // midnight. "Billed" / "All orders" are history and stay date-scoped.
  const { orders, loading, error, reload, dateScope, setDateScope } = useWorkspaceOrders({
    pageSize: 100,
    active: isToBill,
    isBilled: tab === 'billed' ? true : undefined,
  });
  // `loading` is aliased because `useWorkspaceOrders` above already owns that name.
  const { coverage, duty, loading: coverageLoading } = useCoverage();
  const billingState = duty('billing');
  const [actionError, setActionError] = useState('');
  // Order whose "Add item" dialog is open (null = closed).
  const [addItemOrderId, setAddItemOrderId] = useState<number | null>(null);
  // Order whose "Remove item" dialog is open (null = closed).
  const [removeItemOrderId, setRemoveItemOrderId] = useState<number | null>(null);
  // The order the cashier picked (null = nothing picked yet, so pick a default).
  const [pickedId, setPickedId] = useState<number | null>(null);
  const highlightId = useHighlightedOrder(!loading);
  // Wire the shared header refresh button to this board's data.
  useWorkspaceRefresh(() => reload(true));

  const visible = useMemo(() => {
    if (tab === 'billed') return orders.filter((o) => o.is_billed);
    // "To bill" already excludes cancelled / auto-closed / billed server-side;
    // "All orders" shows the selected window as-is.
    return orders;
  }, [orders, tab]);

  const selected = useMemo(() => {
    // A pick wins as long as it is still in this list (it stops being, once it
    // is billed and drops out of "To bill").
    if (pickedId !== null) {
      const chosen = visible.find((order) => order.id === pickedId);
      if (chosen) return chosen;
    }
    // A notification deep link (?highlight=) only steers the *first* order shown.
    if (pickedId === null && highlightId !== null) {
      const linked = visible.find((order) => order.id === highlightId);
      if (linked) return linked;
    }
    // Otherwise: the next order the counter should be working on.
    const fallback = defaultOrderId(visible);
    return fallback === null ? null : visible.find((order) => order.id === fallback) ?? null;
  }, [visible, pickedId, highlightId]);

  const selectedBillable = Boolean(
    selected && selected.status === 'delivered' && !selected.is_billed,
  );

  return (
    <>
      <CoverageBanner duty="billing" state={billingState} coverage={coverage} loading={coverageLoading} />

      {/* Which counter this PC is: auto-detected from the local Print Bridge, or
          asked once. Makes an automatic bill copy print at the right counter. */}
      <CounterTerminal />

      {/* Counter cameras (entrance / till) — rendered only when configured. */}
      <CameraPanel surface="billing" title="Counter cameras" className="mb-4" />

      {(error || actionError) && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
          {actionError || error}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {isToBill ? (
          <p className="text-[11px] font-semibold text-primary/40">
            Live queue · {visible.length} open table(s) · pick one to bill
          </p>
        ) : (
          <DateScopeFilter value={dateScope} onChange={setDateScope} />
        )}
        {/* Walk-in / phone orders are taken at the counter, not in the admin
            panel — the counter is often the only screen that is open. */}
        <NewOrderButton onCreated={() => reload(true)} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tab === t.key
                ? 'bg-accent text-accent-foreground'
                : 'bg-white text-primary/70 hover:bg-primary/10 border border-primary/10 dark:border-white/10 dark:bg-card dark:text-white/70 dark:hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        // Same grid as the loaded board below, so filling in the real columns
        // does not re-flow them.
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          <div className="h-64 animate-pulse rounded-2xl bg-white dark:bg-card" />
          <div className="h-64 animate-pulse rounded-2xl bg-white dark:bg-card" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-primary/15 p-10 text-center text-sm text-primary/40">
          <ReceiptText className="mx-auto mb-2 h-6 w-6" />
          No orders in this list.
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          {/* Queue: one compact row per table, so many customers stay in view and
              the list keeps its own scroll instead of running down the page. */}
          <aside className="rounded-2xl border border-primary/10 bg-white/70 p-2 lg:sticky dark:border-white/10 dark:bg-card/70 lg:top-2 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
            <ul className="space-y-1.5">
              {visible.map((order) => {
                const rowSelected = order.id === selected?.id;
                const age = orderAge(order);
                return (
                  <li key={order.id}>
                    <button
                      type="button"
                      onClick={() => setPickedId(order.id)}
                      aria-current={rowSelected ? 'true' : undefined}
                      className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                        rowSelected
                          ? 'border-accent bg-accent/5 ring-1 ring-accent/30'
                          : 'border-primary/10 bg-white hover:bg-primary/10 dark:border-white/10 dark:bg-card dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-primary">
                          #{order.id} · {locationLabel(order)}
                        </span>
                        {order.total_price != null && (
                          <span className="shrink-0 text-sm font-bold text-primary">
                            Rs. {Number(order.total_price).toFixed(0)}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusPill status={order.status} />
                        {age ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              age.tone === 'danger'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {age.label}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-primary/50">
                          {order.items.length} item(s)
                        </span>
                      </div>
                      {/* Date + time (and, in history, who billed it) so the
                          list can be scanned for one specific order. */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-primary/50">
                        {orderDateTime(order.created_on) ? (
                          <span>{orderDateTime(order.created_on)}</span>
                        ) : null}
                        {order.customer_name ? (
                          <span className="truncate">· {order.customer_name}</span>
                        ) : null}
                        {order.is_billed && order.billed_by_name ? (
                          <span className="truncate">· Billed by {order.billed_by_name}</span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Detail: the selected order and its money controls on one screen.
              `hideBillButton` hands the settle panel to this column, so it is
              always open for a billable order rather than hidden behind a click. */}
          <section className="min-w-0 space-y-4">
            {selected ? (
              <>
                <OrderCard order={selected} showPrice pulse={selected.id === highlightId}>
                  <DispatchBar
                    order={selected}
                    showBill
                    hideBillButton
                    onAddItem={setAddItemOrderId}
                    onRemoveItem={setRemoveItemOrderId}
                    onDone={() => reload(true)}
                    onError={setActionError}
                  />
                  {!isToBill ? <OrderTimeline orderId={selected.id} /> : null}
                </OrderCard>

                {selectedBillable ? (
                  <SettlePanel
                    key={selected.id}
                    orderId={selected.id}
                    totalPrice={selected.total_price}
                    restaurantId={selected.restaurant}
                    onDone={() => reload(true)}
                    onError={setActionError}
                    onSettled={({ printed }) =>
                      toast.success(
                        `Order #${selected.id} settled${printed ? ' · bill printed' : ''}`,
                      )
                    }
                  />
                ) : (
                  <p className="rounded-2xl border border-dashed border-primary/15 p-6 text-center text-sm text-primary/40">
                    {selected.is_billed
                      ? 'This order is already billed — use "Reprint bill" above.'
                      : 'This order is not served yet, so there is nothing to settle. Use the actions above to move it along.'}
                  </p>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-primary/15 p-10 text-center text-sm text-primary/40">
                Pick an order from the queue to bill it.
              </div>
            )}
          </section>
        </div>
      )}

      <AddItemModal
        isOpen={addItemOrderId !== null}
        orderId={addItemOrderId ?? 0}
        onClose={() => setAddItemOrderId(null)}
        onItemAdded={() => reload(true)}
      />

      <RemoveItemModal
        isOpen={removeItemOrderId !== null}
        orderId={removeItemOrderId ?? 0}
        onClose={() => setRemoveItemOrderId(null)}
        onItemRemoved={() => reload(true)}
      />
    </>
  );
}
