'use client';

import { useState, useEffect, useCallback } from 'react';
import { FolderTree, Plus, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import toast from 'react-hot-toast';
import { getList, postJson, patchJson, Category } from '@/lib/inventory';

export default function CategoriesPage() {
  useRequirePermission('inventoryCategories');
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await getList<Category>('/api/v1/inventory/categories/')); }
    catch (e: any) { toast.error(e.message || 'Failed to load categories'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name is required.'); return; }
    setSaving(true);
    try {
      if (editing) {
        await patchJson(`/api/v1/inventory/categories/${editing.id}/`, { name: form.name.trim(), description: form.description });
        toast.success('Category updated');
      } else {
        await postJson('/api/v1/inventory/categories/', { name: form.name.trim(), description: form.description, is_active: true });
        toast.success('Category created');
      }
      setOpen(false);
      load();
    } catch (e: any) { toast.error(e.message || 'Failed to save category'); }
    finally { setSaving(false); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <FolderTree className="w-5 h-5 sm:w-6 sm:h-6" /> Categories
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Group inventory items for reporting and filtering</p>
        </div>
        <Button onClick={() => { setEditing(null); setForm({ name: '', description: '' }); setOpen(true); }}
          className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Add Category
        </Button>
      </div>

      <Card>
        <CardContent className="px-2 sm:px-6 py-4">
          {loading ? (
            <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Items</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-right text-xs">Actions</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center py-10 text-gray-400 text-sm">No categories yet.</TableCell></TableRow>
                  ) : rows.map(c => (
                    <TableRow key={c.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{c.name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{c.item_count}</TableCell>
                      <TableCell>
                        <Badge className={c.is_active ? 'bg-green-100 text-green-700 text-[10px]' : 'bg-gray-100 text-gray-500 text-[10px]'}>
                          {c.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                          onClick={() => { setEditing(c); setForm({ name: c.name, description: c.description }); setOpen(true); }} title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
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
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Category' : 'Add Category'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Dairy" /></div>
            <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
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