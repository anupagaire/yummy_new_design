'use client';

import { useState, useEffect, useCallback } from 'react';
import { Trash2, Plus } from 'lucide-react';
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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [w, i, s] = await Promise.all([
        getList<Wastage>('/api/v1/inventory/wastage/'),
        getList<InventoryItem>('/api/v1/inventory/items/?is_active=true'),
        getList<StockBalance>('/api/v1/inventory/stock/'),
      ]);
      setWastages(w);
      setItems(i);
      setBalances(
        Object.fromEntries(s.map(b => [b.item, Number(b.quantity) || 0])),
      );
    } catch (e: any) { toast.error(e.message || 'Failed to load wastage'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setItem(''); setQuantity(''); setReason('spoilage'); setNote(''); setOpen(true); };

  const submit = async () => {
    if (!item) { toast.error('Select an item.'); return; }
    if (!Number(quantity) || Number(quantity) <= 0) { toast.error('Enter a valid quantity.'); return; }
    if (Number(quantity) > (balances[Number(item)] ?? 0)) {
      toast.error(`Only ${fmtQty(balances[Number(item)] ?? 0)} ${items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'} in stock.`);
      return;
    }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/wastage/', { item: Number(item), quantity, reason, note });
      toast.success('Wastage logged — pending approval');
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to log wastage'); }
    finally { setSaving(false); }
  };

  const approve = async (w: Wastage) => {
    try {
      await postJson(`/api/v1/inventory/wastage/${w.id}/approve/`);
      toast.success('Wastage approved — stock adjusted');
      load();
    } catch (e: any) { toast.error(e.message || 'Approval failed'); }
  };

  const reject = async () => {
    if (!rejecting) return;
    try {
      await postJson(`/api/v1/inventory/wastage/${rejecting.id}/reject/`, { reason: rejectReason });
      toast.success('Wastage rejected');
      setRejecting(null); setRejectReason(''); load();
    } catch (e: any) { toast.error(e.message || 'Rejection failed'); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <Trash2 className="w-5 h-5 sm:w-6 sm:h-6" /> Wastage
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Log spoilage / damage — stock is removed on approval</p>
        </div>
        <Button onClick={openNew} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Log Wastage
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">Wastage reports ({wastages.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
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
                  {wastages.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-10 text-gray-400 text-sm">No wastage logged yet.</TableCell></TableRow>
                  ) : wastages.map(w => (
                    <TableRow key={w.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{w.item_name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtQty(w.quantity)} {w.stock_unit_name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{w.reason_label}</TableCell>
                      <TableCell><Badge className={statusColor(w.status)}>{WASTAGE_STATUS[w.status] ?? w.status}</Badge></TableCell>
                      <TableCell className="text-gray-600 text-sm">{w.created_by_name || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtDate(w.created_on)}</TableCell>
                      <TableCell className="text-right">
                        {isAdmin && w.status === 'submitted' && (
                          <div className="flex justify-end gap-1">
                            <Button size="sm" className="h-7 px-2 bg-green-600 hover:bg-green-700" onClick={() => approve(w)}>Approve</Button>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-red-600 border-red-200" onClick={() => { setRejecting(w); setRejectReason(''); }}>Reject</Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Trash2 className="w-4 h-4" /> Log Wastage</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Item *</Label>
              <Select value={item} onValueChange={setItem}>
                <SelectTrigger><SelectValue placeholder="Select item in stock" /></SelectTrigger>
                <SelectContent>{items.filter(i => (balances[i.id] ?? 0) > 0).map(i => (
                  <SelectItem key={i.id} value={String(i.id)}>
                    {i.name} ({i.stock_unit_name}) · {fmtQty(balances[i.id])} in stock
                  </SelectItem>
                ))}</SelectContent>
              </Select>
              {items.length > 0 && items.every(i => (balances[i.id] ?? 0) <= 0) && (
                <p className="text-[11px] text-amber-700 mt-1">No items currently have stock to waste.</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Quantity ({items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'}) *</Label>
                <Input type="number" step="0.001" value={quantity} onChange={e => setQuantity(e.target.value)} />
                {item && (
                  <p className="text-[11px] text-gray-500 mt-1">Available: {fmtQty(balances[Number(item)] ?? 0)} {items.find(i => i.id === Number(item))?.stock_unit_name ?? 'units'}</p>
                )}
              </div>
              <div><Label>Reason *</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{WASTAGE_REASONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Note</Label><Input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional details" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Saving…' : 'Submit'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={o => { if (!o) setRejecting(null); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Reject wastage</DialogTitle></DialogHeader>
          <div><Label>Reason</Label><Input value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Required" /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button onClick={reject} className="bg-red-600 hover:bg-red-700">Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}