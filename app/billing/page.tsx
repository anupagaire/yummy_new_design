'use client';

import { useMemo, useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import OrderCard from '@/components/workspace/OrderCard';
import DateScopeFilter from '@/components/workspace/DateScopeFilter';
import { useHighlightedOrder } from '@/components/workspace/useHighlightedOrder';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import { fetchBill, type WorkflowOrder } from '@/lib/orderWorkflow';
import { printBill } from '@/lib/printBill';

type Tab = 'to_bill' | 'billed' | 'all';

const TABS: { key: Tab; label: string }[] = [
  { key: 'to_bill', label: 'To bill' },
  { key: 'billed', label: 'Billed' },
  { key: 'all', label: 'All orders' },
];

export default function BillingPage() {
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
  const [actionError, setActionError] = useState('');
  const [printingId, setPrintingId] = useState<number | null>(null);
  const highlightId = useHighlightedOrder(!loading);

  const visible = useMemo(() => {
    if (tab === 'billed') return orders.filter((o) => o.is_billed);
    // "To bill" already excludes cancelled / auto-closed / billed server-side;
    // "All orders" shows the selected window as-is.
    return orders;
  }, [orders, tab]);

  const handlePrint = async (order: WorkflowOrder) => {
    setPrintingId(order.id);
    setActionError('');
    try {
      const bill = await fetchBill(order.id);
      printBill({ ...(bill as any), order_id: order.id });
      await reload(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not generate the bill.');
    } finally {
      setPrintingId(null);
    }
  };

  return (
    <RoleGuard allow={['billing']}>
      <WorkspaceShell
        role="billing"
        title="Billing Counter"
        subtitle="Order prices and bills. Revenue reports are not available here."
        onRefresh={() => reload(false)}
      >
        {(error || actionError) && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {actionError || error}
          </div>
        )}

        {isToBill ? (
          <p className="mb-3 text-[11px] font-semibold text-primary/40">
            Live queue · all open tables (never date-filtered)
          </p>
        ) : (
          <div className="mb-3">
            <DateScopeFilter value={dateScope} onChange={setDateScope} />
          </div>
        )}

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
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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
                <button
                  type="button"
                  disabled={printingId === order.id}
                  onClick={() => handlePrint(order)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white transition hover:bg-primary/90 disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {printingId === order.id ? 'Preparing…' : order.is_billed ? 'Reprint bill' : 'Print bill'}
                </button>
                {order.bill_number ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[11px] font-bold text-emerald-700">
                    {order.bill_number}
                  </span>
                ) : null}
              </OrderCard>
            ))}
          </div>
        )}
      </WorkspaceShell>
    </RoleGuard>
  );
}
