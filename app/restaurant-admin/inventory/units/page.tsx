'use client';

import { useState, useEffect, useCallback } from 'react';
import { Scale, Plus, Pencil, GitCompareArrows, Ruler } from 'lucide-react';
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

import toast from 'react-hot-toast';
import { getList, postJson, patchJson, Unit, UnitConversion } from '@/lib/inventory';

export default function UnitsPage() {
  useRequirePermission('inventoryUnits');
  const [units, setUnits] = useState<Unit[]>([]);
  const [conversions, setConversions] = useState<UnitConversion[]>([]);
  const [loading, setLoading] = useState(true);
  const [unitOpen, setUnitOpen] = useState(false);
  const [convOpen, setConvOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [saving, setSaving] = useState(false);
  const [unitForm, setUnitForm] = useState({ name: '', abbreviation: '' });
  const [convForm, setConvForm] = useState({ from_unit: '', to_unit: '', factor: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, c] = await Promise.all([
        getList<Unit>('/api/v1/inventory/units/'),
        getList<UnitConversion>('/api/v1/inventory/unit-conversions/'),
      ]);
      setUnits(u); setConversions(c);
    } catch (e: any) { toast.error(e.message || 'Failed to load units'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveUnit = async () => {
    if (!unitForm.name.trim() || !unitForm.abbreviation.trim()) { toast.error('Name and abbreviation are required.'); return; }
    setSaving(true);
    try {
      if (editingUnit) {
        await patchJson(`/api/v1/inventory/units/${editingUnit.id}/`, unitForm);
        toast.success('Unit updated');
      } else {
        await postJson('/api/v1/inventory/units/', { ...unitForm, is_active: true });
        toast.success('Unit created');
      }
      setUnitOpen(false); load();
    } catch (e: any) { toast.error(e.message || 'Failed to save unit'); }
    finally { setSaving(false); }
  };

  const saveConversion = async () => {
    if (!convForm.from_unit || !convForm.to_unit || !convForm.factor) { toast.error('Both units and a factor are required.'); return; }
    setSaving(true);
    try {
      await postJson('/api/v1/inventory/unit-conversions/', {
        from_unit: Number(convForm.from_unit),
        to_unit: Number(convForm.to_unit),
        factor: convForm.factor,
        is_active: true,
      });
      toast.success('Conversion saved');
      setConvOpen(false); setConvForm({ from_unit: '', to_unit: '', factor: '' }); load();
    } catch (e: any) { toast.error(e.message || 'Failed to save conversion'); }
    finally { setSaving(false); }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <Scale className="w-5 h-5 sm:w-6 sm:h-6" /> Units &amp; Conversions
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
          Units of measure and how they convert (e.g. 1 kg = 1000 g)
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
        {/* UNITS */}
        <Card>
          <CardHeader className="px-4 sm:px-6 pt-4 pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[#513012]" /> Units
              <span className="text-xs text-gray-400 font-normal">({units.length})</span>
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => {
                setEditingUnit(null);
                setUnitForm({ name: '', abbreviation: '' });
                setUnitOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Add
            </Button>
          </CardHeader>
          <CardContent className="px-3 sm:px-6 pb-4">
            {loading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-14 sm:h-10 w-full rounded-lg" />
                ))}
              </div>
            ) : units.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-sm">
                No units yet.
              </div>
            ) : (
              <>
                {/* MOBILE: Card view */}
                <div className="md:hidden space-y-2">
                  {units.map(u => (
                    <div
                      key={u.id}
                      className="bg-white border border-gray-100 rounded-xl p-3 flex items-center justify-between gap-3 hover:border-[#513012]/20 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-gray-800 truncate">
                          {u.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-gray-400 font-mono">
                            {u.abbreviation}
                          </span>
                          <Badge
                            className={`${
                              u.is_active
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-500'
                            } text-[10px] px-1.5 py-0`}
                          >
                            {u.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-[#513012] hover:bg-[#513012]/10 shrink-0"
                        onClick={() => {
                          setEditingUnit(u);
                          setUnitForm({ name: u.name, abbreviation: u.abbreviation });
                          setUnitOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* DESKTOP: Table view */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Name</TableHead>
                        <TableHead className="text-xs">Abbr.</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {units.map(u => (
                        <TableRow key={u.id} className="hover:bg-gray-50 transition">
                          <TableCell className="font-medium text-sm">{u.name}</TableCell>
                          <TableCell className="text-gray-600 text-sm">{u.abbreviation}</TableCell>
                          <TableCell>
                            <Badge
                              className={
                                u.is_active
                                  ? 'bg-green-100 text-green-700 text-[10px]'
                                  : 'bg-gray-100 text-gray-500 text-[10px]'
                              }
                            >
                              {u.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                              onClick={() => {
                                setEditingUnit(u);
                                setUnitForm({ name: u.name, abbreviation: u.abbreviation });
                                setUnitOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* CONVERSIONS */}
        <Card>
          <CardHeader className="px-4 sm:px-6 pt-4 pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-[#513012]" /> Conversions
              <span className="text-xs text-gray-400 font-normal">({conversions.length})</span>
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => setConvOpen(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Add
            </Button>
          </CardHeader>
          <CardContent className="px-3 sm:px-6 pb-4">
            {loading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-14 sm:h-10 w-full rounded-lg" />
                ))}
              </div>
            ) : conversions.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-sm">
                No conversions yet.
              </div>
            ) : (
              <>
                {/* MOBILE: Card view */}
                <div className="md:hidden space-y-2">
                  {conversions.map(c => (
                    <div
                      key={c.id}
                      className="bg-white border border-gray-100 rounded-xl p-3 hover:border-[#513012]/20 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                          <span className="px-2 py-1 bg-gray-50 rounded-md text-xs">
                            {c.from_unit_name}
                          </span>
                          <span className="text-gray-400">=</span>
                          <span className="font-bold text-[#513012]">
                            {c.factor}
                          </span>
                          <span className="text-gray-400">→</span>
                          <span className="px-2 py-1 bg-gray-50 rounded-md text-xs">
                            {c.to_unit_name}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* DESKTOP: Table view */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">From</TableHead>
                        <TableHead className="text-xs">Factor</TableHead>
                        <TableHead className="text-xs">To</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {conversions.map(c => (
                        <TableRow key={c.id} className="hover:bg-gray-50 transition">
                          <TableCell className="text-sm">{c.from_unit_name}</TableCell>
                          <TableCell className="text-sm font-medium">{c.factor}</TableCell>
                          <TableCell className="text-sm">{c.to_unit_name}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* UNIT DIALOG */}
      <Dialog open={unitOpen} onOpenChange={setUnitOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingUnit ? 'Edit Unit' : 'Add Unit'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Name *</Label>
              <Input
                value={unitForm.name}
                onChange={e => setUnitForm({ ...unitForm, name: e.target.value })}
                placeholder="Kilogram"
              />
            </div>
            <div>
              <Label>Abbreviation *</Label>
              <Input
                value={unitForm.abbreviation}
                onChange={e => setUnitForm({ ...unitForm, abbreviation: e.target.value })}
                placeholder="kg"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setUnitOpen(false)} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button
              onClick={saveUnit}
              disabled={saving}
              className="bg-[#513012] text-white hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONVERSION DIALOG */}
      <Dialog open={convOpen} onOpenChange={setConvOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Conversion</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end">
              <div>
                <Label className="text-xs">From</Label>
                <Select
                  value={convForm.from_unit}
                  onValueChange={v => setConvForm({ ...convForm, from_unit: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.abbreviation}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="pb-2.5 text-gray-400 text-sm">=</div>
              <div>
                <Label className="text-xs">To</Label>
                <Select
                  value={convForm.to_unit}
                  onValueChange={v => setConvForm({ ...convForm, to_unit: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.abbreviation}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Factor (1 from = ? to) *</Label>
              <Input
                type="number"
                value={convForm.factor}
                onChange={e => setConvForm({ ...convForm, factor: e.target.value })}
                placeholder="1000"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConvOpen(false)} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button
              onClick={saveConversion}
              disabled={saving}
              className="bg-[#513012] text-white hover:bg-[#3f250e] flex-1 sm:flex-none"
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}