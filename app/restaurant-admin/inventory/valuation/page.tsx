'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { DollarSign, Package, Layers, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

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

  const sorted = useMemo(
    () => [...rows].sort((a, b) => Number(b.stock_value || 0) - Number(a.stock_value || 0)),
    [rows]
  );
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
    return [...map.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.value - a.value);
  }, [rows]);

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Valuation
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
          On-hand value at weighted-average cost
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3  gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:pt-5">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-[#513012]/10 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5 text-[#513012]" />
              </div>
              <p className="text-xs text-gray-500">Total stock value</p>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#513012]">{fmtMoney(total)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:pt-5">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-[#513012]/10 flex items-center justify-center">
                <Package className="w-3.5 h-3.5 text-[#513012]" />
              </div>
              <p className="text-xs text-gray-500">Items with stock</p>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#513012]">{rows.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:pt-5">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-[#513012]/10 flex items-center justify-center">
                <Layers className="w-3.5 h-3.5 text-[#513012]" />
              </div>
              <p className="text-xs text-gray-500">Categories</p>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#513012]">{byCategory.length}</p>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-20 sm:h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* By Item */}
          <Card className="lg:col-span-2">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm sm:text-base font-semibold text-gray-800">By Item</h3>
                <span className="text-xs text-gray-400">{sorted.length} item{sorted.length === 1 ? '' : 's'}</span>
              </div>

              {sorted.length === 0 ? (
                <div className="text-center py-12 text-gray-400 text-sm">
                  No stock on hand yet.
                </div>
              ) : (
                <>
                  {/* MOBILE: Card View */}
                  <div className="md:hidden space-y-2.5">
                    {sorted.map(r => {
                      const pct = total > 0 ? (Number(r.stock_value || 0) / total) * 100 : 0;
                      return (
                        <div
                          key={r.id}
                          className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                        >
                          {/* Item name + value */}
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-sm text-gray-800 truncate">
                                {r.item_name}
                              </p>
                              <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                                {r.category_name || 'Uncategorized'}
                              </p>
                            </div>
                            <p className="font-bold text-sm text-[#513012] whitespace-nowrap">
                              {fmtMoney(r.stock_value)}
                            </p>
                          </div>

                          {/* Qty + Avg Cost */}
                          <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                            <div className="bg-gray-50 rounded-lg px-2.5 py-1.5">
                              <p className="text-[10px] text-gray-400 mb-0.5">Quantity</p>
                              <p className="text-gray-700 font-medium">
                                {fmtQty(r.quantity)}{' '}
                                <span className="text-gray-400 text-[10px] font-normal">
                                  {r.stock_unit_name}
                                </span>
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg px-2.5 py-1.5">
                              <p className="text-[10px] text-gray-400 mb-0.5">Avg Cost</p>
                              <p className="text-gray-700 font-medium">{fmtMoney(r.average_cost)}</p>
                            </div>
                          </div>

                          {/* % of total bar */}
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#513012] rounded-full transition-all"
                                style={{ width: `${Math.max(pct, 2)}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* DESKTOP: Table View */}
                  <div className="hidden md:block overflow-x-auto">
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
                        {sorted.map(r => (
                          <TableRow key={r.id} className="hover:bg-gray-50 transition">
                            <TableCell className="font-medium text-sm">{r.item_name}</TableCell>
                            <TableCell className="text-gray-600 text-sm">
                              {r.category_name || '—'}
                            </TableCell>
                            <TableCell className="text-right text-gray-700 text-sm">
                              {fmtQty(r.quantity)}{' '}
                              <span className="text-gray-400 text-xs">{r.stock_unit_name}</span>
                            </TableCell>
                            <TableCell className="text-right text-gray-600 text-sm">
                              {fmtMoney(r.average_cost)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-sm">
                              {fmtMoney(r.stock_value)}
                            </TableCell>
                            <TableCell className="text-right text-gray-500 text-xs">
                              {total > 0
                                ? ((Number(r.stock_value || 0) / total) * 100).toFixed(1)
                                : '0.0'}
                              %
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* By Category */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm sm:text-base font-semibold text-gray-800">By Category</h3>
                <span className="text-xs text-gray-400">
                  {byCategory.length} categor{byCategory.length === 1 ? 'y' : 'ies'}
                </span>
              </div>

              {byCategory.length === 0 ? (
                <p className="text-center py-8 text-gray-400 text-sm">No data</p>
              ) : (
                <div className="space-y-3.5">
                  {byCategory.map(c => {
                    const pct = total > 0 ? (c.value / total) * 100 : 0;
                    return (
                      <div key={c.name}>
                        <div className="flex justify-between items-center text-sm mb-1.5 gap-2">
                          <span className="text-gray-700 font-medium truncate">
                            {c.name}{' '}
                            <span className="text-gray-400 text-xs font-normal">({c.count})</span>
                          </span>
                          <span className="font-semibold text-[#513012] whitespace-nowrap">
                            {fmtMoney(c.value)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#513012] rounded-full transition-all"
                              style={{ width: `${Math.max(pct, 2)}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                            {pct.toFixed(1)}%
                          </span>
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