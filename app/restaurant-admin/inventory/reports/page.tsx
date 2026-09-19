'use client';

import { useState, useEffect, useCallback } from 'react';
import { BarChart3, TriangleAlert } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import toast from 'react-hot-toast';
import { apiFetch } from '@/lib/api';
import { fmtQty, fmtMoney, fmtDate, fmtShortDate, StockBalance, Txn, Batch, PurchaseReceipt, ReportResponse } from '@/lib/inventory';

type ReportKind = 'stock' | 'expiry' | 'supplier' | 'receipt' | 'txn' | 'profit';

const REPORT_TYPES: { value: string; label: string; kind: ReportKind }[] = [
  { value: 'profit', label: 'Profit & Cost', kind: 'profit' },
  { value: 'current_stock', label: 'Current Stock', kind: 'stock' },
  { value: 'valuation', label: 'Stock Valuation', kind: 'stock' },
  { value: 'low_stock', label: 'Low Stock', kind: 'stock' },
  { value: 'out_of_stock', label: 'Out of Stock', kind: 'stock' },
  { value: 'expiry', label: 'Expiry (Batches)', kind: 'expiry' },
  { value: 'purchase_history', label: 'Purchase History', kind: 'receipt' },
  { value: 'supplier_purchases', label: 'Supplier Purchases', kind: 'supplier' },
  { value: 'consumption', label: 'Consumption', kind: 'txn' },
  { value: 'wastage', label: 'Wastage', kind: 'txn' },
  { value: 'adjustments', label: 'Adjustments', kind: 'txn' },
  { value: 'transfers', label: 'Transfers', kind: 'txn' },
];

interface ProfitRow {
  date: string;
  revenue: number;
  cogs: number;
  wastage: number;
  purchases: number;
  gross_profit: number;
}

const DAY_OPTIONS = [7, 30, 90, 365];

interface SupplierRow { supplier__name: string; receipts: number; total: string; }

