'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight, Plus, ChevronLeft, ChevronRight, Calendar,
  ListChecks, ArrowRight, Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { getList, postJson, fmtQty, fmtDate, statusColor, TRANSFER_STATUS, StockTransfer, TransferItem, InventoryItem, BranchBrief } from '@/lib/inventory';

const PAGE_SIZE = 30;

export default function TransfersPage() {
  useRequirePermission('inventoryTransfers');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [branches, setBranches] = useState<BranchBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [destination, setDestination] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<{ item: string; quantity: string }[]>([]);
  const [active, setActive] = useState<StockTransfer | null>(null);
  const [receiveQty, setReceiveQty] = useState<Record<number, string>>({});
  const [cancelling, setCancelling] = useState<StockTransfer | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, i, b] = await Promise.all([
        getList<StockTransfer>('/api/v1/inventory/transfers/', { page, page_size: PAGE_SIZE }),
        getList<InventoryItem>('/api/v1/inventory/items/?is_active=true'),
        getList<BranchBrief>('/api/v1/restaurant/branches/'),
      ]);
      setTransfers(t);
      const anyT = t as any;
      setTotalCount(anyT?.count ?? t.length ?? 0);
      setItems(i);
      setBranches(b);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load transfers');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setDestination('');
    setNote('');
    setLines([{ item: '', quantity: '' }]);
    setOpen(true);
  };

  const updateLine = (idx: number, patch: Partial<{ item: string; quantity: string }>) => {
    setLines(prev => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const create = async () => {
    if (!destination) {
      toast.error('Select a destination branch.');
      return;
    }
    const valid = lines.filter(l => l.item && Number(l.quantity) > 0);
    if (valid.length === 0) {
      toast.error('Add at least one line with a quantity.');
      return;
    }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/transfers/', {
        destination: Number(destination),
        note,
        items: valid.map(l => ({ item: Number(l.item), quantity: l.quantity })),
      });
      toast.success('Transfer requested');
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to request transfer');
    } finally {
      setSaving(false);
    }
  };

  const act = async (id: number, action: string, body?: unknown, successMsg?: string) => {
    try {
      await postJson(`/api/v1/inventory/transfers/${id}/${action}/`, body);
      if (successMsg) toast.success(successMsg);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Action failed');
    }
  };

  const openReceive = (t: StockTransfer) => {
    setActive(t);
    const q: Record<number, string> = {};
    t.items.forEach(it => {
      if (Number(it.received_quantity) > 0) q[it.id] = it.received_quantity;
    });
    setReceiveQty(q);
  };

  const receive = async () => {
    if (!active) return;
    const lines2 = active.items
      .filter(it => Number(receiveQty[it.id] ?? 0) > 0)
      .map(it => ({ transfer_item: it.id, quantity: receiveQty[it.id] }));
    if (lines2.length === 0) {
      toast.error('Enter a received quantity for at least one line.');
      return;
    }
    try {
      await postJson(`/api/v1/inventory/transfers/${active.id}/receive/`, lines2);
      toast.success('Transfer received — stock moved');
      setActive(null);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Receive failed');
    }
  };

  const cancel = async () => {
    if (!cancelling) return;
    try {
      await postJson(`/api/v1/inventory/transfers/${cancelling.id}/cancel/`, { reason: cancelReason });
      toast.success('Transfer cancelled');
      setCancelling(null);
      setCancelReason('');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Cancellation failed');
    }
  };

  const canReceive = (t: StockTransfer) => ['dispatched', 'partially_received'].includes(t.status);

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
            <ArrowLeftRight className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Transfers
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Move stock between branches — stock moves when the transfer is received
          </p>
        </div>
        <Button
          onClick={openNew}
          className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-1" /> Request Transfer
        </Button>
      </div>

      <Card>
        <CardContent className="px-3 sm:px-6 py-4">
          {loading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-24 sm:h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : transfers.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No transfers yet.
            </div>
          ) : (
            <>
              {/* MOBILE: Card view */}
              <div className="md:hidden space-y-2.5">
                {transfers.map(t => (
                  <div
                    key={t.id}
                    className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                  >
                    {/* Transfer # + status */}
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-gray-800 font-mono truncate">
                          {t.transfer_number}
                        </p>
                        <div className="flex items-center gap-1 mt-1 text-[11px] text-gray-600">
                          <span className="truncate">{t.source_name}</span>
                          <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">{t.destination_name}</span>
                        </div>
                      </div>
                      <Badge className={`${statusColor(t.status)} text-[10px] px-1.5 py-0 shrink-0`}>
                        {TRANSFER_STATUS[t.status] ?? t.status}
                      </Badge>
                    </div>

                    {/* Meta */}
                    <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-2 flex-wrap">
                      <span className="flex items-center gap-1">
                        <ListChecks className="w-3 h-3 shrink-0" />
                        {t.items.length} line{t.items.length === 1 ? '' : 's'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {fmtDate(t.created_on)}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-gray-50 flex-wrap">
                      {t.status === 'requested' && isAdmin && (
                        <Button
                          size="sm"
                          className="h-8 px-2 bg-green-600 hover:bg-green-700 text-xs"
                          onClick={() => act(t.id, 'approve', undefined, 'Transfer approved')}
                        >
                          Approve
                        </Button>
                      )}
                      {t.status === 'approved' && (
                        <Button
                          size="sm"
                          className="h-8 px-2 bg-[#513012] hover:bg-[#3f250e] text-xs"
                          onClick={() =>
                            act(t.id, 'dispatch', undefined, 'Transfer dispatched — stock deducted at source')
                          }
                        >
                          Dispatch
                        </Button>
                      )}
                      {canReceive(t) && (
                        <Button
                          size="sm"
                          className="h-8 px-2 bg-[#513012] hover:bg-[#3f250e] text-xs"
                          onClick={() => openReceive(t)}
                        >
                          Receive
                        </Button>
                      )}
                      {t.status === 'requested' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2 text-gray-600 border-gray-200 text-xs"
                          onClick={() => act(t.id, 'cancel', { reason: 'Cancelled by requester' }, 'Transfer cancelled')}
                        >
                          Cancel
                        </Button>
                      )}
                      {t.status === 'requested' && isAdmin && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2 text-red-600 border-red-200 text-xs"
                          onClick={() => {
                            setCancelling(t);
                            setCancelReason('');
                          }}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* DESKTOP: Table view */}
              <div className="hidden md:block overflow-x-auto">
                <Table className="min-w-[860px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Transfer #</TableHead>
                      <TableHead className="text-xs">From → To</TableHead>
                      <TableHead className="text-xs">Lines</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs">Created</TableHead>
                      <TableHead className="text-xs text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transfers.map(t => (
                      <TableRow key={t.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm font-mono">
                          {t.transfer_number}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {t.source_name} → {t.destination_name}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">{t.items.length}</TableCell>
                        <TableCell>
                          <Badge className={statusColor(t.status)}>
                            {TRANSFER_STATUS[t.status] ?? t.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {fmtDate(t.created_on)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {t.status === 'requested' && (
                              <>
                                {isAdmin && (
                                  <Button
                                    size="sm"
                                    className="h-7 px-2 bg-green-600 hover:bg-green-700"
                                    onClick={() => act(t.id, 'approve', undefined, 'Transfer approved')}
                                  >
                                    Approve
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2"
                                  onClick={() =>
                                    act(t.id, 'cancel', { reason: 'Cancelled by requester' }, 'Transfer cancelled')
                                  }
                                >
                                  Cancel
                                </Button>
                              </>
                            )}
                            {t.status === 'approved' && (
                              <Button
                                size="sm"
                                className="h-7 px-2 bg-[#513012] hover:bg-[#3f250e]"
                                onClick={() =>
                                  act(t.id, 'dispatch', undefined, 'Transfer dispatched — stock deducted at source')
                                }
                              >
                                Dispatch
                              </Button>
                            )}
                            {canReceive(t) && (
                              <Button
                                size="sm"
                                className="h-7 px-2 bg-[#513012] hover:bg-[#3f250e]"
                                onClick={() => openReceive(t)}
                              >
                                Receive
                              </Button>
                            )}
                            {t.status === 'requested' && isAdmin && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-red-600 border-red-200"
                                onClick={() => {
                                  setCancelling(t);
                                  setCancelReason('');
                                }}
                              >
                                Reject
                              </Button>
                            )}
                          </div>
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

      {/* CREATE TRANSFER DIALOG */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4" /> Request Transfer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Destination branch *</Label>
              <Select value={destination} onValueChange={setDestination}>
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map(b => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Note</Label>
              <Input
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div>
              <Label>Items *</Label>
              <div className="space-y-2 mt-1">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2">
                    <Select value={l.item} onValueChange={v => updateLine(idx, { item: v })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Item" />
                      </SelectTrigger>
                      <SelectContent>
                        {items.map(i => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            {i.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      step="0.001"
                      placeholder="Qty"
                      value={l.quantity}
                      onChange={e => updateLine(idx, { quantity: e.target.value })}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 w-9 p-0"
                      disabled={lines.length === 1}
                      onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}
                    >
                      ✕
                    </Button>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setLines(prev => [...prev, { item: '', quantity: '' }])}
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add line
                </Button>
              </div>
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
              onClick={create}
              disabled={saving}
              className="bg-[#513012] hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Requesting…' : 'Request Transfer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* RECEIVE DIALOG */}
      <Dialog open={!!active} onOpenChange={o => { if (!o) setActive(null); }}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">
              <span className="font-mono">{active?.transfer_number}</span>
              <br className="sm:hidden" />
              <span className="text-xs sm:text-sm text-gray-500 font-normal ml-0 sm:ml-2">
                {active?.source_name} → {active?.destination_name}
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {active && active.items.map((it: TransferItem) => (
              <div key={it.id} className="border border-gray-100 rounded-lg p-3">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="font-medium text-sm text-gray-800 truncate flex-1">
                    {it.item_name}
                  </span>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap text-right">
                    ordered {fmtQty(it.quantity)}
                    <br />
                    received {fmtQty(it.received_quantity)} {it.stock_unit_name}
                  </span>
                </div>
                {Number(it.outstanding_quantity) > 0 ? (
                  <div>
                    <Label className="text-[10px] text-gray-500">
                      Receiving now (max {fmtQty(it.outstanding_quantity)} {it.stock_unit_name})
                    </Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={receiveQty[it.id] ?? ''}
                      onChange={e => setReceiveQty({ ...receiveQty, [it.id]: e.target.value })}
                      className="mt-0.5"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-green-600 flex items-center gap-1">
                    <Package className="w-3 h-3" /> Fully received
                  </p>
                )}
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setActive(null)}
              className="flex-1 sm:flex-none"
            >
              Close
            </Button>
            <Button
              className="bg-[#513012] hover:bg-[#3f250e] flex-1 sm:flex-none"
              onClick={receive}
            >
              Receive Goods
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* REJECT DIALOG */}
      <Dialog open={!!cancelling} onOpenChange={o => { if (!o) setCancelling(null); }}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject transfer</DialogTitle>
          </DialogHeader>
          <div>
            <Label>Reason</Label>
            <Input
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              placeholder="Required"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setCancelling(null)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              onClick={cancel}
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