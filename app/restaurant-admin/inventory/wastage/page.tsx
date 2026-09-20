'use client';

import { useState, useEffect, useCallback } from 'react';
import { Trash2, Plus, ChevronLeft, ChevronRight, User, Calendar, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { getList, postJson, fmtQty, fmtDate, statusColor, WASTAGE_STATUS, WASTAGE_REASONS, Wastage, InventoryItem, StockBalance } from '@/lib/inventory';

const PAGE_SIZE = 30;

export default function WastagePage() {
  useRequirePermission('inventoryWastage');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [items, setItems] = useState<InventoryItem[]>([]);
  /** Stock on hand per item id — the picker only offers items with stock. */
  const [balances, setBalances] = useState<Record<number, number>>({});
  const [wastages, setWastages] = useState<Wastage[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('spoilage');
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState<Wastage | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [w, i, s] = await Promise.all([
        getList<Wastage>('/api/v1/inventory/wastage/', { page, page_size: PAGE_SIZE }),
        getList<InventoryItem>('/api/v1/inventory/items/?is_active=true'),
        getList<StockBalance>('/api/v1/inventory/stock/'),
      ]);
      setWastages(w);
      const anyW = w as any;
      setTotalCount(anyW?.count ?? w.length ?? 0);
      setItems(i);
      setBalances(
        Object.fromEntries(s.map(b => [b.item, Number(b.quantity) || 0])),
      );
    } catch (e: any) {
      toast.error(e.message || 'Failed to load wastage');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setItem('');
    setQuantity('');
    setReason('spoilage');
    setNote('');
    setOpen(true);
  };

  const submit = async () => {
    if (!item) { toast.error('Select an item.'); return; }
    if (!Number(quantity) || Number(quantity) <= 0) { toast.error('Enter a valid quantity.'); return; }
    if (Number(quantity) > (balances[Number(item)] ?? 0)) {
      toast.error(
        `Only ${fmtQty(balances[Number(item)] ?? 0)} ${
          items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'
        } in stock.`
      );
      return;
    }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/wastage/', { item: Number(item), quantity, reason, note });
      toast.success('Wastage logged — pending approval');
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to log wastage');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (w: Wastage) => {
    try {
      await postJson(`/api/v1/inventory/wastage/${w.id}/approve/`);
      toast.success('Wastage approved — stock adjusted');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Approval failed');
    }
  };

  const reject = async () => {
    if (!rejecting) return;
    try {
      await postJson(`/api/v1/inventory/wastage/${rejecting.id}/reject/`, { reason: rejectReason });
      toast.success('Wastage rejected');
      setRejecting(null);
      setRejectReason('');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Rejection failed');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageNumbers = (() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pages.push(i);
      }
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  })();

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <Trash2 className="w-5 h-5 sm:w-6 sm:h-6" /> Wastage
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Log spoilage / damage — stock is removed on approval
          </p>
        </div>
        <Button
          onClick={openNew}
          className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-1" /> Log Wastage
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2">
          <CardTitle className="text-sm sm:text-base">
            Wastage reports{' '}
            <span className="text-xs text-gray-400 font-normal">({totalCount})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4">
          {loading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-24 sm:h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : wastages.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No wastage logged yet.
            </div>
          ) : (
            <>
              {/* MOBILE: Card view */}
              <div className="md:hidden space-y-2.5">
                {wastages.map(w => {
                  const canAct = isAdmin && w.status === 'submitted';
                  return (
                    <div
                      key={w.id}
                      className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                    >
                      {/* Item name + status */}
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm text-gray-800 truncate">
                            {w.item_name}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            <span className="font-medium text-gray-700">
                              {fmtQty(w.quantity)} {w.stock_unit_name}
                            </span>
                            {' · '}
                            {w.reason_label}
                          </p>
                        </div>
                        <Badge
                          className={`${statusColor(w.status)} text-[10px] px-1.5 py-0 shrink-0`}
                        >
                          {WASTAGE_STATUS[w.status] ?? w.status}
                        </Badge>
                      </div>

                      {/* Meta row: reporter + date */}
                      <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-2 flex-wrap">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 shrink-0" />
                          <span className="truncate">{w.created_by_name || '—'}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 shrink-0" />
                          {fmtDate(w.created_on)}
                        </span>
                      </div>

                      {/* Admin actions */}
                      {canAct && (
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-50">
                          <Button
                            size="sm"
                            className="h-8 px-3 bg-green-600 hover:bg-green-700 text-xs"
                            onClick={() => approve(w)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-3 text-red-600 border-red-200 text-xs"
                            onClick={() => {
                              setRejecting(w);
                              setRejectReason('');
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP: Table view */}
              <div className="hidden md:block overflow-x-auto">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Item</TableHead>
                      <TableHead className="text-xs">Qty</TableHead>
                      <TableHead className="text-xs">Reason</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs">Reported By</TableHead>
                      <TableHead className="text-xs">Date</TableHead>
                      <TableHead className="text-xs text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wastages.map(w => (
                      <TableRow key={w.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm">{w.item_name}</TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {fmtQty(w.quantity)} {w.stock_unit_name}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">{w.reason_label}</TableCell>
                        <TableCell>
                          <Badge className={statusColor(w.status)}>
                            {WASTAGE_STATUS[w.status] ?? w.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {w.created_by_name || '—'}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {fmtDate(w.created_on)}
                        </TableCell>
                        <TableCell className="text-right">
                          {isAdmin && w.status === 'submitted' && (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                className="h-7 px-2 bg-green-600 hover:bg-green-700"
                                onClick={() => approve(w)}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-red-600 border-red-200"
                                onClick={() => {
                                  setRejecting(w);
                                  setRejectReason('');
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* PAGINATION */}
              {totalPages > 1 && (
                <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs text-gray-500 order-2 sm:order-1">
                    Showing <span className="font-medium text-gray-700">{rangeStart}–{rangeEnd}</span>{' '}
                    of <span className="font-medium text-gray-700">{totalCount}</span>
                  </p>

                  <div className="flex items-center gap-1 order-1 sm:order-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 sm:px-3 text-xs"
                      disabled={page === 1}
                      onClick={() => goToPage(page - 1)}
                    >
                      <ChevronLeft className="h-3.5 w-3.5 sm:mr-1" />
                      <span className="hidden sm:inline">Prev</span>
                    </Button>

                    <div className="flex items-center gap-1">
                      {pageNumbers.map((p, i) =>
                        typeof p === 'number' ? (
                          <Button
                            key={i}
                            variant={p === page ? 'default' : 'outline'}
                            size="sm"
                            className={`h-8 w-8 p-0 text-xs ${
                              p === page
                                ? 'bg-[#513012] hover:bg-[#3f250e] text-white'
                                : 'text-gray-600'
                            }`}
                            onClick={() => goToPage(p)}
                          >
                            {p}
                          </Button>
                        ) : (
                          <span key={i} className="px-1 text-gray-400 text-xs">
                            {p}
                          </span>
                        )
                      )}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 sm:px-3 text-xs"
                      disabled={page === totalPages}
                      onClick={() => goToPage(page + 1)}
                    >
                      <span className="hidden sm:inline">Next</span>
                      <ChevronRight className="h-3.5 w-3.5 sm:ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* LOG WASTAGE DIALOG */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="w-4 h-4" /> Log Wastage
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Item *</Label>
              <Select value={item} onValueChange={setItem}>
                <SelectTrigger>
                  <SelectValue placeholder="Select item in stock" />
                </SelectTrigger>
                <SelectContent>
                  {items
                    .filter(i => (balances[i.id] ?? 0) > 0)
                    .map(i => (
                      <SelectItem key={i.id} value={String(i.id)}>
                        {i.name} ({i.stock_unit_name}) · {fmtQty(balances[i.id])} in stock
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {items.length > 0 && items.every(i => (balances[i.id] ?? 0) <= 0) && (
                <p className="text-[11px] text-amber-700 mt-1">
                  No items currently have stock to waste.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>
                  Quantity (
                  {items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'}) *
                </Label>
                <Input
                  type="number"
                  step="0.001"
                  value={quantity}
                  onChange={e => setQuantity(e.target.value)}
                />
                {item && (
                  <p className="text-[11px] text-gray-500 mt-1">
                    Available: {fmtQty(balances[Number(item)] ?? 0)}{' '}
                    {items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'}
                  </p>
                )}
              </div>
              <div>
                <Label>Reason *</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WASTAGE_REASONS.map(r => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Note</Label>
              <Input
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Optional details"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              onClick={submit}
              disabled={saving}
              className="bg-[#513012] text-white hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Saving…' : 'Submit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* REJECT DIALOG */}
      <Dialog
        open={!!rejecting}
        onOpenChange={o => {
          if (!o) setRejecting(null);
        }}
      >
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject wastage</DialogTitle>
          </DialogHeader>
          <div>
            <Label>Reason</Label>
            <Input
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Required"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setRejecting(null)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              onClick={reject}
              className="bg-red-600 hover:bg-red-700 flex-1 sm:flex-none"
            >
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}