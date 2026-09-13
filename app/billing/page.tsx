'use client';

import { useMemo, useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import OrderCard from '@/components/workspace/OrderCard';
import DateScopeFilter from '@/components/workspace/DateScopeFilter';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import { fetchBill, type WorkflowOrder } from '@/lib/orderWorkflow';
import { printBill } from '@/lib/printBill';

type Tab = 'to_bill' | 'billed' | 'all';

const TABS: { key: Tab; label: string }[] = [
  { key: 'to_bill', label: 'To bill' },
  { key: 'billed', label: 'Billed' },
  { key: 'all', label: 'All orders' },
];

const CLOSED_STATUSES = new Set(['cancelled', 'abandoned']);

export default function BillingPage() {
  const { orders, loading, error, reload, dateScope, setDateScope } = useWorkspaceOrders({
    pageSize: 50,
  });
  const [tab, setTab] = useState<Tab>('to_bill');
  const [actionError, setActionError] = useState('');
  const [printingId, setPrintingId] = useState<number | null>(null);

  const visible = useMemo(() => {
    if (tab === 'billed') return orders.filter((o) => o.is_billed);
    if (tab === 'all') return orders;
    // "To bill" = still open at the table: not billed yet and not cancelled /
    // auto-closed. Delivered orders stay here until the bill is raised.
    return orders.filter((o) => !o.is_billed && !CLOSED_STATUSES.has(o.status));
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

        <div className="mb-3">
          <DateScopeFilter value={dateScope} onChange={setDateScope} />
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
              <OrderCard key={order.id} order={order} showPrice>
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
