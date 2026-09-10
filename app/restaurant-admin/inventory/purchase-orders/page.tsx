'use client';

import { useState, useEffect, useCallback } from 'react';
import { FileText, Plus, Eye, CheckCircle2, Send, XCircle, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { getList, postJson, fmtQty, fmtMoney, fmtDate, PO_STATUS, statusColor, Unit, Supplier, InventoryItem, PurchaseOrder, POItem } from '@/lib/inventory';

interface LineDraft { item: string; quantity: string; unit_cost: string; note: string }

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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, s, i] = await Promise.all([
        getList<PurchaseOrder>('/api/v1/inventory/purchase-orders/'),
        getList<Supplier>('/api/v1/inventory/suppliers/'),
        getList<InventoryItem>('/api/v1/inventory/items/'),
      ]);
      setRows(p); setSuppliers(s); setItems(i);
    } catch (e: any) { toast.error(e.message || 'Failed to load purchase orders'); }
    finally { setLoading(false); }
  }, []);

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
    } catch (e: any) { toast.error(e.message || 'Failed to create PO'); }
    finally { setSaving(false); }
  };

  const act = async (po: PurchaseOrder, action: string, extra?: Record<string, unknown>) => {
    try {
      await postJson(`/api/v1/inventory/purchase-orders/${po.id}/${action}/`, extra ?? {});
      toast.success(`PO ${action} successful`);
      if (detail?.id === po.id) { const fresh = rows.find(r => r.id === po.id) ?? po; setDetail({ ...fresh, status: action === 'approve' ? 'approved' : fresh.status }); }
      load();
    } catch (e: any) { toast.error(e.message || `Failed to ${action} PO`); }
  };

  const cancelPo = async (po: PurchaseOrder) => {
    const r = await Swal.fire({ title: 'Cancel PO?', text: po.po_number, icon: 'warning', input: 'text', inputLabel: 'Reason (optional)', showCancelButton: true, confirmButtonText: 'Cancel PO' });
    if (!r.isConfirmed) return;
    await act(po, 'cancel', { reason: r.value ?? '' });
  };

  const statusBadge = (s: string) => <Badge className={`${statusColor(s)} text-[10px]`}>{PO_STATUS[s] ?? s}</Badge>;

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <FileText className="w-5 h-5 sm:w-6 sm:h-6" /> Purchase Orders
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Order from suppliers — stock only changes when goods are received</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> New Purchase Order
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">All Purchase Orders ({rows.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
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
                  {rows.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No purchase orders yet.</TableCell></TableRow>
                  ) : rows.map(po => (
                    <TableRow key={po.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{po.po_number}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{po.supplier_name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{po.items.length}</TableCell>
                      <TableCell>{statusBadge(po.status)}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtDate(po.created_on)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-[#513012] hover:bg-[#513012]/10" onClick={() => setDetail(po)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {po.status === 'draft' && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-blue-600 hover:bg-blue-50" title="Submit" onClick={() => act(po, 'submit')}>
                              <Send className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {po.status === 'submitted' && isAdmin && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-green-600 hover:bg-green-50" title="Approve" onClick={() => act(po, 'approve')}>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {(po.status === 'received' || po.status === 'partially_received') && isAdmin && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-gray-600 hover:bg-gray-100" title="Close" onClick={() => act(po, 'close')}>
                              <Lock className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {['draft', 'submitted', 'approved'].includes(po.status) && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-red-600 hover:bg-red-50" title="Cancel" onClick={() => cancelPo(po)}>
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
          )}
        </CardContent>
      </Card>

      {/* Create */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Purchase Order</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Supplier *</Label>
              <Select value={form.supplier || undefined} onValueChange={v => setForm({ ...form, supplier: v })}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>{suppliers.filter(s => s.is_active).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Expected Date</Label><Input type="date" value={form.expected_date} onChange={e => setForm({ ...form, expected_date: e.target.value })} /></div>

            <div>
              <Label>Items (quantities in purchase units)</Label>
              <div className="space-y-2 mt-1">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <Select value={l.item || undefined} onValueChange={v => setLine(idx, { item: v })}>
                        <SelectTrigger><SelectValue placeholder="Item" /></SelectTrigger>
                        <SelectContent>{items.filter(i => i.is_active).map(i => <SelectItem key={i.id} value={String(i.id)}>{i.name} ({i.purchase_unit_name})</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-3"><Input type="number" placeholder="Qty" value={l.quantity} onChange={e => setLine(idx, { quantity: e.target.value })} /></div>
                    <div className="col-span-3"><Input type="number" placeholder="Cost" value={l.unit_cost} onChange={e => setLine(idx, { unit_cost: e.target.value })} /></div>
                    <div className="col-span-1 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:bg-red-50" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== idx))}>✕</Button>
                    </div>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setLines([...lines, { item: '', quantity: '', unit_cost: '', note: '' }])}>
                  <Plus className="w-3.5 h-3.5" /> Add line
                </Button>
              </div>
            </div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createPo} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Creating…' : 'Create PO'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail */}
      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">{detail.po_number} {statusBadge(detail.status)}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2 text-gray-600">
                  <p><span className="text-gray-400">Supplier:</span> {detail.supplier_name}</p>
                  <p><span className="text-gray-400">Created:</span> {fmtDate(detail.created_on)}</p>
                  {detail.expected_date && <p><span className="text-gray-400">Expected:</span> {detail.expected_date}</p>}
                  {detail.supplier_reference && <p><span className="text-gray-400">Ref:</span> {detail.supplier_reference}</p>}
                </div>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead className="text-xs">Item</TableHead><TableHead className="text-xs">Qty</TableHead><TableHead className="text-xs">Cost</TableHead><TableHead className="text-xs">Received</TableHead><TableHead className="text-right text-xs">Total</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.items.map((it: POItem) => (
                      <TableRow key={it.id}>
                        <TableCell className="text-sm">{it.item_name}</TableCell>
                        <TableCell className="text-sm">{fmtQty(it.quantity)} {it.purchase_unit_name}</TableCell>
                        <TableCell className="text-sm">{fmtMoney(it.unit_cost)}</TableCell>
                        <TableCell className="text-sm">{fmtQty(it.received_quantity)}</TableCell>
                        <TableCell className="text-right text-sm font-medium">{fmtMoney(it.line_total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {detail.notes && <p className="text-gray-600 text-xs">Notes: {detail.notes}</p>}
                <div className="flex justify-end gap-2 pt-2">
                  {detail.status === 'draft' && <Button size="sm" variant="outline" onClick={() => act(detail, 'submit')}><Send className="w-3.5 h-3.5" /> Submit</Button>}
                  {detail.status === 'submitted' && isAdmin && <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => act(detail, 'approve')}><CheckCircle2 className="w-3.5 h-3.5" /> Approve</Button>}
                  {['draft', 'submitted', 'approved'].includes(detail.status) && <Button size="sm" variant="outline" className="text-red-600" onClick={() => cancelPo(detail)}><XCircle className="w-3.5 h-3.5" /> Cancel</Button>}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}