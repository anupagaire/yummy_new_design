'use client';

import { useState, useEffect, useCallback } from 'react';
import { Truck, Plus, Pencil, Trash2 } from 'lucide-react';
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
import Swal from 'sweetalert2';
import { getList, postJson, patchJson, Supplier } from '@/lib/inventory';

const EMPTY = {
  name: '', contact_person: '', phone: '', email: '', address: '', city: '', tax_id: '', notes: '',
};

export default function SuppliersPage() {
  useRequirePermission('inventorySuppliers');
  const [rows, setRows] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await getList<Supplier>('/api/v1/inventory/suppliers/')); }
    catch (e: any) { toast.error(e.message || 'Failed to load suppliers'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Supplier name is required.'); return; }
    setSaving(true);
    try {
      if (editing) {
        await patchJson(`/api/v1/inventory/suppliers/${editing.id}/`, form);
        toast.success('Supplier updated');
      } else {
        await postJson('/api/v1/inventory/suppliers/', { ...form, is_active: true });
        toast.success('Supplier created');
      }
      setOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to save supplier'); }
    finally { setSaving(false); }
  };

  const deactivate = async (s: Supplier) => {
    const r = await Swal.fire({ title: 'Deactivate supplier?', text: s.name, icon: 'warning', showCancelButton: true, confirmButtonText: 'Yes, deactivate' });
    if (!r.isConfirmed) return;
    try {
      await patchJson(`/api/v1/inventory/suppliers/${s.id}/`, { is_active: false });
      toast.success('Supplier deactivated'); load();
    } catch (e: any) { toast.error(e.message || 'Failed'); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <Truck className="w-5 h-5 sm:w-6 sm:h-6" /> Suppliers
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Vendors you purchase inventory from</p>
        </div>
        <Button onClick={() => { setEditing(null); setForm(EMPTY); setOpen(true); }} className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto">
          <Plus className="w-4 h-4" /> Add Supplier
        </Button>
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2"><CardTitle className="text-sm sm:text-base">All Suppliers ({rows.length})</CardTitle></CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4">
          {loading ? <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
            <div className="overflow-x-auto">
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Name</TableHead>
                    <TableHead className="text-xs">Contact</TableHead>
                    <TableHead className="text-xs">City</TableHead>
                    <TableHead className="text-xs">Tax ID</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-right text-xs">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-gray-400 text-sm">No suppliers yet.</TableCell></TableRow>
                  ) : rows.map(s => (
                    <TableRow key={s.id} className="hover:bg-gray-50 transition">
                      <TableCell className="font-medium text-sm">{s.name}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{s.contact_person || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{s.city || '—'}</TableCell>
                      <TableCell className="text-gray-600 text-sm">{s.tax_id || '—'}</TableCell>
                      <TableCell><Badge className={s.is_active ? 'bg-green-100 text-green-700 text-[10px]' : 'bg-gray-100 text-gray-500 text-[10px]'}>{s.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                            onClick={() => { setEditing(s); setForm({ name: s.name, contact_person: s.contact_person, phone: s.phone, email: s.email, address: s.address, city: s.city, tax_id: s.tax_id, notes: s.notes }); setOpen(true); }}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {s.is_active && (
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-600 hover:bg-red-50" onClick={() => deactivate(s)}>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Contact Person</Label><Input value={form.contact_person} onChange={e => setForm({ ...form, contact_person: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Tax ID (PAN/VAT)</Label><Input value={form.tax_id} onChange={e => setForm({ ...form, tax_id: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Address</Label><Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
              <div><Label>City</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></div>
            </div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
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