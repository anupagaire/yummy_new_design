'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Package, AlertTriangle, DollarSign, ClipboardCheck, Boxes, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';

import { useAuth } from '@/context/AuthContext';
import { fmtMoney, fmtQty, Txn, StockBalance } from '@/lib/inventory';

export default function InventoryDashboardPage() {
  useRequirePermission('inventory');
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ items: 0, lowStock: 0, value: 0, pending: 0 });
  const [lowStock, setLowStock] = useState<StockBalance[]>([]);
  const [recent, setRecent] = useState<Txn[]>([]);

  const canApprove = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsRes, stockRes, txnsRes, poRes, wastageRes, transferRes, countRes] = await Promise.all([
        apiFetch('/api/v1/inventory/items/?page_size=1'),
        apiFetch('/api/v1/inventory/stock/?low_stock=1&page_size=100'),
        apiFetch('/api/v1/inventory/transactions/?page_size=8'),
        apiFetch('/api/v1/inventory/purchase-orders/?status=submitted&page_size=1'),
        apiFetch('/api/v1/inventory/wastage/?status=submitted&page_size=1'),
        apiFetch('/api/v1/inventory/transfers/?status=requested&page_size=1'),
        apiFetch('/api/v1/inventory/stock-counts/?status=review&page_size=1'),
      ]);
      const itemsData = await itemsRes.json().catch(() => ({ count: 0 }));
      const stockData = await stockRes.json().catch(() => ({ results: [] }));
      const txnsData = await txnsRes.json().catch(() => ({ results: [] }));
      const countOf = async (r: Response) => (await r.json().catch(() => ({ count: 0 }))).count ?? 0;

      const lowList: StockBalance[] = stockData.results ?? [];
      setStats({
        items: itemsData.count ?? 0,
        lowStock: lowList.length,
        value: lowList.concat([]).reduce((acc, b) => acc + Number(b.stock_value || 0), 0),
        pending:
          (await countOf(poRes)) +
          (await countOf(wastageRes)) +
          (await countOf(transferRes)) +
          (await countOf(countRes)),
      });
      setLowStock(lowList.slice(0, 5));
      setRecent((txnsData.results ?? []).slice(0, 8));
    } catch {
      // cards stay at zero on error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const cards = [
    { label: 'Inventory Items', value: stats.items, icon: Package, href: '/restaurant-admin/inventory/items', color: 'text-[#513012] bg-[#513012]/5' },
    { label: 'Low Stock Alerts', value: stats.lowStock, icon: AlertTriangle, href: '/restaurant-admin/inventory/alerts', color: 'text-amber-600 bg-amber-50' },
    { label: 'Stock Value (top 100)', value: fmtMoney(stats.value), icon: DollarSign, href: '/restaurant-admin/inventory/valuation', color: 'text-green-600 bg-green-50' },
    { label: 'Pending Approvals', value: stats.pending, icon: ClipboardCheck, href: '/restaurant-admin/inventory/purchase-orders', color: 'text-blue-600 bg-blue-50' },
  ];

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <Package className="w-5 h-5 sm:w-6 sm:h-6" /> Inventory
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Stock, purchasing, recipes and movement</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map(card => (
          <Link key={card.label} href={card.href}>
            <Card className="hover:shadow-md transition-shadow h-full">
              <CardContent className="p-4 sm:p-5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${card.color}`}>
                  <card.icon className="w-4.5 h-4.5" />
                </div>
                {/* A div, not a <p>: Skeleton renders a div, and a block inside a
                    paragraph is invalid HTML that breaks hydration. */}
                <div className="text-xl sm:text-2xl font-bold text-gray-900 min-h-6">{loading ? <Skeleton className="h-6 w-16" /> : card.value}</div>
                <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">{card.label}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center justify-between">
              <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-600" /> Low Stock</span>
              <Link href="/restaurant-admin/inventory/alerts" className="text-xs text-[#513012] hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : lowStock.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No low-stock items 🎉</p>
            ) : (
              lowStock.map(b => (
                <div key={b.id} className="flex items-center justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
                  <span className="font-medium">{b.item_name}</span>
                  <span className="text-gray-500">{fmtQty(b.quantity)} {b.stock_unit_name}</span>
                  <Badge className="bg-red-100 text-red-700 text-[10px]">low</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center justify-between">
              <span className="flex items-center gap-2"><Boxes className="w-4 h-4 text-[#513012]" /> Recent Stock Movement</span>
              <Link href="/restaurant-admin/inventory/stock" className="text-xs text-[#513012] hover:underline flex items-center gap-1">
                Ledger <ArrowRight className="w-3 h-3" />
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : recent.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No stock movements yet</p>
            ) : (
              recent.map(t => (
                <div key={t.id} className="flex items-center justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{t.item_name} <span className="text-gray-400">· {t.transaction_type_label}</span></p>
                    <p className="text-[10px] text-gray-400">{new Date(t.created_on).toLocaleString()}</p>
                  </div>
                  <span className={`font-semibold ${Number(t.quantity) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {Number(t.quantity) > 0 ? '+' : ''}{fmtQty(t.quantity)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {canApprove && stats.pending > 0 && (
        <div className="p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs sm:text-sm">
          <strong>{stats.pending}</strong> document(s) waiting for approval — check Purchase Orders, Wastage, Stock Counts and Transfers.
        </div>
      )}
    </div>
  );
}