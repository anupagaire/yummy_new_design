'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Plus, Eye, CheckCircle2, Send, XCircle, Lock,
  ChevronLeft, ChevronRight, Truck, Calendar, Hash, ListChecks
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { getList, postJson, fmtQty, fmtMoney, fmtDate, PO_STATUS, statusColor, Unit, Supplier, InventoryItem, PurchaseOrder, POItem } from '@/lib/inventory';

interface LineDraft { item: string; quantity: string; unit_cost: string; note: string }

const PAGE_SIZE = 30;

export default function PurchaseOrdersPage() {
  useRequirePermission('inventoryPurchaseOrders');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [rows, setRows] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PurchaseOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ supplier: '', notes: '', expected_date: '' });
  const [lines, setLines] = useState<LineDraft[]>([{ item: '', quantity: '', unit_cost: '', note: '' }]);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, s, i] = await Promise.all([
        getList<PurchaseOrder>('/api/v1/inventory/purchase-orders/', { page, page_size: PAGE_SIZE }),
        getList<Supplier>('/api/v1/inventory/suppliers/'),
        getList<InventoryItem>('/api/v1/inventory/items/'),
      ]);
      setRows(p);
      const anyP = p as any;
      setTotalCount(anyP?.count ?? p.length ?? 0);
      setSuppliers(s);
      setItems(i);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load purchase orders');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const setLine = (idx: number, patch: Partial<LineDraft>) =>
    setLines(lines.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const createPo = async () => {
    if (!form.supplier) { toast.error('Select a supplier.'); return; }
    const validLines = lines.filter(l => l.item && Number(l.quantity) > 0 && l.unit_cost !== '');
    if (validLines.length === 0) { toast.error('Add at least one item line.'); return; }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/purchase-orders/', {
        supplier: Number(form.supplier),
        notes: form.notes,
        expected_date: form.expected_date || null,
        items: validLines.map(l => ({
          item: Number(l.item), quantity: l.quantity, unit_cost: l.unit_cost, note: l.note,
        })),
      });
      toast.success('Purchase order created (draft)');
      setCreateOpen(false);
      setForm({ supplier: '', notes: '', expected_date: '' });
      setLines([{ item: '', quantity: '', unit_cost: '', note: '' }]);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to create PO');
    } finally {
      setSaving(false);
    }
  };

  const act = async (po: PurchaseOrder, action: string, extra?: Record<string, unknown>) => {
    try {
      await postJson(`/api/v1/inventory/purchase-orders/${po.id}/${action}/`, extra ?? {});
      toast.success(`PO ${action} successful`);
      if (detail?.id === po.id) {
        const fresh = rows.find(r => r.id === po.id) ?? po;
        setDetail({ ...fresh, status: action === 'approve' ? 'approved' : fresh.status });
      }
      load();
    } catch (e: any) {
      toast.error(e.message || `Failed to ${action} PO`);
    }
  };

  const cancelPo = async (po: PurchaseOrder) => {
    const r = await Swal.fire({
      title: 'Cancel PO?',
      text: po.po_number,
      icon: 'warning',
      input: 'text',
      inputLabel: 'Reason (optional)',
      showCancelButton: true,
      confirmButtonText: 'Cancel PO',
    });
    if (!r.isConfirmed) return;
    await act(po, 'cancel', { reason: r.value ?? '' });
  };

  const statusBadge = (s: string) => (
    <Badge className={`${statusColor(s)} text-[10px]`}>{PO_STATUS[s] ?? s}</Badge>
  );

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
            <FileText className="w-5 h-5 sm:w-6 sm:h-6" /> Purchase Orders
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Order from suppliers — stock only changes when goods are received
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-1" /> New Purchase Order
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
          ) : rows.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No purchase orders yet.
            </div>
          ) : (
            <>
              {/* MOBILE: Card view */}
              <div className="md:hidden space-y-2.5">
                {rows.map(po => (
                  <div
                    key={po.id}
                    className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                  >
                    {/* PO# + status */}
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-gray-800 font-mono truncate">
                          {po.po_number}
                        </p>
                        <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1">
                          <Truck className="w-3 h-3 shrink-0" />
                          <span className="truncate">{po.supplier_name}</span>
                        </p>
                      </div>
                      {statusBadge(po.status)}
                    </div>

                    {/* Meta */}
                    <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-2 flex-wrap">
                      <span className="flex items-center gap-1">
                        <ListChecks className="w-3 h-3 shrink-0" />
                        {po.items.length} line{po.items.length === 1 ? '' : 's'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {fmtDate(po.created_on)}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-gray-50 flex-wrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-[#513012] hover:bg-[#513012]/10 text-xs"
                        onClick={() => setDetail(po)}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        View
                      </Button>
                      {po.status === 'draft' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-blue-600 hover:bg-blue-50 text-xs"
                          onClick={() => act(po, 'submit')}
                        >
                          <Send className="h-3.5 w-3.5 mr-1" />
                          Submit
                        </Button>
                      )}
                      {po.status === 'submitted' && isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-green-600 hover:bg-green-50 text-xs"
                          onClick={() => act(po, 'approve')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Approve
                        </Button>
                      )}
                      {(po.status === 'received' || po.status === 'partially_received') && isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-gray-600 hover:bg-gray-100 text-xs"
                          onClick={() => act(po, 'close')}
                        >
                          <Lock className="h-3.5 w-3.5 mr-1" />
                          Close
                        </Button>
                      )}
                      {['draft', 'submitted', 'approved'].includes(po.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-red-600 hover:bg-red-50 text-xs"
                          onClick={() => cancelPo(po)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* DESKTOP: Table view */}
              <div className="hidden md:block overflow-x-auto">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">PO Number</TableHead>
                      <TableHead className="text-xs">Supplier</TableHead>
                      <TableHead className="text-xs">Lines</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs">Created</TableHead>
                      <TableHead className="text-right text-xs">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(po => (
                      <TableRow key={po.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm font-mono">
                          {po.po_number}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">{po.supplier_name}</TableCell>
                        <TableCell className="text-gray-600 text-sm">{po.items.length}</TableCell>
                        <TableCell>{statusBadge(po.status)}</TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {fmtDate(po.created_on)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[#513012] hover:bg-[#513012]/10"
                              onClick={() => setDetail(po)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {po.status === 'draft' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-blue-600 hover:bg-blue-50"
                                title="Submit"
                                onClick={() => act(po, 'submit')}
                              >
                                <Send className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {po.status === 'submitted' && isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-green-600 hover:bg-green-50"
                                title="Approve"
                                onClick={() => act(po, 'approve')}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {(po.status === 'received' || po.status === 'partially_received') && isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-gray-600 hover:bg-gray-100"
                                title="Close"
                                onClick={() => act(po, 'close')}
                              >
                                <Lock className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {['draft', 'submitted', 'approved'].includes(po.status) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-red-600 hover:bg-red-50"
                                title="Cancel"
                                onClick={() => cancelPo(po)}
                              >
                                <XCircle className="h-3.5 w-3.5" />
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

      {/* CREATE PO DIALOG */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>New Purchase Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Supplier *</Label>
              <Select value={form.supplier} onValueChange={v => setForm({ ...form, supplier: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.filter(s => s.is_active).map(s => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Expected Date</Label>
              <Input
                type="date"
                value={form.expected_date}
                onChange={e => setForm({ ...form, expected_date: e.target.value })}
              />
            </div>

            <div>
              <Label>Items (quantities in purchase units)</Label>
              <div className="space-y-2 mt-1">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <Select value={l.item} onValueChange={v => setLine(idx, { item: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Item" />
                        </SelectTrigger>
                        <SelectContent>
                          {items.filter(i => i.is_active).map(i => (
                            <SelectItem key={i.id} value={String(i.id)}>
                              {i.name} ({i.purchase_unit_name})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        placeholder="Qty"
                        value={l.quantity}
                        onChange={e => setLine(idx, { quantity: e.target.value })}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        placeholder="Cost"
                        value={l.unit_cost}
                        onChange={e => setLine(idx, { unit_cost: e.target.value })}
                      />
                    </div>
                    <div className="col-span-1 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-500 hover:bg-red-50"
                        disabled={lines.length === 1}
                        onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                      >
                        ✕
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setLines([...lines, { item: '', quantity: '', unit_cost: '', note: '' }])
                  }
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add line
                </Button>
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                rows={3}
                placeholder="Any additional details…"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              onClick={createPo}
              disabled={saving}
              className="bg-[#513012] hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Creating…' : 'Create PO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DETAIL DIALOG */}
      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono">{detail.po_number}</span>
                  {statusBadge(detail.status)}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                {/* Meta info */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <p className="text-[10px] text-gray-400 mb-0.5 flex items-center gap-1">
                      <Truck className="w-3 h-3" /> Supplier
                    </p>
                    <p className="text-gray-700 font-medium text-sm truncate">
                      {detail.supplier_name}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <p className="text-[10px] text-gray-400 mb-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Created
                    </p>
                    <p className="text-gray-700 font-medium text-sm">
                      {fmtDate(detail.created_on)}
                    </p>
                  </div>
                  {detail.expected_date && (
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-[10px] text-gray-400 mb-0.5 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Expected
                      </p>
                      <p className="text-gray-700 font-medium text-sm">
                        {detail.expected_date}
                      </p>
                    </div>
                  )}
                  {detail.supplier_reference && (
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-[10px] text-gray-400 mb-0.5 flex items-center gap-1">
                        <Hash className="w-3 h-3" /> Reference
                      </p>
                      <p className="text-gray-700 font-medium text-sm truncate">
                        {detail.supplier_reference}
                      </p>
                    </div>
                  )}
                </div>

                {/* Items - MOBILE cards, DESKTOP table */}
                <div>
                  <p className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                    <ListChecks className="w-3.5 h-3.5" /> Items ({detail.items.length})
                  </p>

                  {/* Mobile: cards */}
                  <div className="sm:hidden space-y-2">
                    {detail.items.map((it: POItem) => (
                      <div
                        key={it.id}
                        className="bg-white border border-gray-100 rounded-lg p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <p className="font-medium text-sm text-gray-800 truncate">
                            {it.item_name}
                          </p>
                          <p className="font-semibold text-sm text-[#513012] whitespace-nowrap">
                            {fmtMoney(it.line_total)}
                          </p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <div>
                            <p className="text-gray-400">Qty</p>
                            <p className="text-gray-700 font-medium">
                              {fmtQty(it.quantity)} {it.purchase_unit_name}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-400">Cost</p>
                            <p className="text-gray-700 font-medium">
                              {fmtMoney(it.unit_cost)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-400">Received</p>
                            <p className="text-gray-700 font-medium">
                              {fmtQty(it.received_quantity)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop: table */}
                  <div className="hidden sm:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Item</TableHead>
                          <TableHead className="text-xs">Qty</TableHead>
                          <TableHead className="text-xs">Cost</TableHead>
                          <TableHead className="text-xs">Received</TableHead>
                          <TableHead className="text-right text-xs">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.items.map((it: POItem) => (
                          <TableRow key={it.id}>
                            <TableCell className="text-sm">{it.item_name}</TableCell>
                            <TableCell className="text-sm">
                              {fmtQty(it.quantity)} {it.purchase_unit_name}
                            </TableCell>
                            <TableCell className="text-sm">{fmtMoney(it.unit_cost)}</TableCell>
                            <TableCell className="text-sm">
                              {fmtQty(it.received_quantity)}
                            </TableCell>
                            <TableCell className="text-right text-sm font-medium">
                              {fmtMoney(it.line_total)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {detail.notes && (
                  <div className="bg-amber-50 border border-amber-100 rounded-lg p-2.5">
                    <p className="text-[10px] text-amber-700 font-semibold mb-0.5">Notes</p>
                    <p className="text-gray-700 text-xs">{detail.notes}</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-gray-100">
                  {detail.status === 'draft' && (
                    <Button size="sm" variant="outline" onClick={() => act(detail, 'submit')}>
                      <Send className="w-3.5 h-3.5 mr-1" /> Submit
                    </Button>
                  )}
                  {detail.status === 'submitted' && isAdmin && (
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => act(detail, 'approve')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                    </Button>
                  )}
                  {['draft', 'submitted', 'approved'].includes(detail.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      onClick={() => cancelPo(detail)}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}