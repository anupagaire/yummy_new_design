'use client';

import { useMemo, useState } from 'react';
import { ReceiptText } from 'lucide-react';

import AddItemModal from '@/components/restaurant-admin/AddItemModal';
import RemoveItemModal from '@/components/restaurant-admin/RemoveItemModal';
import CameraPanel from '@/components/workspace/CameraPanel';
import CounterTerminal from '@/components/printing/CounterTerminal';
import CoverageBanner from '@/components/workspace/CoverageBanner';
import DateScopeFilter from '@/components/workspace/DateScopeFilter';
import DispatchBar from '@/components/workspace/DispatchBar';
import NewOrderButton from '@/components/workspace/NewOrderButton';
import OrderCard from '@/components/workspace/OrderCard';
import OrderTimeline from '@/components/workspace/OrderTimeline';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceRefresh } from '@/components/workforce/WorkforceLayout';
import { useCoverage } from '@/hooks/useCoverage';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';

type Tab = 'to_bill' | 'billed' | 'all';

const TABS: { key: Tab; label: string }[] = [
  { key: 'to_bill', label: 'To bill' },
  { key: 'billed', label: 'Billed' },
  { key: 'all', label: 'All orders' },
];

/** The billing counter queue: prices, bills and settlement. */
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
  const highlightId = useHighlightedOrder(!loading);
  // Wire the shared header refresh button to this board's data.
  useWorkspaceRefresh(() => reload(true));

  const visible = useMemo(() => {
    if (tab === 'billed') return orders.filter((o) => o.is_billed);
    // "To bill" already excludes cancelled / auto-closed / billed server-side;
    // "All orders" shows the selected window as-is.
    return orders;
  }, [orders, tab]);

  return (
    <>
      <CoverageBanner duty="billing" state={billingState} coverage={coverage} loading={coverageLoading} />

      {/* Which counter this PC is: auto-detected from the local Print Bridge, or
          asked once. Makes an automatic bill copy print at the right counter. */}
      <CounterTerminal />

      {/* Counter cameras (entrance / till) — rendered only when configured. */}
      <CameraPanel surface="billing" title="Counter cameras" className="mb-4" />

      {(error || actionError) && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {actionError || error}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {isToBill ? (
          <p className="text-[11px] font-semibold text-primary/40">
            Live queue · all open tables (never date-filtered)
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
                ? 'bg-accent text-white'
                : 'bg-white text-primary/70 hover:bg-primary/5 border border-primary/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        // Same grid and gap as the loaded board below, so filling in the real
        // cards does not re-flow the columns.
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-primary/15 p-10 text-center text-sm text-primary/40">
          <ReceiptText className="mx-auto mb-2 h-6 w-6" />
          No orders in this list.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              showPrice
              pulse={order.id === highlightId}
            >
              <DispatchBar
                order={order}
                showBill
                compact
                onAddItem={setAddItemOrderId}
                onRemoveItem={setRemoveItemOrderId}
                onDone={() => reload(true)}
                onError={setActionError}
              />
              <OrderTimeline orderId={order.id} />
            </OrderCard>
          ))}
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
