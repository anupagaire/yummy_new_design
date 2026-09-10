'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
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
import { getList, postJson, fmtQty, fmtDate, statusColor, TRANSFER_STATUS, StockTransfer, TransferItem, InventoryItem, BranchBrief } from '@/lib/inventory';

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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, i, b] = await Promise.all([
        getList<StockTransfer>('/api/v1/inventory/transfers/'),
        getList<InventoryItem>('/api/v1/inventory/items/?is_active=true'),
        getList<BranchBrief>('/api/v1/restaurant/branches/'),
      ]);
      setTransfers(t);
      setItems(i);
      setBranches(b);
    } catch (e: any) { toast.error(e.message || 'Failed to load transfers'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setDestination(''); setNote(''); setLines([{ item: '', quantity: '' }]);
    setOpen(true);
  };

  const updateLine = (idx: number, patch: Partial<{ item: string; quantity: string }>) => {
    setLines(prev => prev.map((l, i) => i === idx ? { ...l, ...patch } : l));
  };

  const create = async () => {
    if (!destination) { toast.error('Select a destination branch.'); return; }
    const valid = lines.filter(l => l.item && Number(l.quantity) > 0);
    if (valid.length === 0) { toast.error('Add at least one line with a quantity.'); return; }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/transfers/', {
        destination: Number(destination),
        note,
        items: valid.map(l => ({ item: Number(l.item), quantity: l.quantity })),
      });
      toast.success('Transfer requested');
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to request transfer'); }
    finally { setSaving(false); }
  };

  const act = async (id: number, action: string, body?: unknown, successMsg?: string) => {
    try {
      await postJson(`/api/v1/inventory/transfers/${id}/${action}/`, body);
      if (successMsg) toast.success(successMsg);
      load();
    } catch (e: any) { toast.error(e.message || 'Action failed'); }
  };

  const openReceive = (t: StockTransfer) => {
    setActive(t);
    const q: Record<number, string> = {};
    t.items.forEach(it => { if (Number(it.received_quantity) > 0) q[it.id] = it.received_quantity; });
    setReceiveQty(q);
  };

  const receive = async () => {
    if (!active) return;
    const lines2 = active.items
      .filter(it => Number(receiveQty[it.id] ?? 0) > 0)
      .map(it => ({ transfer_item: it.id, quantity: receiveQty[it.id] }));
    if (lines2.length === 0) { toast.error('Enter a received quantity for at least one line.'); return; }
    try {
      await postJson(`/api/v1/inventory/transfers/${active.id}/receive/`, lines2);
      toast.success('Transfer received — stock moved');
      setActive(null); load();
    } catch (e: any) { toast.error(e.message || 'Receive failed'); }
  };

  const cancel = async () => {
    if (!cancelling) return;
    try {
      await postJson(`/api/v1/inventory/transfers/${cancelling.id}/cancel/`, { reason: cancelReason });
      toast.success('Transfer cancelled');
      setCancelling(null); setCancelReason(''); load();
    } catch (e: any) { toast.error(e.message || 'Cancellation failed'); }
  };

  const canReceive = (t: StockTransfer) => ['dispatched', 'partially_received'].includes(t.status);

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Transfers
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Move stock between branches — stock moves when the transfer is received</p>
        </div>
        <Button onClick={openNew} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Request Transfer
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">Transfers ({transfers.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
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
                  {transfers.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No transfers yet.</TableCell></TableRow>
                  ) : transfers.map(t => (
                    <TableRow key={t.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{t.transfer_number}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{t.source_name} → {t.destination_name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{t.items.length}</TableCell>
                      <TableCell><Badge className={statusColor(t.status)}>{TRANSFER_STATUS[t.status] ?? t.status}</Badge></TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtDate(t.created_on)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {t.status === 'requested' && (
                            <>
                              {isAdmin && <Button size="sm" className="h-7 px-2 bg-green-600 hover:bg-green-700" onClick={() => act(t.id, 'approve', undefined, 'Transfer approved')}>Approve</Button>}
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => act(t.id, 'cancel', { reason: 'Cancelled by requester' }, 'Transfer cancelled')}>Cancel</Button>
                            </>
                          )}
                          {t.status === 'approved' && (
                            <Button size="sm" className="h-7 px-2 bg-[#513012] hover:bg-[#3f250e]" onClick={() => act(t.id, 'dispatch', undefined, 'Transfer dispatched — stock deducted at source')}>Dispatch</Button>
                          )}
                          {canReceive(t) && (
                            <Button size="sm" className="h-7 px-2 bg-[#513012] hover:bg-[#3f250e]" onClick={() => openReceive(t)}>Receive</Button>
                          )}
                          {t.status === 'requested' && isAdmin && (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-red-600 border-red-200" onClick={() => { setCancelling(t); setCancelReason(''); }}>Reject</Button>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ArrowLeftRight className="w-4 h-4" /> Request Transfer</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Destination branch *</Label>
              <Select value={destination || undefined} onValueChange={setDestination}>
                <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>{branches.map(b => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Note</Label><Input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional" /></div>
            <div>
              <Label>Items *</Label>
              <div className="space-y-2 mt-1">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2">
                    <Select value={l.item || undefined} onValueChange={v => updateLine(idx, { item: v })}>
                      <SelectTrigger><SelectValue placeholder="Item" /></SelectTrigger>
                      <SelectContent>{items.map(i => <SelectItem key={i.id} value={String(i.id)}>{i.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <Input type="number" step="0.001" placeholder="Qty" value={l.quantity} onChange={e => updateLine(idx, { quantity: e.target.value })} />
                    <Button size="sm" variant="outline" className="h-9 w-9 p-0" onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}>✕</Button>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setLines(prev => [...prev, { item: '', quantity: '' }])}>+ Add line</Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Requesting…' : 'Request Transfer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!active} onOpenChange={o => { if (!o) setActive(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{active?.transfer_number} — {active?.source_name} → {active?.destination_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {active && active.items.map((it: TransferItem) => (
              <div key={it.id} className="border border-gray-100 rounded-lg p-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{it.item_name}</span>
                  <span className="text-gray-400 text-xs">
                    ordered {fmtQty(it.quantity)} · received {fmtQty(it.received_quantity)} {it.stock_unit_name}
                  </span>
                </div>
                {Number(it.outstanding_quantity) > 0 && (
                  <div className="mt-2">
                    <Label className="text-[10px]">Receiving now (max {fmtQty(it.outstanding_quantity)})</Label>
                    <Input type="number" step="0.001" value={receiveQty[it.id] ?? ''} onChange={e => setReceiveQty({ ...receiveQty, [it.id]: e.target.value })} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActive(null)}>Close</Button>
            <Button className="bg-[#513012] hover:bg-[#3f250e]" onClick={receive}>Receive Goods</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelling} onOpenChange={o => { if (!o) setCancelling(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject transfer</DialogTitle></DialogHeader>
          <div><Label>Reason</Label><Input value={cancelReason} onChange={e => setCancelReason(e.target.value)} placeholder="Required" /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelling(null)}>Cancel</Button>
            <Button onClick={cancel} className="bg-red-600 hover:bg-red-700">Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}