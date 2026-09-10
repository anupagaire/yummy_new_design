'use client';

import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, PackageX, CalendarClock, CalendarX } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import toast from 'react-hot-toast';
import { getList, fmtQty, fmtShortDate, StockBalance, Batch } from '@/lib/inventory';

export default function AlertsPage() {
  useRequirePermission('inventoryAlerts');

  const [stock, setStock] = useState<StockBalance[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([
        getList<StockBalance>('/api/v1/inventory/stock/'),
        getList<Batch>('/api/v1/inventory/batches/'),
      ]);
      setStock(s); setBatches(b);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in30Days = new Date(today.getTime() + 30 * 86400000);

  const lowStock = stock.filter(b => b.is_low && Number(b.quantity) > 0);
  const outOfStock = stock.filter(b => Number(b.quantity) <= 0);
  const expiringSoon = batches.filter(b => {
    if (!b.expiry_date || Number(b.quantity) <= 0) return false;
    const d = new Date(b.expiry_date);
    return d >= today && d <= in30Days;
  });
  const expired = batches.filter(b => {
    if (!b.expiry_date || Number(b.quantity) <= 0) return false;
    return new Date(b.expiry_date) < today;
  });

  const statCards = [
    { icon: AlertTriangle, label: 'Low stock', value: lowStock.length, color: 'text-amber-600' },
    { icon: PackageX, label: 'Out of stock', value: outOfStock.length, color: 'text-red-600' },
    { icon: CalendarClock, label: 'Expiring in 30 days', value: expiringSoon.length, color: 'text-orange-600' },
    { icon: CalendarX, label: 'Expired batches', value: expired.length, color: 'text-red-700' },
  ];

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Alerts
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Items needing attention — low stock, out of stock, and expiring batches</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map(c => (
          <Card key={c.label}>
            <CardContent className="pt-4 sm:pt-5">
              <div className="flex items-center gap-2">
                <c.icon className={`w-4 h-4 ${c.color}`} />
                <p className="text-xs text-gray-500">{c.label}</p>
              </div>
              <p className={`text-xl sm:text-2xl font-bold ${c.color}`}>{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
      ) : (
        <>
          <StockSection title="Low Stock" rows={lowStock} />
          <StockSection title="Out of Stock" rows={outOfStock} />
          <BatchSection title="Expiring Soon (next 30 days)" rows={expiringSoon} tone="bg-amber-100 text-amber-700" />
          <BatchSection title="Expired Batches" rows={expired} tone="bg-red-100 text-red-700" />
        </>
      )}
    </div>
  );
}

function SectionCard({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-6">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">
          {title} <span className="text-gray-400 font-normal">({count})</span>
        </h3>
        {count === 0 ? (
          <p className="text-center py-6 text-gray-400 text-sm">All clear — nothing here 🎉</p>
        ) : (
          <div className="overflow-x-auto">{children}</div>
        )}
      </CardContent>
    </Card>
  );
}

function StockSection({ title, rows }: { title: string; rows: StockBalance[] }) {
  return (
    <SectionCard title={title} count={rows.length}>
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Item</TableHead>
            <TableHead className="text-xs">SKU</TableHead>
            <TableHead className="text-xs">Category</TableHead>
            <TableHead className="text-right text-xs">Qty</TableHead>
            <TableHead className="text-xs">Unit</TableHead>
            <TableHead className="text-right text-xs">Min / Reorder</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(b => (
            <TableRow key={b.id} className="hover:bg-gray-50 transition">
              <TableCell className="font-medium text-sm">{b.item_name}</TableCell>
              <TableCell className="text-gray-600 text-sm">{b.sku || '—'}</TableCell>
              <TableCell className="text-gray-600 text-sm">{b.category_name || '—'}</TableCell>
              <TableCell className="text-right font-semibold text-sm text-red-600">{fmtQty(b.quantity)}</TableCell>
              <TableCell className="text-gray-600 text-sm">{b.stock_unit_name}</TableCell>
              <TableCell className="text-right text-gray-600 text-sm">{fmtQty(b.minimum_stock || b.reorder_level)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </SectionCard>
  );
}

function BatchSection({ title, rows, tone }: { title: string; rows: Batch[]; tone: string }) {
  return (
    <SectionCard title={title} count={rows.length}>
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
          {rows.map(b => (
            <TableRow key={b.id} className="hover:bg-gray-50 transition">
              <TableCell><Badge className={`${tone} text-[10px]`}>{b.batch_number || `#${b.id}`}</Badge></TableCell>
              <TableCell className="font-medium text-sm">{b.item_name}</TableCell>
              <TableCell className="text-gray-600 text-sm">{fmtShortDate(b.expiry_date)}</TableCell>
              <TableCell className="text-right font-semibold text-sm">{fmtQty(b.quantity)}</TableCell>
              <TableCell className="text-gray-600 text-sm">{b.stock_unit_name}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </SectionCard>
  );
}