export default function ReportsPage() {
  useRequirePermission('inventoryReports');

  const [type, setType] = useState('current_stock');
  const [days, setDays] = useState(30);
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/v1/inventory/reports/?type=${type}&days=${days}&page_size=100`);
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? `Request failed (${res.status})`);
      setData(await res.json());
    } catch (e: any) {
      toast.error(e.message || 'Failed to load report');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [type, days]);

  useEffect(() => { load(); }, [load]);

  const meta = REPORT_TYPES.find(r => r.value === type)!;
  const summary = data?.summary ?? {};
  const rows: any[] = data?.rows ?? [];

  const summaryCards = () => {
    const cards: { label: string; value: string; hint?: string }[] = [];
    if (typeof summary.total_value === 'number' || summary.total_value) cards.push({ label: 'Total value', value: fmtMoney(summary.total_value) });
    if (typeof summary.rows === 'number') cards.push({ label: 'Rows', value: String(summary.rows) });
    if (summary.expired !== undefined) cards.push({ label: 'Expired', value: String(summary.expired) });
    if (summary.expiring_30_days !== undefined) cards.push({ label: 'Expiring in 30 days', value: String(summary.expiring_30_days) });
    if (typeof summary.days === 'number') cards.push({ label: 'Period (days)', value: String(summary.days) });

    // Profit report: revenue, the cost of what was sold, what that leaves, and
    // the two "what we put in" figures — cash spent this period vs capital still
    // sitting in the storeroom.
    if (summary.revenue !== undefined) cards.push({ label: `Revenue (${days}d)`, value: fmtMoney(summary.revenue) });
    if (summary.cogs !== undefined) cards.push({ label: 'Cost of goods sold', value: fmtMoney(summary.cogs) });
    if (summary.gross_profit !== undefined) cards.push({ label: 'Gross profit', value: fmtMoney(summary.gross_profit), hint: summary.gross_margin_pct !== undefined ? `${Number(summary.gross_margin_pct).toFixed(1)}% margin` : undefined });
    if (summary.wastage_cost !== undefined) cards.push({ label: 'Wastage cost', value: fmtMoney(summary.wastage_cost) });
    if (summary.profit_after_waste !== undefined) cards.push({ label: 'Profit after wastage', value: fmtMoney(summary.profit_after_waste) });
    // Only present when no consumption was recorded at all — a recipe-priced
    // estimate, kept visibly apart from the actuals above.
    if (summary.estimated_cogs !== null && summary.estimated_cogs !== undefined) {
      cards.push({ label: 'Estimated cost of goods', value: fmtMoney(summary.estimated_cogs), hint: 'from recipes' });
    }
    if (summary.estimated_gross_profit !== null && summary.estimated_gross_profit !== undefined) {
      cards.push({ label: 'Estimated gross profit', value: fmtMoney(summary.estimated_gross_profit), hint: 'not an actual' });
    }
    if (summary.invested_in_period !== undefined) cards.push({ label: `Invested (${days}d)`, value: fmtMoney(summary.invested_in_period), hint: 'spent on stock' });
    if (summary.stock_value !== undefined) cards.push({ label: 'Stock on hand', value: fmtMoney(summary.stock_value), hint: 'capital tied up' });
    return cards;
  };

  const coverage = summary.coverage as
    | { orders_total: number; orders_with_consumption: number; estimated_orders: number; estimated_menus: number; menus_total: number; menus_with_recipe: number; items_without_cost: number; notes: string[] }
    | undefined;

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" /> Inventory Reports
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">{meta.label} — last {days} days</p>
        </div>
        <div className="flex gap-2">
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="h-9 w-full sm:w-56 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {REPORT_TYPES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(days)} onValueChange={v => setDays(Number(v))}>
            <SelectTrigger className="h-9 w-28 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DAY_OPTIONS.map(d => <SelectItem key={d} value={String(d)}>{d} days</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {summaryCards().length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {summaryCards().map(c => (
            <Card key={c.label}><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">{c.label}</p><p className="text-lg sm:text-xl font-bold text-[#513012]">{c.value}</p>{c.hint && <p className="text-[10px] text-gray-400 mt-0.5">{c.hint}</p>}</CardContent></Card>
          ))}
        </div>
      )}

      {/* Profit is only as good as the cost data behind it: consumption rows are
          written per menu item that has a recipe, so without recipes COGS is 0
          and the margin above would read as 100%. Say so instead of quietly
          showing a wrong number. */}
      {coverage && coverage.notes.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[11px] text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" /> These figures are incomplete
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {coverage.notes.map(note => <li key={note}>{note}</li>)}
          </ul>
        </div>
      )}

      <Card>
        <CardContent className="p-4 sm:p-6">
          {loading ? (
            <div className="space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="text-center py-10 text-gray-400 text-sm">No data for this report.</p>
          ) : meta.kind === 'stock' ? (
            <StockTable rows={rows} />
          ) : meta.kind === 'expiry' ? (
            <ExpiryTable rows={rows} />
          ) : meta.kind === 'supplier' ? (
            <SupplierTable rows={rows} />
          ) : meta.kind === 'receipt' ? (
            <ReceiptTable rows={rows} />
          ) : meta.kind === 'profit' ? (
            <ProfitTable rows={rows} />
          ) : (
            <TxnTable rows={rows} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Day-by-day revenue against cost.
 *
 * The daily shape is what makes the numbers actionable — a good month with one
 * terrible day reads very differently from a flat one.
 */
function ProfitTable({ rows }: { rows: ProfitRow[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Date</TableHead>
            <TableHead className="text-right text-xs">Revenue</TableHead>
            <TableHead className="text-right text-xs">Cost of goods</TableHead>
            <TableHead className="text-right text-xs">Gross profit</TableHead>
            <TableHead className="text-right text-xs">Wastage</TableHead>
            <TableHead className="text-right text-xs">Purchases</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.date} className="hover:bg-gray-50 transition">
              <TableCell className="text-gray-600 text-xs whitespace-nowrap">{fmtShortDate(r.date)}</TableCell>
              <TableCell className="text-right font-semibold text-sm">{fmtMoney(r.revenue)}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(r.cogs)}</TableCell>
              <TableCell className={`text-right font-semibold text-sm ${r.gross_profit < 0 ? 'text-red-600' : 'text-green-700'}`}>{fmtMoney(r.gross_profit)}</TableCell>
              <TableCell className="text-right text-amber-600 text-sm">{fmtMoney(r.wastage)}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(r.purchases)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function StockTable({ rows }: { rows: StockBalance[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Item</TableHead>
            <TableHead className="text-xs">SKU</TableHead>
            <TableHead className="text-xs">Category</TableHead>
            <TableHead className="text-right text-xs">Qty</TableHead>
            <TableHead className="text-xs">Unit</TableHead>
            <TableHead className="text-right text-xs">Avg Cost</TableHead>
            <TableHead className="text-right text-xs">Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.id} className="hover:bg-gray-50 transition">
              <TableCell className="font-medium text-sm">{r.item_name}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.sku || '—'}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.category_name || '—'}</TableCell>
              <TableCell className="text-right font-semibold text-sm">{fmtQty(r.quantity)}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.stock_unit_name}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(r.average_cost)}</TableCell>
              <TableCell className="text-right text-gray-700 text-sm">{fmtMoney(r.stock_value)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ExpiryTable({ rows }: { rows: Batch[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Batch</TableHead>
            <TableHead className="text-xs">Item</TableHead>
            <TableHead className="text-xs">Expiry</TableHead>
            <TableHead className="text-right text-xs">Qty</TableHead>
            <TableHead className="text-xs">Unit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.id} className="hover:bg-gray-50 transition">
              <TableCell className="font-medium text-sm">{r.batch_number || `#${r.id}`}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.item_name}</TableCell>
              <TableCell className="text-gray-600 text-sm">{fmtShortDate(r.expiry_date)}</TableCell>
              <TableCell className="text-right font-semibold text-sm">{fmtQty(r.quantity)}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.stock_unit_name}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SupplierTable({ rows }: { rows: SupplierRow[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[520px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Supplier</TableHead>
            <TableHead className="text-right text-xs">Receipts</TableHead>
            <TableHead className="text-right text-xs">Total Purchased</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i} className="hover:bg-gray-50 transition">
              <TableCell className="font-medium text-sm">{r.supplier__name || '—'}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{r.receipts}</TableCell>
              <TableCell className="text-right font-semibold text-sm">{fmtMoney(r.total)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ReceiptTable({ rows }: { rows: PurchaseReceipt[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Receipt No.</TableHead>
            <TableHead className="text-xs">PO</TableHead>
            <TableHead className="text-xs">Supplier</TableHead>
            <TableHead className="text-xs">Received At</TableHead>
            <TableHead className="text-right text-xs">Lines</TableHead>
            <TableHead className="text-xs">Received By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.id} className="hover:bg-gray-50 transition">
              <TableCell className="font-medium text-sm">{r.receipt_number || `#${r.id}`}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.purchase_order_number || `#${r.purchase_order}`}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.supplier_name}</TableCell>
              <TableCell className="text-gray-600 text-xs whitespace-nowrap">{fmtDate(r.received_at)}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{r.items?.length ?? 0}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.received_by_name || '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function TxnTable({ rows }: { rows: Txn[] }) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Date</TableHead>
            <TableHead className="text-xs">Item</TableHead>
            <TableHead className="text-xs">Type</TableHead>
            <TableHead className="text-right text-xs">Qty</TableHead>
            <TableHead className="text-right text-xs">Total Cost</TableHead>
            <TableHead className="text-right text-xs">Balance After</TableHead>
            <TableHead className="text-xs">Actor</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.id} className="hover:bg-gray-50 transition">
              <TableCell className="text-gray-600 text-xs whitespace-nowrap">{fmtDate(r.created_on)}</TableCell>
              <TableCell className="font-medium text-sm">{r.item_name}</TableCell>
              <TableCell className="text-gray-600 text-sm">{r.transaction_type_label}</TableCell>
              <TableCell className={`text-right font-semibold text-sm ${Number(r.quantity) < 0 ? 'text-red-600' : 'text-green-600'}`}>{Number(r.quantity) > 0 ? '+' : ''}{fmtQty(r.quantity)}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(r.total_cost)}</TableCell>
              <TableCell className="text-right text-gray-700 text-sm">{fmtQty(r.balance_after)}</TableCell>
              <TableCell className="text-gray-600 text-xs">{r.actor_name || '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}