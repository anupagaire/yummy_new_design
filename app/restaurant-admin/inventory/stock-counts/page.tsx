'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { ClipboardList, Plus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { getList, postJson, fmtQty, fmtDate, statusColor, STOCK_COUNT_STATUS, StockCount, StockCountItem, InventoryItem } from '@/lib/inventory';

// Statuses a count can still be worked on in. The same item must not sit on two
// of these at once (the API enforces it too), so the new-count dialog flags and
// disables items already being counted rather than letting the save fail.
const OPEN_STATUSES = ['draft', 'counting', 'submitted', 'review'];

/** All item names on a count, for the list cell's tooltip. */
const itemNames = (c: StockCount) => c.items.map(it => it.item_name).join(', ');

export default function StockCountsPage() {
  useRequirePermission('inventoryStockCounts');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [counts, setCounts] = useState<StockCount[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [active, setActive] = useState<StockCount | null>(null);
  const [phys, setPhys] = useState<Record<number, string>>({});
  const [rejecting, setRejecting] = useState<StockCount | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, i] = await Promise.all([
        getList<StockCount>('/api/v1/inventory/stock-counts/'),
        getList<InventoryItem>('/api/v1/inventory/items/?is_active=true'),
      ]);
      setCounts(c);
      setItems(i);
    } catch (e: any) { toast.error(e.message || 'Failed to load stock counts'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // item id -> count number of the open count it already belongs to.
  const openCountByItem = useMemo(() => {
    const map: Record<number, string> = {};
    counts.forEach(c => {
      if (!OPEN_STATUSES.includes(c.status)) return;
      c.items.forEach(it => { map[it.item] = c.count_number; });
    });
    return map;
  }, [counts]);

  const openNew = () => { setNote(''); setSelectedItems([]); setOpen(true); };

  const toggleItem = (id: number) => {
    setSelectedItems(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const create = async () => {
    if (selectedItems.length === 0) { toast.error('Select at least one item to count.'); return; }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/stock-counts/', {
        note,
        items: selectedItems.map(item => ({ item })),
      });
      toast.success('Stock count created');
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to create stock count'); }
    finally { setSaving(false); }
  };

  const act = async (id: number, action: string, body?: unknown, successMsg?: string) => {
    try {
      await postJson(`/api/v1/inventory/stock-counts/${id}/${action}/`, body);
      if (successMsg) toast.success(successMsg);
      load();
    } catch (e: any) { toast.error(e.message || 'Action failed'); }
  };

  const openCounting = (c: StockCount) => {
    setActive(c);
    const p: Record<number, string> = {};
    c.items.forEach(it => { if (it.physical_quantity !== null) p[it.id] = it.physical_quantity; });
    setPhys(p);
  };

  const savePhysical = async (line: StockCountItem, v: string) => {
    if (v === '') return;
    try {
      await postJson(`/api/v1/inventory/stock-counts/${active!.id}/set_physical/`, {
        count_item: line.id,
        physical_quantity: v,
      });
      toast.success('Counted');
      load();
    } catch (e: any) { toast.error(e.message || 'Failed to save count'); }
  };

  const reject = async () => {
    if (!rejecting) return;
    try {
      await postJson(`/api/v1/inventory/stock-counts/${rejecting.id}/reject/`, { reason: rejectReason });
      toast.success('Stock count rejected');
      setRejecting(null); setRejectReason(''); load();
    } catch (e: any) { toast.error(e.message || 'Rejection failed'); }
  };

  const nextAction = (c: StockCount): { label: string; action: string } | null => {
    switch (c.status) {
      case 'draft': return { label: 'Begin Counting', action: 'begin_counting' };
      case 'counting': return { label: 'Submit Count', action: 'submit' };
      case 'submitted': return { label: 'Review', action: 'review' };
      case 'review': return { label: 'Approve', action: 'approve' };
      case 'approved': return { label: 'Complete', action: 'complete' };
      default: return null;
    }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6" /> Stock Counts
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Physical counts — approving reconciles stock to what you counted</p>
        </div>
        <Button onClick={openNew} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> New Count
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">Counts ({counts.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Count #</TableHead>
                    <TableHead className="text-xs">Items</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-xs">Created By</TableHead>
                    <TableHead className="text-xs">Created</TableHead>
                    <TableHead className="text-xs text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {counts.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No stock counts yet.</TableCell></TableRow>
                  ) : counts.map(c => (
                    <TableRow key={c.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{c.count_number}</TableCell>
                      <TableCell className="text-gray-600 text-sm max-w-[320px]">
                        <span className="truncate block" title={itemNames(c)}>
                          <span className="font-medium text-gray-800">{c.items.length}</span>
                          {' · '}{itemNames(c)}
                        </span>
                      </TableCell>
                      <TableCell><Badge className={statusColor(c.status)}>{STOCK_COUNT_STATUS[c.status] ?? c.status}</Badge></TableCell>
                      <TableCell className="text-gray-600 text-sm">{c.created_by_name || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{fmtDate(c.created_on)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => openCounting(c)}>Count</Button>
                          {nextAction(c) && (
                            nextAction(c)!.action === 'approve' ? (
                              isAdmin && <Button size="sm" className="h-7 px-2 bg-green-600 hover:bg-green-700" onClick={() => act(c.id, 'approve', undefined, 'Count approved — stock reconciled')}><Check className="w-3 h-3" /> Approve</Button>
                            ) : (
                              <Button size="sm" className="h-7 px-2 bg-[#513012] hover:bg-[#3f250e]" onClick={() => act(c.id, nextAction(c)!.action, undefined)}>{nextAction(c)!.label}</Button>
                            )
                          )}
                          {['review', 'submitted'].includes(c.status) && isAdmin && (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-red-600 border-red-200" onClick={() => { setRejecting(c); setRejectReason(''); }}><X className="w-3 h-3" /> Reject</Button>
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
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ClipboardList className="w-4 h-4" /> New Stock Count</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Note</Label><Input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional" /></div>
            <div>
              <Label>Items to count *</Label>
              <div className="mt-1 max-h-64 overflow-y-auto border border-gray-100 rounded-lg divide-y divide-gray-50">
                {items.map(i => {
                  const openIn = openCountByItem[i.id];
                  return (
                    <label key={i.id} className={`flex items-center gap-2 px-3 py-2 text-sm ${openIn ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-gray-50'}`}>
                      <input type="checkbox" disabled={!!openIn} checked={selectedItems.includes(i.id)} onChange={() => toggleItem(i.id)} className="accent-[#513012]" />
                      <span className="font-medium">{i.name}</span>
                      {openIn && (
                        <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600">In {openIn}</span>
                      )}
                      <span className="text-gray-400 text-xs ml-auto">{i.stock_unit_name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Creating…' : 'Create Count'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!active} onOpenChange={o => { if (!o) setActive(null); }}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {active?.count_number} — <Badge className={statusColor(active?.status ?? '')}>{active ? STOCK_COUNT_STATUS[active.status] ?? active.status : ''}</Badge>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {active && active.items.map((it: StockCountItem) => (
              <div key={it.id} className="border border-gray-100 rounded-lg p-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{it.item_name}</span>
                  <span className="text-gray-400 text-xs">system: {fmtQty(it.system_quantity)} {it.stock_unit_name}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div><Label className="text-[10px]">Physical count</Label>
                    <Input
                      type="number" step="0.001"
                      value={phys[it.id] ?? ''}
                      disabled={['approved', 'completed', 'rejected'].includes(active.status)}
                      onChange={e => setPhys({ ...phys, [it.id]: e.target.value })}
                      onBlur={e => savePhysical(it, e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-[10px]">Variance</Label>
                    <div className={`h-9 flex items-center px-2 text-sm rounded-md border ${Number(it.variance ?? 0) > 0 ? 'text-green-600' : Number(it.variance ?? 0) < 0 ? 'text-red-600' : 'text-gray-400'}`}>
                      {it.variance === null ? '—' : fmtQty(it.variance)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActive(null)}>Close</Button>
            {active && ['counting', 'draft'].includes(active.status) && (
              <Button className="bg-[#513012] hover:bg-[#3f250e]" onClick={() => { act(active.id, 'submit', undefined, 'Count submitted'); setActive(null); }}>Submit Count</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={o => { if (!o) setRejecting(null); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Reject stock count</DialogTitle></DialogHeader>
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