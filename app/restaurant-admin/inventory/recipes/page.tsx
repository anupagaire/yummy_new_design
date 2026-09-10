'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChefHat, Plus, Pencil, Trash2 } from 'lucide-react';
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
import toast from 'react-hot-toast';
import { getList, postJson, patchJson, fmtQty, InventoryItem, Recipe, RecipeItem, MenuBrief } from '@/lib/inventory';

interface IngredientLine { item: string; quantity: string }

export default function RecipesPage() {
  useRequirePermission('inventoryRecipes');
  const [rows, setRows] = useState<Recipe[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [menus, setMenus] = useState<MenuBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [saving, setSaving] = useState(false);
  const [menu, setMenu] = useState('');
  const [lines, setLines] = useState<IngredientLine[]>([{ item: '', quantity: '' }]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, i, m] = await Promise.all([
        getList<Recipe>('/api/v1/inventory/recipes/'),
        getList<InventoryItem>('/api/v1/inventory/items/'),
        getList<MenuBrief>('/api/v1/menu/?status=true'),
      ]);
      setRows(r); setItems(i); setMenus(m);
    } catch (e: any) { toast.error(e.message || 'Failed to load recipes'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setLine = (idx: number, patch: Partial<IngredientLine>) =>
    setLines(lines.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const openCreate = () => {
    setEditing(null); setMenu(''); setLines([{ item: '', quantity: '' }]); setOpen(true);
  };

  const openEdit = (r: Recipe) => {
    setEditing(r); setMenu(String(r.menu));
    setLines(r.items.map(it => ({ item: String(it.item), quantity: it.quantity })));
    setOpen(true);
  };

  const save = async () => {
    const validLines = lines.filter(l => l.item && Number(l.quantity) > 0);
    if (!menu) { toast.error('Select a menu item.'); return; }
    if (validLines.length === 0) { toast.error('Add at least one ingredient.'); return; }
    setSaving(true);
    try {
      const payload = { menu: Number(menu), items: validLines.map(l => ({ item: Number(l.item), quantity: l.quantity })) };
      if (editing) {
        await patchJson(`/api/v1/inventory/recipes/${editing.id}/`, payload);
        toast.success('Recipe updated');
      } else {
        await postJson('/api/v1/inventory/recipes/', payload);
        toast.success('Recipe created');
      }
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to save recipe'); }
    finally { setSaving(false); }
  };

  const deactivate = async (r: Recipe) => {
    try {
      await patchJson(`/api/v1/inventory/recipes/${r.id}/`, { is_active: false });
      toast.success('Recipe deactivated — orders will stop consuming it'); load();
    } catch (e: any) { toast.error(e.message || 'Failed'); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <ChefHat className="w-5 h-5 sm:w-6 sm:h-6" /> Recipes
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Ingredients per menu item — consumed from stock when orders are confirmed</p>
        </div>
        <Button onClick={openCreate} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Add Recipe
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">Recipes ({rows.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Menu Item</TableHead>
                    <TableHead className="text-xs">Ingredients</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-right text-xs">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center py-10 text-gray-400 text-sm">No recipes yet — link menu items to their ingredients.</TableCell></TableRow>
                  ) : rows.map(r => (
                    <TableRow key={r.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{r.menu_name}</TableCell>
                      <TableCell className="text-xs text-gray-600">
                        {r.items.map(it => `${it.item_name} ${fmtQty(it.quantity)}${it.stock_unit_name}`).join(', ')}
                      </TableCell>
                      <TableCell><Badge className={r.is_active ? 'bg-green-100 text-green-700 text-[10px]' : 'bg-gray-100 text-gray-500 text-[10px]'}>{r.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /></Button>
                          {r.is_active && <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-600 hover:bg-red-50" onClick={() => deactivate(r)}><Trash2 className="h-3.5 w-3.5" /></Button>}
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
          <DialogHeader><DialogTitle>{editing ? 'Edit Recipe' : 'Add Recipe'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Menu Item *</Label>
              <Select value={menu || undefined} onValueChange={setMenu}>
                <SelectTrigger><SelectValue placeholder="Select menu item" /></SelectTrigger>
                <SelectContent>{menus.map(m => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ingredients (quantities in stock units)</Label>
              <div className="space-y-2 mt-1">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <Select value={l.item || undefined} onValueChange={v => setLine(idx, { item: v })}>
                        <SelectTrigger><SelectValue placeholder="Ingredient" /></SelectTrigger>
                        <SelectContent>{items.filter(i => i.is_active).map(i => <SelectItem key={i.id} value={String(i.id)}>{i.name} ({i.stock_unit_name})</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-5"><Input type="number" placeholder="Qty" value={l.quantity} onChange={e => setLine(idx, { quantity: e.target.value })} /></div>
                    <div className="col-span-1 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:bg-red-50" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== idx))}>✕</Button>
                    </div>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setLines([...lines, { item: '', quantity: '' }])}><Plus className="w-3.5 h-3.5" /> Add ingredient</Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#513012] hover:bg-[#3f250e]">{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}