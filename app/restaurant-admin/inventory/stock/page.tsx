'use client';

import { useState, useEffect, useCallback, useMemo, useDeferredValue } from 'react';
import { Boxes, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { TablePagination } from '@/components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { getList, fmtQty, fmtMoney, fmtDate, TXN_TYPES, StockBalance, Txn, Category } from '@/lib/inventory';

const PAGE_SIZE = 30;

export default function StockPage() {
  useRequirePermission('inventoryStock');
  const { currentUser, canSeePrices } = useAuth();
  const isStaff = currentUser?.role?.toLowerCase() === 'staff';

  const [stock, setStock] = useState<StockBalance[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockSearch, setStockSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [txnType, setTxnType] = useState('all');
  const [txnSearch, setTxnSearch] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [txnPage, setTxnPage] = useState(1);

  // Filter on a deferred copy of the search text so a fast typist never blocks
  // the input on re-filtering (and re-rendering) the table between keystrokes.
  const deferredStockSearch = useDeferredValue(stockSearch);
  const deferredTxnSearch = useDeferredValue(txnSearch);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, t, c] = await Promise.all([
        getList<StockBalance>('/api/v1/inventory/stock/'),
        isStaff ? Promise.resolve([] as Txn[]) : getList<Txn>('/api/v1/inventory/transactions/'),
        // Categories only power the filter dropdown, so a role without view
        // access (e.g. the kitchen) must not lose the whole page over it.
        getList<Category>('/api/v1/inventory/categories/').catch(() => [] as Category[]),
      ]);
      setStock(s); setTxns(t); setCategories(c);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load stock');
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => { load(); }, [load]);

  const filteredStock = useMemo(() => {
    const q = deferredStockSearch.trim().toLowerCase();
    return stock.filter(b => {
      if (categoryFilter !== 'all' && b.category_name !== categoryFilter) return false;
      if (q && !(`${b.item_name} ${b.sku}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [stock, deferredStockSearch, categoryFilter]);

  const filteredTxns = useMemo(() => {
    const q = deferredTxnSearch.trim().toLowerCase();
    return txns.filter(t => {
      if (txnType !== 'all' && t.transaction_type !== txnType) return false;
      if (q && !(`${t.item_name} ${t.note}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [txns, txnType, deferredTxnSearch]);

  const lowCount = stock.filter(b => b.is_low).length;
  const outCount = stock.filter(b => Number(b.quantity) <= 0).length;
  const totalValue = stock.reduce((s, b) => s + Number(b.stock_value || 0), 0);

  // A window of rows per tab. The page is clamped so a shorter list (e.g. after
  // a search) can never leave the table showing an empty slice.
  const stockViewPage = Math.min(stockPage, Math.max(1, Math.ceil(filteredStock.length / PAGE_SIZE)));
  const stockTotalPages = Math.max(1, Math.ceil(filteredStock.length / PAGE_SIZE));
  const stockRangeStart = filteredStock.length === 0 ? 0 : (stockViewPage - 1) * PAGE_SIZE + 1;
  const stockRangeEnd = Math.min(stockViewPage * PAGE_SIZE, filteredStock.length);
  const pagedStock = useMemo(
    () => filteredStock.slice((stockViewPage - 1) * PAGE_SIZE, stockViewPage * PAGE_SIZE),
    [filteredStock, stockViewPage],
  );

  const txnViewPage = Math.min(txnPage, Math.max(1, Math.ceil(filteredTxns.length / PAGE_SIZE)));
  const txnTotalPages = Math.max(1, Math.ceil(filteredTxns.length / PAGE_SIZE));
  const txnRangeStart = filteredTxns.length === 0 ? 0 : (txnViewPage - 1) * PAGE_SIZE + 1;
  const txnRangeEnd = Math.min(txnViewPage * PAGE_SIZE, filteredTxns.length);
  const pagedTxns = useMemo(
    () => filteredTxns.slice((txnViewPage - 1) * PAGE_SIZE, txnViewPage * PAGE_SIZE),
    [filteredTxns, txnViewPage],
  );

  const stockStatus = (b: StockBalance) => {
    const qty = Number(b.quantity);
    if (qty <= 0) return <Badge className="bg-red-100 text-red-700 text-[10px]">Out of stock</Badge>;
    if (b.is_low) return <Badge className="bg-amber-100 text-amber-700 text-[10px]">Low</Badge>;
    return <Badge className="bg-green-100 text-green-700 text-[10px]">OK</Badge>;
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <Boxes className="w-5 h-5 sm:w-6 sm:h-6" /> Stock &amp; Ledger
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Current balances and the full stock movement ledger</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Items on hand</p><p className="text-xl sm:text-2xl font-bold text-[#513012]">{stock.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Low stock</p><p className="text-xl sm:text-2xl font-bold text-amber-600">{lowCount}</p></CardContent></Card>
        <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Out of stock</p><p className="text-xl sm:text-2xl font-bold text-red-600">{outCount}</p></CardContent></Card>
        {canSeePrices && (
          <Card><CardContent className="pt-4 sm:pt-5"><p className="text-xs text-gray-500">Stock value</p><p className="text-xl sm:text-2xl font-bold text-[#513012]">{fmtMoney(totalValue)}</p></CardContent></Card>
        )}
      </div>

      <Tabs defaultValue="stock">
        <TabsList>
          <TabsTrigger value="stock">Current Stock</TabsTrigger>
          <TabsTrigger value="ledger" disabled={isStaff}>Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="stock">
          <Card>
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-sm sm:text-base">Balances ({filteredStock.length})</CardTitle>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                    <Input value={stockSearch} onChange={e => { setStockSearch(e.target.value); setStockPage(1); }} placeholder="Search item / SKU…" className="pl-8 h-8 w-full sm:w-52 text-sm" />
                  </div>
                  <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setStockPage(1); }}>
                    <SelectTrigger className="h-8 w-full sm:w-44 text-sm"><SelectValue placeholder="Category" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
              {loading ? (
                <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <Table className="min-w-[760px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Item</TableHead>
                        <TableHead className="text-xs">SKU</TableHead>
                        <TableHead className="text-xs">Category</TableHead>
                        <TableHead className="text-right text-xs">Qty</TableHead>
                        <TableHead className="text-xs">Unit</TableHead>
                        {canSeePrices && <TableHead className="text-right text-xs">Avg Cost</TableHead>}
                        {canSeePrices && <TableHead className="text-right text-xs">Value</TableHead>}
                        <TableHead className="text-xs">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStock.length === 0 ? (
                        <TableRow><TableCell colSpan={canSeePrices ? 8 : 6} className="text-center py-10 text-gray-400 text-sm">No stock found.</TableCell></TableRow>
                      ) : pagedStock.map(b => (
                        <TableRow key={b.id} className="hover:bg-gray-50 transition">
                          <TableCell className="font-medium text-sm">{b.item_name}</TableCell>
                          <TableCell className="text-gray-600 text-sm">{b.sku || '—'}</TableCell>
                          <TableCell className="text-gray-600 text-sm">{b.category_name || '—'}</TableCell>
                          <TableCell className={`text-right font-semibold text-sm ${Number(b.quantity) <= 0 ? 'text-red-600' : Number(b.quantity) < Number(b.minimum_stock || b.reorder_level || 0) ? 'text-amber-600' : ''}`}>{fmtQty(b.quantity)}</TableCell>
                          <TableCell className="text-gray-600 text-sm">{b.stock_unit_name}</TableCell>
                          {canSeePrices && <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(b.average_cost)}</TableCell>}
                          {canSeePrices && <TableCell className="text-right text-gray-700 text-sm">{fmtMoney(b.stock_value)}</TableCell>}
                          <TableCell>{stockStatus(b)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <TablePagination
                  page={stockViewPage}
                  totalPages={stockTotalPages}
                  totalCount={filteredStock.length}
                  rangeStart={stockRangeStart}
                  rangeEnd={stockRangeEnd}
                  onPage={setStockPage}
                />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-sm sm:text-base">Transactions ({filteredTxns.length})</CardTitle>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                    <Input value={txnSearch} onChange={e => { setTxnSearch(e.target.value); setTxnPage(1); }} placeholder="Search item / note…" className="pl-8 h-8 w-full sm:w-52 text-sm" />
                  </div>
                  <Select value={txnType} onValueChange={(v) => { setTxnType(v); setTxnPage(1); }}>
                    <SelectTrigger className="h-8 w-full sm:w-44 text-sm"><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All types</SelectItem>
                      {TXN_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
              {loading ? (
                <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <Table className="min-w-[860px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Date</TableHead>
                        <TableHead className="text-xs">Item</TableHead>
                        <TableHead className="text-xs">Type</TableHead>
                        <TableHead className="text-right text-xs">Qty</TableHead>
                        {canSeePrices && <TableHead className="text-right text-xs">Unit Cost</TableHead>}
                        {canSeePrices && <TableHead className="text-right text-xs">Total</TableHead>}
                        <TableHead className="text-right text-xs">Balance After</TableHead>
                        <TableHead className="text-xs">Actor</TableHead>
                        <TableHead className="text-xs">Batch</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTxns.length === 0 ? (
                        <TableRow><TableCell colSpan={canSeePrices ? 9 : 7} className="text-center py-10 text-gray-400 text-sm">No movements recorded yet.</TableCell></TableRow>
                      ) : pagedTxns.map(t => (
                        <TableRow key={t.id} className="hover:bg-gray-50 transition">
                          <TableCell className="text-gray-600 text-xs whitespace-nowrap">{fmtDate(t.created_on)}</TableCell>
                          <TableCell className="font-medium text-sm">{t.item_name}</TableCell>
                          <TableCell><Badge className="bg-blue-100 text-blue-700 text-[10px]">{t.transaction_type_label}</Badge></TableCell>
                          <TableCell className={`text-right font-semibold text-sm ${Number(t.quantity) < 0 ? 'text-red-600' : 'text-green-600'}`}>{Number(t.quantity) > 0 ? '+' : ''}{fmtQty(t.quantity)}</TableCell>
                          {canSeePrices && <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(t.unit_cost)}</TableCell>}
                          {canSeePrices && <TableCell className="text-right text-gray-600 text-sm">{fmtMoney(t.total_cost)}</TableCell>}
                          <TableCell className="text-right text-gray-700 text-sm">{fmtQty(t.balance_after)}</TableCell>
                          <TableCell className="text-gray-600 text-xs">{t.actor_name || '—'}</TableCell>
                          <TableCell className="text-gray-600 text-xs">{t.batch_number || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <TablePagination
                  page={txnViewPage}
                  totalPages={txnTotalPages}
                  totalCount={filteredTxns.length}
                  rangeStart={txnRangeStart}
                  rangeEnd={txnRangeEnd}
                  onPage={setTxnPage}
                />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}