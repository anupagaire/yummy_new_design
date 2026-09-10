'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { DollarSign, Package } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import toast from 'react-hot-toast';
import { apiFetch } from '@/lib/api';
import { fmtQty, fmtMoney, StockBalance, ReportResponse } from '@/lib/inventory';

export default function ValuationPage() {
  useRequirePermission('inventoryValuation');

  const [rows, setRows] = useState<StockBalance[]>([]);
  const [summary, setSummary] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/v1/inventory/reports/?type=valuation&page_size=100');
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? `Request failed (${res.status})`);
      const data: ReportResponse<StockBalance> = await res.json();
      setRows(data.rows ?? []);
      setSummary(data.summary ?? {});
    } catch (e: any) {
      toast.error(e.message || 'Failed to load valuation');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(() => [...rows].sort((a, b) => Number(b.stock_value || 0) - Number(a.stock_value || 0)), [rows]);
  const total = Number(summary.total_value ?? 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, { value: number; count: number }>();
    rows.forEach(r => {
      const key = r.category_name || 'Uncategorized';
      const cur = map.get(key) ?? { value: 0, count: 0 };
      cur.value += Number(r.stock_value || 0);
      cur.count += 1;
      map.set(key, cur);
    });
    return [...map.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.value - a.value);
  }, [rows]);

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Valuation
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">On-hand value at weighted-average cost</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Total stock value</p><p className="text-xl sm:text-2xl font-bold text-[#513012]">{fmtMoney(total)}</p></CardContent></Card>
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Items with stock</p><p className="text-xl sm:text-2xl font-bold text-[#513012] flex items-center gap-2"><Package className="w-5 h-5" /> {rows.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Categories</p><p className="text-xl sm:text-2xl font-bold text-[#513012]">{byCategory.length}</p></CardContent></Card>
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <Card className="lg:col-span-2">
            <CardContent className="p-4 sm:p-6">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">By Item</h3>
              <div className="overflow-x-auto">
                <Table className="min-w-[680px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Item</TableHead>
                      <TableHead className="text-xs">Category</TableHead>
                      <TableHead className="text-right text-xs">Qty</TableHead>
                      <TableHead className="text-right text-xs">Avg Cost</TableHead>
                      <TableHead className="text-right text-xs">Value</TableHead>
                      <TableHead className="text-right text-xs">% of Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sorted.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No stock on hand yet.</TableCell></TableRow>
                    ) : sorted.map(r => (
                      <TableRow key={r.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm">{r.item_name}</TableCell>
                        <TableCell className="text-gray-600 text-sm">{r.category_name || '—'}</TableCell>
                        <TableCell className="text-right text-gray-700 text-sm">{fmtQty(r.quantity)} <span className="text-gray-400 text-xs">{r.stock_unit_name}</span></TableCell>
                        <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(r.average_cost)}</TableCell>
                        <TableCell className="text-right font-semibold text-sm">{fmtMoney(r.stock_value)}</TableCell>
                        <TableCell className="text-right text-gray-500 text-xs">{total > 0 ? ((Number(r.stock_value || 0) / total) * 100).toFixed(1) : '0.0'}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:p-6">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">By Category</h3>
              {byCategory.length === 0 ? (
                <p className="text-center py-8 text-gray-400 text-sm">No data</p>
              ) : (
                <div className="space-y-3">
                  {byCategory.map(c => {
                    const pct = total > 0 ? (c.value / total) * 100 : 0;
                    return (
                      <div key={c.name}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 font-medium">{c.name} <span className="text-gray-400 text-xs">({c.count})</span></span>
                          <span className="font-semibold text-[#513012]">{fmtMoney(c.value)}</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#513012] rounded-full" style={{ width: `${Math.max(pct, 2)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}