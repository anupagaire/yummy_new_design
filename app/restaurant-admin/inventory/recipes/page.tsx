'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { ChefHat, Plus, Pencil, Trash2, ExternalLink, Scale, ChevronLeft, ChevronRight, UtensilsCrossed } from 'lucide-react';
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
import { getList, postJson, patchJson, fmtQty, InventoryItem, Recipe, MenuBrief } from '@/lib/inventory';

interface IngredientLine { item: string; quantity: string }

const PAGE_SIZE = 10;

/** Weight/volume stock units whose sub-unit is the one a kitchen thinks in. */
const SUB_UNITS: Record<string, { factor: number; suffix: string }> = {
  kg: { factor: 1000, suffix: 'g' },
  l: { factor: 1000, suffix: 'ml' },
  lt: { factor: 1000, suffix: 'ml' },
  ltr: { factor: 1000, suffix: 'ml' },
  liter: { factor: 1000, suffix: 'ml' },
  litre: { factor: 1000, suffix: 'ml' },
};

/**
 * Recipe quantities are stored in the ingredient's stock unit (0.150 kg), which
 * is never how a kitchen describes a recipe. Show the friendly sub-unit next to
 * it ("= 150 g") so "how many grams of each" is answerable straight from the form.
 */
function describeAmount(quantity: string, stockUnit: string): string {
  const n = Number(quantity);
  if (!quantity || Number.isNaN(n) || n <= 0) return '';
  const sub = SUB_UNITS[stockUnit.trim().toLowerCase()];
  if (!sub) return '';
  return `= ${fmtQty(n * sub.factor)} ${sub.suffix}`;
}

