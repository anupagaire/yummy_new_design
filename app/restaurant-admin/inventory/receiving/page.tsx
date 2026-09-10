'use client';

import { useState, useEffect, useCallback } from 'react';
import { PackageCheck, Plus, Truck } from 'lucide-react';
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
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { getList, postJson, fmtQty, fmtMoney, fmtDate, PurchaseReceipt, PurchaseOrder, POItem } from '@/lib/inventory';

export default function ReceivingPage() {
  useRequirePermission('inventoryReceiving');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [invoice, setInvoice] = useState('');
  const [notes, setNotes] = useState('');
  const [lineQty, setLineQty] = useState<Record<number, string>>({});
  const [lineRejected, setLineRejected] = useState<Record<number, string>>({});
  const [lineBatch, setLineBatch] = useState<Record<number, string>>({});
  const [lineExpiry, setLineExpiry] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([
        getList<PurchaseReceipt>('/api/v1/inventory/receipts/'),
        getList<PurchaseOrder>('/api/v1/inventory/purchase-orders/?page_size=100'),
      ]);
      setReceipts(r);
      setPos(p.filter(po => ['approved', 'partially_received'].includes(po.status)));
    } catch (e: any) { toast.error(e.message || 'Failed to load receipts'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openReceive = () => {
    setSelectedPo(null); setInvoice(''); setNotes('');
    setLineQty({}); setLineRejected({}); setLineBatch({}); setLineExpiry({});
    setOpen(true);
  };

  const submit = async () => {
    if (!selectedPo) { toast.error('Select a purchase order.'); return; }
    const items = selectedPo.items
      .filter(it => Number(lineQty[it.id] ?? 0) > 0)
      .map(it => ({
        purchase_order_item: it.id,
        quantity: lineQty[it.id],
        rejected_quantity: lineRejected[it.id] || '0',
        batch_number: lineBatch[it.id] || '',
        expiry_date: lineExpiry[it.id] || null,
      }));
    if (items.length === 0) { toast.error('Enter a received quantity for at least one line.'); return; }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/receipts/', {
        purchase_order: selectedPo.id,
        supplier_invoice_number: invoice,
        notes,
        items,
      });
      toast.success('Goods received — stock updated');
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Receiving failed'); }
    finally { setSaving(false); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <PackageCheck className="w-5 h-5 sm:w-6 sm:h-6" /> Receiving
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Post goods receipts — this is what increases stock</p>
        </div>
        {isAdmin && (
          <Button onClick={openReceive} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
            <Plus className="w-4 h-4" /> Receive Goods
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">Receipts ({receipts.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Receipt #</TableHead>
                    <TableHead className="text-xs">PO</TableHead>
                    <TableHead className="text-xs">Supplier</TableHead>
                    <TableHead className="text-xs">Invoice</TableHead>
                    <TableHead className="text-xs">Received By</TableHead>
                    <TableHead className="text-xs">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipts.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No receipts yet.</TableCell></TableRow>
                  ) : receipts.map(r => (
                    <TableRow key={r.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{r.receipt_number}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{r.purchase_order_number}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{r.supplier_name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{r.supplier_invoice_number || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{r.received_by_name || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtDate(r.received_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Truck className="w-4 h-4" /> Receive Goods</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Purchase Order *</Label>
              <Select value={selectedPo ? String(selectedPo.id) : undefined} onValueChange={v => {
                const po = pos.find(p => p.id === Number(v)) ?? null;
                setSelectedPo(po);
              }}>
                <SelectTrigger><SelectValue placeholder="Approved PO" /></SelectTrigger>
                <SelectContent>{pos.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.po_number} — {p.supplier_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            {selectedPo && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Supplier Invoice #</Label><Input value={invoice} onChange={e => setInvoice(e.target.value)} /></div>
                  <div><Label>Notes</Label><Input value={notes} onChange={e => setNotes(e.target.value)} /></div>
                </div>
                <div>
                  <Label>Delivered quantities (purchase units)</Label>
                  <div className="space-y-2 mt-1">
                    {selectedPo.items.map((it: POItem) => (
                      <div key={it.id} className="border border-gray-100 rounded-lg p-2 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">{it.item_name}</span>
                          <span className="text-gray-400 text-xs">outstanding: {fmtQty(it.outstanding_quantity)} {it.purchase_unit_name}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div><Label className="text-[10px]">Received</Label><Input type="number" value={lineQty[it.id] ?? ''} onChange={e => setLineQty({ ...lineQty, [it.id]: e.target.value })} /></div>
                          <div><Label className="text-[10px]">Rejected</Label><Input type="number" value={lineRejected[it.id] ?? ''} onChange={e => setLineRejected({ ...lineRejected, [it.id]: e.target.value })} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div><Label className="text-[10px]">Batch/Lot #</Label><Input value={lineBatch[it.id] ?? ''} onChange={e => setLineBatch({ ...lineBatch, [it.id]: e.target.value })} placeholder="Optional" /></div>
                          <div><Label className="text-[10px]">Expiry</Label><Input type="date" value={lineExpiry[it.id] ?? ''} onChange={e => setLineExpiry({ ...lineExpiry, [it.id]: e.target.value })} /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={saving || !selectedPo} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Posting…' : 'Post Receipt'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}