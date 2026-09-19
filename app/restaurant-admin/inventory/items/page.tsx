'use client';

import { useState, useEffect, useCallback } from 'react';
import { PackagePlus, Plus, Pencil, Trash2, SlidersHorizontal } from 'lucide-react';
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
import { getList, postJson, patchJson, fmtQty, Unit, Category, InventoryItem } from '@/lib/inventory';

export default function ItemsPage() {
  useRequirePermission('inventoryItems');
  const { currentUser } = useAuth();
  const isAdmin = ['owner', 'admin', 'super_admin'].includes(currentUser?.role?.toLowerCase() ?? '');

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '', sku: '', barcode: '', category: '', stock_unit: '', purchase_unit: '',
    conversion_factor: '1', minimum_stock: '', reorder_level: '', maximum_stock: '',
    default_cost: '', track_batches: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [i, u, c] = await Promise.all([
        getList<InventoryItem>('/api/v1/inventory/items/'),
        getList<Unit>('/api/v1/inventory/units/'),
        getList<Category>('/api/v1/inventory/categories/'),
      ]);
      setItems(i); setUnits(u); setCategories(c);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load items');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '', sku: '', barcode: '', category: '', stock_unit: units[0]?.id ? String(units[0].id) : '',
      purchase_unit: '', conversion_factor: '1', minimum_stock: '', reorder_level: '',
      maximum_stock: '', default_cost: '', track_batches: false,
    });
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setForm({
      name: item.name, sku: item.sku, barcode: item.barcode,
      category: item.category ? String(item.category) : '',
      stock_unit: String(item.stock_unit),
      purchase_unit: item.purchase_unit ? String(item.purchase_unit) : '',
      conversion_factor: String(item.conversion_factor ?? 1),
      minimum_stock: item.minimum_stock ?? '', reorder_level: item.reorder_level ?? '',
      maximum_stock: item.maximum_stock ?? '', default_cost: item.default_cost ?? '',
      track_batches: item.track_batches,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.stock_unit) { toast.error('Name and stock unit are required.'); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        sku: form.sku.trim(), barcode: form.barcode.trim(),
        category: form.category ? Number(form.category) : null,
        stock_unit: Number(form.stock_unit),
        purchase_unit: form.purchase_unit ? Number(form.purchase_unit) : null,
        conversion_factor: form.conversion_factor || '1',
        minimum_stock: form.minimum_stock ? Number(form.minimum_stock) : null,
        reorder_level: form.reorder_level ? Number(form.reorder_level) : null,
        maximum_stock: form.maximum_stock ? Number(form.maximum_stock) : null,
        default_cost: form.default_cost ? Number(form.default_cost) : null,
        track_batches: form.track_batches,
        is_active: true,
      };
      if (editing) {
        await patchJson(`/api/v1/inventory/items/${editing.id}/`, payload);
        toast.success('Item updated');
      } else {
        await postJson('/api/v1/inventory/items/', payload);
        toast.success('Item created');
      }
      setModalOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (item: InventoryItem) => {
    try {
      await patchJson(`/api/v1/inventory/items/${item.id}/`, { is_active: false });
      toast.success('Item deactivated');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to deactivate item');
    }
  };

  const adjust = async (quantity: string, note: string) => {
    if (!adjustItem || !quantity) { toast.error('Enter a signed quantity'); return; }
    setSaving(true);
    try {
      await postJson(`/api/v1/inventory/items/${adjustItem.id}/adjust/`, { quantity, note });
      toast.success('Stock adjusted');
      setAdjustItem(null);
    } catch (e: any) {
      toast.error(e.message || 'Adjustment failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <PackagePlus className="w-5 h-5 sm:w-6 sm:h-6" /> Inventory Items
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">{items.length} item(s) configured</p>
        </div>
        <Button onClick={openCreate} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Add Item
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
          <CardTitle className="text-sm sm:text-base">All Items ({items.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
          {loading ? (
            <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Name</TableHead>
                    <TableHead className="text-xs">SKU</TableHead>
                    <TableHead className="text-xs">Category</TableHead>
                    <TableHead className="text-xs">Stock Unit</TableHead>
                    <TableHead className="text-xs">Track Batches</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-right text-xs">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-10 text-gray-400 text-sm">No items yet — add your first item.</TableCell></TableRow>
                  ) : items.map(item => (
                    <TableRow key={item.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{item.name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{item.sku || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{item.category_name || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{item.stock_unit_name}</TableCell>
                      <TableCell>{item.track_batches ? <Badge className="bg-purple-100 text-purple-700 text-[10px]">Yes</Badge> : <span className="text-gray-300 text-xs">No</span>}</TableCell>
                      <TableCell>
                        <Badge className={item.is_active ? 'bg-green-100 text-green-700 text-[10px]' : 'bg-gray-100 text-gray-500 text-[10px]'}>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {isAdmin && (
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50"
                              onClick={() => setAdjustItem(item)} title="Adjust stock">
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                            onClick={() => openEdit(item)} title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {item.is_active && (
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-600 hover:bg-red-50"
                              onClick={() => deactivate(item)} title="Deactivate">
                              <Trash2 className="h-3.5 w-3.5" />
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

      {/* Create / edit */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{editing ? 'Edit Item' : 'Add Item'}</DialogTitle></DialogHeader>
          {units.length === 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
              No stock units exist yet — add one under Inventory → Units before saving an item.
            </p>
          )}
          <div className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Chicken breast" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>SKU</Label><Input value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} placeholder="CHK-001" /></div>
              <div><Label>Barcode</Label><Input value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} /></div>
            </div>
            <div><Label>Category</Label>
              <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>{categories.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Stock Unit *</Label>
                <Select value={form.stock_unit} onValueChange={v => setForm({ ...form, stock_unit: v })}>
                  <SelectTrigger><SelectValue placeholder="Unit" /></SelectTrigger>
                  <SelectContent>{units.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.abbreviation}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Purchase Unit</Label>
                <Select value={form.purchase_unit} onValueChange={v => setForm({ ...form, purchase_unit: v })}>
                  <SelectTrigger><SelectValue placeholder="Same as stock" /></SelectTrigger>
                  <SelectContent>{units.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.abbreviation}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Conversion Factor</Label><Input type="number" value={form.conversion_factor} onChange={e => setForm({ ...form, conversion_factor: e.target.value })} /></div>
              <div><Label>Default Cost</Label><Input type="number" value={form.default_cost} onChange={e => setForm({ ...form, default_cost: e.target.value })} placeholder="Per stock unit" /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Min Stock</Label><Input type="number" value={form.minimum_stock} onChange={e => setForm({ ...form, minimum_stock: e.target.value })} /></div>
              <div><Label>Reorder</Label><Input type="number" value={form.reorder_level} onChange={e => setForm({ ...form, reorder_level: e.target.value })} /></div>
              <div><Label>Max Stock</Label><Input type="number" value={form.maximum_stock} onChange={e => setForm({ ...form, maximum_stock: e.target.value })} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.track_batches} onChange={e => setForm({ ...form, track_batches: e.target.checked })} />
              Track batches / expiry dates
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adjust stock */}
      <Dialog open={!!adjustItem} onOpenChange={o => !o && setAdjustItem(null)}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Adjust Stock — {adjustItem?.name}</DialogTitle></DialogHeader>
          <AdjustForm onSave={adjust} onCancel={() => setAdjustItem(null)} saving={saving} unit={adjustItem?.stock_unit_name} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdjustForm({ onSave, onCancel, saving, unit }: { onSave: (q: string, n: string) => void; onCancel: () => void; saving: boolean; unit?: string }) {
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  return (
    <div className="space-y-3">
      <div>
        <Label>Quantity ({unit || 'stock units'}) — positive adds, negative removes *</Label>
        <Input type="number" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="e.g. -5 or 10" />
      </div>
      <div><Label>Reason / Note</Label><Input value={note} onChange={e => setNote(e.target.value)} placeholder="Count correction, spoilage…" /></div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSave(quantity, note)} disabled={saving || !quantity} className="bg-[#513012] hover:bg-[#3f250e]">
          {saving ? 'Applying…' : 'Apply Adjustment'}
        </Button>
      </div>
    </div>
  );
}