export default function RecipesPage() {
  useRequirePermission('inventoryRecipes');
  const { currentUser } = useAuth();
  // Kitchen reads recipes but never edits them; editing stays admin-family.
  const canEdit = ['owner', 'admin', 'super_admin'].includes(
    currentUser?.role?.toLowerCase() ?? '',
  );
  const [rows, setRows] = useState<Recipe[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [menus, setMenus] = useState<MenuBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [saving, setSaving] = useState(false);
  const [menu, setMenu] = useState('');
  const [lines, setLines] = useState<IngredientLine[]>([{ item: '', quantity: '' }]);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, i, m] = await Promise.all([
        getList<Recipe>('/api/v1/inventory/recipes/', { page, page_size: PAGE_SIZE }),
        getList<InventoryItem>('/api/v1/inventory/items/'),
        // The menu list only feeds the create/edit form. A role without menu
        // access (e.g. the kitchen) must still be able to read recipes.
        getList<MenuBrief>('/api/v1/menu/').catch(() => [] as MenuBrief[]),
      ]);
      setRows(r);
      const anyR = r as any;
      setTotalCount(anyR?.count ?? r.length ?? 0);
      setItems(i);
      // Only live menu items can own a recipe — an unpublished dish is not sellable.
      setMenus(m.filter(mn => mn.status !== false));
    } catch (e: any) {
      toast.error(e.message || 'Failed to load recipes');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const activeItems = useMemo(() => items.filter(i => i.is_active), [items]);
  const itemById = useMemo(() => new Map(items.map(i => [String(i.id), i])), [items]);
  /** One recipe per dish, so a menu item that already has one is not offered again. */
  const mappedMenuIds = useMemo(
    () => new Set(rows.filter(r => r.is_active).map(r => String(r.menu))),
    [rows],
  );
  const selectableMenus = useMemo(
    () => (editing ? menus : menus.filter(m => !mappedMenuIds.has(String(m.id)))),
    [menus, editing, mappedMenuIds],
  );
  const selectedMenuName = menus.find(m => String(m.id) === menu)?.name;

  const setLine = (idx: number, patch: Partial<IngredientLine>) =>
    setLines(lines.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const openCreate = () => {
    setEditing(null);
    setMenu('');
    setLines([{ item: '', quantity: '' }]);
    setOpen(true);
  };

  const openEdit = (r: Recipe) => {
    setEditing(r);
    setMenu(String(r.menu));
    setLines(r.items.map(it => ({ item: String(it.item), quantity: it.quantity })));
    setOpen(true);
  };

  const save = async () => {
    const validLines = lines.filter(l => l.item && Number(l.quantity) > 0);
    if (!menu) { toast.error('Select a menu item.'); return; }
    if (validLines.length === 0) { toast.error('Add at least one ingredient.'); return; }
    const seen = new Set<string>();
    for (const l of validLines) {
      if (seen.has(l.item)) {
        toast.error(`${itemById.get(l.item)?.name ?? 'An ingredient'} is listed twice.`);
        return;
      }
      seen.add(l.item);
    }
    setSaving(true);
    try {
      const payload = {
        menu: Number(menu),
        items: validLines.map(l => ({ item: Number(l.item), quantity: l.quantity })),
      };
      if (editing) {
        await patchJson(`/api/v1/inventory/recipes/${editing.id}/`, payload);
        toast.success('Recipe updated');
      } else {
        await postJson('/api/v1/inventory/recipes/', payload);
        toast.success('Recipe created — orders will now consume it');
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save recipe');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (r: Recipe) => {
    try {
      await patchJson(`/api/v1/inventory/recipes/${r.id}/`, { is_active: false });
      toast.success('Recipe deactivated — orders will stop consuming it');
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
            <ChefHat className="w-5 h-5 sm:w-6 sm:h-6" /> Recipes
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            What one plate of a menu item uses. Ingredients leave stock automatically
            when an order is paid or the kitchen confirms it.
          </p>
        </div>
        {canEdit && (
          <Button
            onClick={openCreate}
            className="bg-[#513012] hover:bg-[#3f250e] text-white w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Recipe
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="px-4 sm:px-6 pt-4 pb-2">
          <CardTitle className="text-sm sm:text-base">
            Recipes <span className="text-xs text-gray-400 font-normal">({totalCount})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4">
          {loading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-20 sm:h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No recipes yet — link a menu item to the ingredients one plate uses.
            </div>
          ) : (
            <>
              {/* MOBILE: Card view */}
              <div className="md:hidden space-y-2.5">
                {rows.map(r => (
                  <div
                    key={r.id}
                    className="bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/20 transition-colors"
                  >
                    {/* Menu name + status */}
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        {canEdit ? (
                          <Link
                            href="/restaurant-admin/menu"
                            className="inline-flex items-center gap-1 hover:text-[#513012] hover:underline font-semibold text-sm text-gray-800"
                            title="Open Menu Management"
                          >
                            <span className="truncate">{r.menu_name}</span>
                            <ExternalLink className="w-3 h-3 text-gray-300 shrink-0" />
                          </Link>
                        ) : (
                          <p className="font-semibold text-sm text-gray-800 truncate">
                            {r.menu_name}
                          </p>
                        )}
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          {r.items.length} ingredient{r.items.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <Badge
                        className={`${
                          r.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-500'
                        } text-[10px] px-1.5 py-0 shrink-0`}
                      >
                        {r.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>

                    {/* Ingredients list */}
                    {r.items.length > 0 && (
                      <div className="bg-gray-50 rounded-lg p-2.5 space-y-1.5 mb-2">
                        {r.items.map(it => {
                          const hint = describeAmount(it.quantity, it.stock_unit_name);
                          return (
                            <div
                              key={it.id}
                              className="flex items-start justify-between gap-2 text-xs"
                            >
                              <span className="text-gray-700 truncate flex-1">
                                {it.item_name}
                              </span>
                              <span className="text-gray-800 font-medium whitespace-nowrap text-right">
                                {fmtQty(it.quantity)} {it.stock_unit_name}
                                {hint && (
                                  <span className="text-gray-400 font-normal block text-[10px]">
                                    {hint.replace('= ', '')}
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Actions */}
                    {canEdit && (
                      <div className="flex items-center justify-end gap-1 pt-1 border-t border-gray-50">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-[#513012] hover:bg-[#513012]/10 text-xs"
                          onClick={() => openEdit(r)}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Edit
                        </Button>
                        {r.is_active && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-red-600 hover:bg-red-50 text-xs"
                            onClick={() => deactivate(r)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* DESKTOP: Table view */}
              <div className="hidden md:block overflow-x-auto">
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Menu Item</TableHead>
                      <TableHead className="text-xs">Uses per 1 plate / unit</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      {canEdit && <TableHead className="text-right text-xs">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(r => (
                      <TableRow key={r.id} className="hover:bg-gray-50 transition">
                        <TableCell className="font-medium text-sm">
                          {canEdit ? (
                            <Link
                              href="/restaurant-admin/menu"
                              className="inline-flex items-center gap-1 hover:text-[#513012] hover:underline"
                              title="Open Menu Management"
                            >
                              {r.menu_name}
                              <ExternalLink className="w-3 h-3 text-gray-300" />
                            </Link>
                          ) : (
                            r.menu_name
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-gray-600">
                          {r.items.length === 0
                            ? '—'
                            : r.items.map(it => (
                                <span key={it.id} className="inline-block mr-2 whitespace-nowrap">
                                  {it.item_name}{' '}
                                  <span className="font-medium text-gray-800">
                                    {fmtQty(it.quantity)} {it.stock_unit_name}
                                  </span>
                                  {describeAmount(it.quantity, it.stock_unit_name) && (
                                    <span className="text-gray-400">
                                      {' '}
                                      ({describeAmount(it.quantity, it.stock_unit_name).replace('= ', '')})
                                    </span>
                                  )}
                                </span>
                              ))}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              r.is_active
                                ? 'bg-green-100 text-green-700 text-[10px]'
                                : 'bg-gray-100 text-gray-500 text-[10px]'
                            }
                          >
                            {r.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        {canEdit && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-[#513012] hover:bg-[#513012]/10"
                                onClick={() => openEdit(r)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              {r.is_active && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-red-600 hover:bg-red-50"
                                  onClick={() => deactivate(r)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        )}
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

      {canEdit && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            aria-describedby={undefined}
            className="max-w-lg max-h-[90vh] overflow-y-auto"
          >
            <DialogHeader>
              <DialogTitle>
                {editing ? `Edit recipe — ${editing.menu_name}` : 'Add recipe'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Menu Item *</Label>
                <Select value={menu} onValueChange={setMenu} disabled={Boolean(editing)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select menu item" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableMenus.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-gray-500">
                        Every menu item already has a recipe.
                      </div>
                    ) : (
                      selectableMenus.map(m => (
                        <SelectItem key={m.id} value={String(m.id)}>
                          {m.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-[#513012]" />
                  Ingredients used per 1 plate / unit
                </Label>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Enter the quantity in the ingredient&apos;s stock unit — the gram / ml
                  equivalent is shown as you type.
                </p>
                <div className="space-y-2 mt-2">
                  {lines.map((l, idx) => {
                    const unit = itemById.get(l.item)?.stock_unit_name ?? '';
                    const hint = describeAmount(l.quantity, unit);
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                        <div className="col-span-6">
                          <Select
                            value={l.item}
                            onValueChange={v => setLine(idx, { item: v })}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Ingredient" />
                            </SelectTrigger>
                            <SelectContent>
                              {activeItems.map(i => (
                                <SelectItem key={i.id} value={String(i.id)}>
                                  {i.name} ({i.stock_unit_name})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-5">
                          <div className="relative">
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              placeholder="Qty"
                              value={l.quantity}
                              onChange={e => setLine(idx, { quantity: e.target.value })}
                              className={unit ? 'pr-12' : ''}
                            />
                            {unit && (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-gray-400 pointer-events-none">
                                {unit}
                              </span>
                            )}
                          </div>
                          {hint && (
                            <p className="text-[11px] text-gray-500 mt-0.5 ml-0.5">{hint}</p>
                          )}
                        </div>
                        <div className="col-span-1 text-right pt-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-red-500 hover:bg-red-50"
                            disabled={lines.length === 1}
                            onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                          >
                            ✕
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLines([...lines, { item: '', quantity: '' }])}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add ingredient
                  </Button>
                </div>

                {selectedMenuName && lines.some(l => l.item && Number(l.quantity) > 0) && (
                  <div className="rounded-lg border border-primary/10 bg-primary/5 p-3 mt-3 text-xs text-gray-700">
                    <p className="font-semibold text-[#513012] mb-1 flex items-center gap-1.5">
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                      1 {selectedMenuName} uses:
                    </p>
                    <ul className="space-y-0.5">
                      {lines
                        .filter(l => l.item && Number(l.quantity) > 0)
                        .map((l, i) => {
                          const it = itemById.get(l.item);
                          const hint = describeAmount(
                            l.quantity,
                            it?.stock_unit_name ?? ''
                          );
                          return (
                            <li key={i}>
                              • {it?.name ?? '—'} — {fmtQty(l.quantity)}{' '}
                              {it?.stock_unit_name ?? ''}
                              {hint ? ` (${hint.replace('= ', '')})` : ''}
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                )}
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
                className="bg-[#513012] text-white hover:bg-[#3f250e] flex-1 sm:flex-none"
              >
                {saving ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}