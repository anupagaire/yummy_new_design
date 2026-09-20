'use client';

import { useState, useEffect, useCallback } from 'react';
import { Truck, Plus, Pencil, Trash2, ChevronLeft, ChevronRight, User, Phone, Mail, MapPin, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { getList, postJson, patchJson, Supplier } from '@/lib/inventory';

const EMPTY = {
  name: '', contact_person: '', phone: '', email: '', address: '', city: '', tax_id: '', notes: '',
};

const PAGE_SIZE = 30;

export default function SuppliersPage() {
  useRequirePermission('inventorySuppliers');
  const [rows, setRows] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getList<Supplier>('/api/v1/inventory/suppliers/', {
        page,
        page_size: PAGE_SIZE,
      });
      setRows(data);
      const anyData = data as any;
      setTotalCount(anyData?.count ?? data.length ?? 0);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Supplier name is required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await patchJson(`/api/v1/inventory/suppliers/${editing.id}/`, form);
        toast.success('Supplier updated');
      } else {
        await postJson('/api/v1/inventory/suppliers/', { ...form, is_active: true });
        toast.success('Supplier created');
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save supplier');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (s: Supplier) => {
    const r = await Swal.fire({
      title: 'Deactivate supplier?',
      text: s.name,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, deactivate',
    });
    if (!r.isConfirmed) return;
    try {
      await patchJson(`/api/v1/inventory/suppliers/${s.id}/`, { is_active: false });
      toast.success('Supplier deactivated');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    }
  };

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
            <Truck className="w-5 h-5 sm:w-6 sm:h-6" /> Suppliers
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Vendors you purchase inventory from
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setForm(EMPTY);
            setOpen(true);
          }}
          className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-1" /> Add Supplier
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
              No suppliers yet.
            </div>
          ) : (
            <>
              {/* MOBILE: Card view */}
              <div className="md:hidden space-y-2.5">
                {rows.map(s => (
                  <div
                    key={s.id}
                    className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-gray-800 truncate">
                          {s.name}
                        </p>
                        {s.contact_person && (
                          <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1">
                            <User className="w-3 h-3 shrink-0" />
                            <span className="truncate">{s.contact_person}</span>
                          </p>
                        )}
                      </div>
                      <Badge
                        className={`${
                          s.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-500'
                        } text-[10px] px-1.5 py-0 shrink-0`}
                      >
                        {s.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>

                    {/* Contact info */}
                    <div className="space-y-1 mb-2">
                      {s.phone && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-600">
                          <Phone className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">{s.phone}</span>
                        </div>
                      )}
                      {s.email && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-600">
                          <Mail className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">{s.email}</span>
                        </div>
                      )}
                      {(s.city || s.address) && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-600">
                          <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">
                            {[s.address, s.city].filter(Boolean).join(', ')}
                          </span>
                        </div>
                      )}
                      {s.tax_id && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-600">
                          <CreditCard className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">Tax ID: {s.tax_id}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-gray-50">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-[#513012] hover:bg-[#513012]/10 text-xs"
                        onClick={() => {
                          setEditing(s);
                          setForm({
                            name: s.name,
                            contact_person: s.contact_person,
                            phone: s.phone,
                            email: s.email,
                            address: s.address,
                            city: s.city,
                            tax_id: s.tax_id,
                            notes: s.notes,
                          });
                          setOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5 mr-1" />
                        Edit
                      </Button>
                      {s.is_active && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-red-600 hover:bg-red-50 text-xs"
                          onClick={() => deactivate(s)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* DESKTOP: Table view */}
              <div className="hidden md:block overflow-x-auto">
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
                    {rows.map(s => (
                      <TableRow key={s.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm">{s.name}</TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {s.contact_person || '—'}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {s.city || '—'}
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {s.tax_id || '—'}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              s.is_active
                                ? 'bg-green-100 text-green-700 text-[10px]'
                                : 'bg-gray-100 text-gray-500 text-[10px]'
                            }
                          >
                            {s.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                              onClick={() => {
                                setEditing(s);
                                setForm({
                                  name: s.name,
                                  contact_person: s.contact_person,
                                  phone: s.phone,
                                  email: s.email,
                                  address: s.address,
                                  city: s.city,
                                  tax_id: s.tax_id,
                                  notes: s.notes,
                                });
                                setOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {s.is_active && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-red-600 hover:bg-red-50"
                                onClick={() => deactivate(s)}
                              >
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

      {/* CREATE / EDIT DIALOG */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Supplier / vendor name"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Contact Person</Label>
                <Input
                  value={form.contact_person}
                  onChange={e => setForm({ ...form, contact_person: e.target.value })}
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                  placeholder="+977 98XXXXXXXX"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Email</Label>
                <Input
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <Label>Tax ID (PAN/VAT)</Label>
                <Input
                  value={form.tax_id}
                  onChange={e => setForm({ ...form, tax_id: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Address</Label>
                <Input
                  value={form.address}
                  onChange={e => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div>
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={e => setForm({ ...form, city: e.target.value })}
                />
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
              onClick={() => setOpen(false)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              onClick={save}
              disabled={saving}
              className="bg-[#513012] hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}