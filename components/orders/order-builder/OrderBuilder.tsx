'use client';

/**
 * Click-driven order builder used by the New Order dialog (StaffOrderModal).
 *
 * The old dialog made staff type: a free-text table box and a search box that
 * had to be typed into for every dish. This replaces typing with a short
 * sequence of taps:
 *
 *   1. pick a table card (or Takeaway)
 *   2. pick a category card
 *   3. the categories collapse into a left rail and the items appear on the right
 *   4. tap an item -> choose Half/Full (its option groups) or a one-off price
 *   5. review the cart and create the order
 *
 * Variants (Half/Full, 1pc/2pc, veg/non-veg) come straight from the menu's
 * `option_groups` and are sent to the server as `options`, so the backend
 * prices and snapshots them exactly like a customer order. A one-off
 * "custom price" (e.g. 40 Rs chowmin) is sent as `price_override` and stays a
 * menu line — it is never saved back onto the menu as a variant.
 *
 * There is no free-text menu search here on purpose: the whole point is fast,
 * tapping-only ordering under pressure.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import Image from 'next/image';
import {
  X, Plus, Minus, Trash2, Search, Check,
  UtensilsCrossed, ShoppingBag, MapPin, User, Phone, Mail, FileText, Pencil,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VegBadge } from '@/components/menu/menuOptions';

/* ────────────────────────────── types ────────────────────────────── */

interface MenuOption {
  id: number;
  name: string;
  price: string;
  is_default?: boolean;
  sort_order?: number;
  status?: boolean;
}
interface MenuOptionGroup {
  id: number;
  name: string;
  is_required?: boolean;
  allow_multiple?: boolean;
  status?: boolean;
  sort_order?: number;
  options?: MenuOption[];
}
interface PhotoLike {
  id?: number;
  photo_url?: string;
  alt?: string | null;
}
interface MenuItem {
  id: number;
  name: string;
  price: string;
  category: number;
  restaurant?: number;
  status?: boolean;
  is_veg?: boolean | null;
  photos?: PhotoLike[];
  option_groups?: MenuOptionGroup[];
}
interface Category {
  id: number;
  name: string;
  status?: boolean;
  photos?: PhotoLike[];
}
interface DineLocation {
  id: number;
  label: string;
  is_active: boolean;
}

/** The shape we need from `/admin/orders/?active=1` to tint occupied tables. */
interface OpenOrder {
  id: number;
  table_number?: string | null;
  room_number?: string | null;
}

/** One line in the basket. `menuId` absent => a hand-typed custom item. */
interface CartLine {
  key: string;
  menuId?: number;
  name: string;
  unitPrice: number;
  quantity: number;
  options: { group_id: number; option_id: number }[];
  optionLabel: string;
  priceOverride?: number;
  isCustom?: boolean;
}

interface OrderBuilderProps {
  /** Fetch menu / categories / tables and open on this dialog's open. */
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (orderId: number) => void;
  /** Price-blind roles (waiter) see no prices and cannot set a price. */
  showPrices?: boolean;
}

/* ───────────────────────────── helpers ───────────────────────────── */

const IMG_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function resolveImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${IMG_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

function firstPhoto(photos?: PhotoLike[]): string | null {
  if (!Array.isArray(photos) || photos.length === 0) return null;
  return resolveImageUrl(photos[0]?.photo_url);
}

async function fetchList<T>(url: string): Promise<T[]> {
  try {
    const res = await apiFetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : (data.results ?? []);
  } catch {
    return [];
  }
}

/** Stable cart key so the same item + same options + same override merge. */
function lineKey(menuId: number, options: { group_id: number; option_id: number }[], override?: number): string {
  const opts = options
    .map((o) => `${o.group_id}:${o.option_id}`)
    .sort()
    .join(',');
  return `${menuId}|${opts}|${override ?? ''}`;
}

/**
 * One basket line -> the per-item body both `create-staff-order` and
 * `add-item` accept. Identical shape on purpose: the "add to existing order"
 * path just posts these one at a time.
 */
function lineToPayload(line: CartLine): Record<string, unknown> {
  if (line.isCustom || line.menuId === undefined) {
    return {
      custom_name: line.name,
      custom_price: line.unitPrice,
      quantity: line.quantity,
      notes: '',
    };
  }
  const payload: Record<string, unknown> = {
    menu_id: line.menuId,
    quantity: line.quantity,
    notes: '',
  };
  if (line.options.length > 0) payload.options = line.options;
  if (line.priceOverride !== undefined) payload.price_override = line.priceOverride;
  return payload;
}

function optionsPrice(groups: MenuOptionGroup[] | undefined, selection: Record<number, number[]>): number {
  let sum = 0;
  for (const g of groups ?? []) {
    for (const oid of selection[g.id] ?? []) {
      const opt = (g.options ?? []).find((o) => o.id === oid);
      if (opt) sum += parseFloat(opt.price) || 0;
    }
  }
  return sum;
}

function optionsLabel(groups: MenuOptionGroup[] | undefined, selection: Record<number, number[]>): string {
  const names: string[] = [];
  for (const g of groups ?? []) {
    for (const oid of selection[g.id] ?? []) {
      const opt = (g.options ?? []).find((o) => o.id === oid);
      if (opt) names.push(opt.name);
    }
  }
  return names.join(', ');
}

/* ───────────────────────────── component ─────────────────────────── */

export default function OrderBuilder({
  isOpen,
  onClose,
  onOrderCreated,
  showPrices = true,
}: OrderBuilderProps) {
  const { profile } = useAuth();
  const restaurantId = (profile?.restaurant as number | undefined) ?? null;
  // The order is recorded against the signed-in staff account (the backend
  // stores it as `created_by`), so show who that is before it is created.
  const orderedByName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') ||
    profile?.email ||
    'this account';

  const [loading, setLoading] = useState(true);
  const [isHotel, setIsHotel] = useState(false);
  const [tables, setTables] = useState<DineLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  // Table/room label -> ids of every open order serving there, newest first.
  // A table can hold more than one order ("new order" on a serving table), and
  // it only goes free once ALL of them are settled.
  const [occupied, setOccupied] = useState<Map<string, number[]>>(new Map());

  // Navigation: table -> categories -> items.
  const [step, setStep] = useState<'table' | 'categories' | 'items'>('table');
  const [tableLabel, setTableLabel] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  // When set, the basket is appended to this existing order (via `add-item`)
  // instead of creating a new one — the "add to a table that is already
  // serving" path.
  const [addToOrderId, setAddToOrderId] = useState<number | null>(null);

  const [tableSearch, setTableSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [itemSearch, setItemSearch] = useState('');

  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Variant / price sheet.
  const [sheetItem, setSheetItem] = useState<MenuItem | null>(null);
  const [sheetSelection, setSheetSelection] = useState<Record<number, number[]>>({});
  const [sheetOverride, setSheetOverride] = useState('');
  const [sheetQty, setSheetQty] = useState(1);
  const [sheetError, setSheetError] = useState('');
  const overrideRef = useRef<HTMLInputElement>(null);

  // Optional customer details (collapsed by default -> no typing required).
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Hand-typed custom line sheet (an item that is not on the menu at all).
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const reset = useCallback(() => {
    setStep('table');
    setTableLabel(null);
    setCategoryId(null);
    setAddToOrderId(null);
    setTableSearch('');
    setCategorySearch('');
    setItemSearch('');
    setLines([]);
    setCartOpen(false);
    setSheetItem(null);
    setSheetSelection({});
    setSheetOverride('');
    setSheetQty(1);
    setSheetError('');
    setCustomOpen(false);
    setCustomName('');
    setCustomPrice('');
    setDetailsOpen(false);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setBillNumber('');
    setNotes('');
    setError('');
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Resolve the venue type first — a hotel picks rooms, not tables.
      if (restaurantId != null) {
        try {
          const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
          if (res.ok) {
            const data = await res.json();
            setIsHotel(data?.venue_type === 'hotel');
          }
        } catch { /* default to restaurant */ }
      }

      // Categories and menu are fetched without a `restaurant` param on purpose:
      // the backend scopes them to the caller's restaurant/brand, so a brand
      // owner still sees every branch's categories. Inactive rows are filtered
      // client-side (that scoped branch does not filter by status).
      const [menuList, catList, tableList, orderList] = await Promise.all([
        fetchList<MenuItem>('/api/v1/menu/?status=true&page_size=100'),
        fetchList<Category>('/api/v1/category/?page_size=100&ordering=id'),
        fetchList<DineLocation>('/api/v1/dine-locations/?page_size=100&ordering=label'),
        // Open, unbilled orders, newest first — used only to tint the tables
        // that are already serving. A failure just leaves every table free.
        fetchList<OpenOrder>('/api/v1/admin/orders/?active=1&page_size=100&ordering=-created_on'),
      ]);

      setMenu(menuList.filter((m) => m.status !== false));
      setCategories(catList.filter((c) => c.status !== false));
      setTables(tableList.filter((t) => t.is_active));
      const busy = new Map<string, number[]>();
      for (const order of orderList) {
        const label = order.table_number ?? order.room_number;
        if (!label) continue;
        const list = busy.get(String(label)) ?? [];
        list.push(order.id); // newest-first
        busy.set(String(label), list);
      }
      setOccupied(busy);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (isOpen) {
      reset();
      load();
    }
  }, [isOpen, reset, load]);

  /* ── derived data ── */

  const categoriesWithItems = useMemo(() => {
    const byCat = new Map<number, MenuItem[]>();
    for (const m of menu) {
      const list = byCat.get(m.category) ?? [];
      list.push(m);
      byCat.set(m.category, list);
    }
    // Keep the category order the API returned (ordering=id).
    return categories
      .map((c) => ({ category: c, items: byCat.get(c.id) ?? [] }))
      .filter((entry) => entry.items.length > 0);
  }, [categories, menu]);

  const activeCategory = useMemo(
    () => categoriesWithItems.find((c) => c.category.id === categoryId) ?? categoriesWithItems[0] ?? null,
    [categoriesWithItems, categoryId],
  );

  const visibleItems = useMemo(() => {
    const base = activeCategory?.items ?? [];
    const q = itemSearch.trim().toLowerCase();
    if (!q) return base;
    return menu.filter((m) => m.name.toLowerCase().includes(q));
  }, [activeCategory, itemSearch, menu]);

  const visibleTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return tables;
    return tables.filter((t) => t.label.toLowerCase().includes(q));
  }, [tables, tableSearch]);

  const cartCount = lines.reduce((s, l) => s + l.quantity, 0);
  const cartTotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  /* ── cart ops ── */

  const addLine = useCallback((line: CartLine) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.key === line.key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + line.quantity };
        return next;
      }
      return [...prev, line];
    });
  }, []);

  const changeQty = (key: string, delta: number) =>
    setLines((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );

  const removeLine = (key: string) => setLines((prev) => prev.filter((l) => l.key !== key));

  /** Quick add for items with no variants (and no price override). */
  const quickAdd = (item: MenuItem) => {
    addLine({
      key: lineKey(item.id, []),
      menuId: item.id,
      name: item.name,
      unitPrice: parseFloat(item.price) || 0,
      quantity: 1,
      options: [],
      optionLabel: '',
    });
  };

  const openSheet = (item: MenuItem, focusOverride = false) => {
    setSheetItem(item);
    setSheetError('');
    setSheetQty(1);
    // Preselect defaults (or the first option) for single-choice groups.
    const initial: Record<number, number[]> = {};
    for (const g of item.option_groups ?? []) {
      const opts = (g.options ?? []).filter((o) => o.status !== false);
      if (opts.length === 0) continue;
      if (!g.allow_multiple) {
        const def = opts.find((o) => o.is_default) ?? opts[0];
        if (def) initial[g.id] = [def.id];
      }
    }
    setSheetSelection(initial);
    setSheetOverride('');
    if (focusOverride) {
      // Focus the custom-price field once the sheet has mounted.
      setTimeout(() => overrideRef.current?.focus(), 60);
    }
  };

  const closeSheet = () => {
    setSheetItem(null);
    setSheetSelection({});
    setSheetOverride('');
    setSheetQty(1);
    setSheetError('');
  };

  const confirmSheet = () => {
    const item = sheetItem;
    if (!item) return;

    const overrideVal = sheetOverride.trim() === '' ? undefined : parseFloat(sheetOverride);
    if (sheetOverride.trim() !== '' && (!Number.isFinite(overrideVal) || (overrideVal as number) < 0)) {
      setSheetError('Enter a valid custom price.');
      return;
    }

    // Required single-choice groups must be chosen — unless a one-off price was
    // set, in which case the counter has priced the line itself and need not
    // also pick a size (the server agrees).
    if (overrideVal === undefined) {
      for (const g of item.option_groups ?? []) {
        const opts = (g.options ?? []).filter((o) => o.status !== false);
        if (opts.length === 0) continue;
        if (g.is_required && !g.allow_multiple && (sheetSelection[g.id] ?? []).length === 0) {
          setSheetError(`Please choose ${g.name}.`);
          return;
        }
      }
    }

    const selectedOptions = Object.entries(sheetSelection).flatMap(([groupId, optIds]) =>
      optIds.map((oid) => ({ group_id: Number(groupId), option_id: oid })),
    );

    const variantPrice = optionsPrice(item.option_groups, sheetSelection);
    const unitPrice = overrideVal !== undefined
      ? overrideVal
      : (variantPrice > 0 ? variantPrice : parseFloat(item.price) || 0);

    addLine({
      key: lineKey(item.id, selectedOptions, overrideVal),
      menuId: item.id,
      name: item.name,
      unitPrice,
      quantity: sheetQty,
      options: selectedOptions,
      optionLabel: optionsLabel(item.option_groups, sheetSelection),
      priceOverride: overrideVal,
    });
    closeSheet();
  };

  const confirmCustomItem = () => {
    const name = customName.trim();
    const price = parseFloat(customPrice);
    if (!name || !Number.isFinite(price) || price < 0) return;
    addLine({
      key: `custom|${name}|${price}|${Date.now()}`,
      name,
      unitPrice: price,
      quantity: 1,
      options: [],
      optionLabel: '',
      isCustom: true,
    });
    setCustomOpen(false);
    setCustomName('');
    setCustomPrice('');
  };

  /* ── submit ── */

  const handleSubmit = async () => {
    if (lines.length === 0) {
      setError('Add at least one item');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (addToOrderId != null) {
        // Append the basket to an order already serving at this table. The
        // endpoint adds one line at a time, so post in order and stop at the
        // first failure (a partial add is still visible to the staff).
        for (const line of lines) {
          const res = await apiFetch(`/api/v1/admin/orders/${addToOrderId}/add-item/`, {
            method: 'POST',
            body: JSON.stringify(lineToPayload(line)),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const msg = errData.errors
              ? Object.values(errData.errors).flat().join(', ')
              : errData.detail || `Failed (${res.status})`;
            throw new Error(String(msg));
          }
        }
        onOrderCreated(addToOrderId);
        onClose();
        return;
      }

      const items = lines.map(lineToPayload);

      const payload: Record<string, unknown> = {
        customer_name: customerName,
        customer_email: customerEmail || undefined,
        customer_phone: customerPhone || undefined,
        bill_number: billNumber || undefined,
        notes: notes || undefined,
        items,
      };
      if (isHotel) {
        payload.room_number = tableLabel || undefined;
      } else {
        payload.table_number = tableLabel || null;
      }

      const res = await apiFetch('/api/v1/admin/orders/create-staff-order/', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg = errData.errors
          ? Object.values(errData.errors).flat().join(', ')
          : errData.detail || `Failed (${res.status})`;
        throw new Error(String(msg));
      }

      onOrderCreated((await res.json()).id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  /* ── render ── */

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-gray-900 dark:bg-card dark:text-gray-100">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#513012] text-white dark:bg-[#8B5A2B]">
            <ShoppingBag size={18} />
          </div>
          <div className="min-w-0">
            <h2 id="staff-order-title" className="truncate text-base font-bold sm:text-lg">
              New Order
            </h2>
            <p className="truncate text-xs text-gray-400 dark:text-gray-500">
              {step === 'table'
                ? (isHotel ? 'Pick a room' : 'Pick a table')
                : `${isHotel ? 'Room' : 'Table'} ${tableLabel ?? '—'} · ${cartCount} item${cartCount === 1 ? '' : 's'}${addToOrderId ? ` · Adding to #${addToOrderId}` : ''}`}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-xl p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <X size={20} className="text-gray-400" />
        </button>
      </div>

      {/* Step breadcrumb */}
      <div className="flex items-center gap-1.5 border-b border-gray-100 px-4 py-2 text-xs dark:border-gray-800 sm:px-6">
        <StepDot active={step === 'table'} done={step !== 'table'} label={isHotel ? 'Room' : 'Table'} />
        <span className="text-gray-300 dark:text-gray-600">›</span>
        <StepDot
          active={step === 'categories'}
          done={step === 'items'}
          label="Category"
          onClick={step === 'items' ? () => { setStep('categories'); setCategoryId(null); } : undefined}
        />
        <span className="text-gray-300 dark:text-gray-600">›</span>
        <StepDot active={step === 'items'} done={false} label="Items" />
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col">
        {loading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
            Loading menu…
          </div>
        ) : step === 'table' ? (
          <TableStep
            isHotel={isHotel}
            tables={visibleTables}
            search={tableSearch}
            onSearch={setTableSearch}
            occupied={occupied}
            onPick={(label) => {
              setTableLabel(label);
              setAddToOrderId(null);
              setStep('categories');
            }}
            onAddExisting={(orderId, label) => {
              setTableLabel(label);
              setAddToOrderId(orderId);
              setStep('categories');
            }}
          />
        ) : step === 'categories' ? (
          <CategoryStep
            entries={categoriesWithItems}
            search={categorySearch}
            onSearch={setCategorySearch}
            onPick={(id) => {
              setCategoryId(id);
              setItemSearch('');
              setStep('items');
            }}
          />
        ) : (
          <div className="relative flex min-h-0 flex-1">
            {/* Category rail */}
            <nav className="flex w-16 shrink-0 flex-col gap-1 overflow-y-auto border-r border-gray-100 py-2 dark:border-gray-800 sm:w-40">
              {categoriesWithItems.map(({ category }) => {
                const img = firstPhoto(category.photos);
                const active = activeCategory?.category.id === category.id;
                return (
                  <button
                    key={category.id}
                    onClick={() => { setCategoryId(category.id); setItemSearch(''); closeSheet(); }}
                    className={`mx-1.5 flex flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-center transition-colors sm:flex-row sm:gap-2 sm:px-2 sm:text-left ${
                      active
                        ? 'bg-[#513012] text-white dark:bg-[#8B5A2B]'
                        : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                    }`}
                  >
                    <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800">
                      {img ? (
                        <Image src={img} alt={category.name} fill className="object-cover" sizes="32px" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center">
                          <UtensilsCrossed size={14} className="text-gray-400" />
                        </span>
                      )}
                    </span>
                    <span className="hidden text-[11px] font-semibold leading-tight sm:block sm:truncate">
                      {category.name}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Variant / custom-price chooser — an inline sub-bar (not a modal)
                so the item grid stays visible and staff can flip straight to
                another dish without closing anything. */}
            {sheetItem && (
              <ItemChooserPanel
                item={sheetItem}
                selection={sheetSelection}
                onSelectSingle={(gid, oid) => setSheetSelection((s) => ({ ...s, [gid]: [oid] }))}
                onToggleMulti={(gid, oid) =>
                  setSheetSelection((s) => {
                    const cur = s[gid] ?? [];
                    return { ...s, [gid]: cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid] };
                  })
                }
                override={sheetOverride}
                onOverride={setSheetOverride}
                overrideRef={overrideRef}
                qty={sheetQty}
                onQty={(d) => setSheetQty((q) => Math.max(1, q + d))}
                showPrices={showPrices}
                error={sheetError}
                onConfirm={confirmSheet}
                onClose={closeSheet}
              />
            )}

            {/* Items */}
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center gap-2 px-3 py-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Search items…"
                    className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#b8936a] focus:ring-2 focus:ring-[#b8936a]/25 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                  />
                </div>
                {showPrices && (
                  <button
                    onClick={() => setCustomOpen(true)}
                    className="flex shrink-0 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
                  >
                    <Plus size={12} /> Custom
                  </button>
                )}
              </div>

              <div className="flex min-h-0 flex-1 gap-0">
                <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                  {visibleItems.length === 0 ? (
                    <p className="py-10 text-center text-sm text-gray-400">No items here.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                      {visibleItems.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          showPrices={showPrices}
                          selected={sheetItem?.id === item.id}
                          onQuickAdd={() => quickAdd(item)}
                          onOpenSheet={(focus) => openSheet(item, focus)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Cart (desktop) */}
                <aside className="hidden w-72 shrink-0 flex-col border-l border-gray-100 dark:border-gray-800 lg:flex">
                  <CartPanel
                    lines={lines}
                    showPrices={showPrices}
                    onChangeQty={changeQty}
                    onRemove={removeLine}
                  />
                </aside>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Details (collapsible) — blank by default so nothing must be typed. */}
      {step === 'items' && (
        <div className="border-t border-gray-100 px-4 py-2 dark:border-gray-800 sm:px-6">
          <button
            onClick={() => setDetailsOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400"
          >
            <User size={12} /> Customer details & notes
            <span className="text-gray-400">{detailsOpen ? '▲' : '▼'}</span>
          </button>
          {detailsOpen && (
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <LabeledInput icon={<User size={12} />} placeholder="Customer name" value={customerName} onChange={setCustomerName} />
              <LabeledInput icon={<Phone size={12} />} placeholder="Phone" value={customerPhone} onChange={setCustomerPhone} />
              <LabeledInput icon={<Mail size={12} />} placeholder="Email" value={customerEmail} onChange={setCustomerEmail} />
              <LabeledInput icon={<FileText size={12} />} placeholder="Invoice no (optional)" value={billNumber} onChange={setBillNumber} />
              <LabeledInput icon={<Pencil size={12} />} placeholder="Notes for kitchen" value={notes} onChange={setNotes} className="sm:col-span-2" />
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-[#fdf6ec] px-4 py-3 dark:border-gray-800 dark:bg-gray-900 sm:px-6">
        <span
          className="hidden shrink-0 items-center gap-1 text-[11px] font-semibold text-gray-500 sm:flex dark:text-gray-400"
          title="This order is recorded against your staff account"
        >
          <User size={12} /> Ordered by {orderedByName}
        </span>
        {error && (
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        )}
        <div className="ml-auto flex items-center gap-3">
          {showPrices && (
            <span className="text-sm font-bold">
              Rs. {cartTotal.toFixed(0)}
            </span>
          )}
          {!showPrices && cartCount > 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">{cartCount} item{cartCount === 1 ? '' : 's'}</span>
          )}
          {/* Mobile cart toggle */}
          <button
            onClick={() => setCartOpen(true)}
            className="relative rounded-xl border border-gray-200 p-2 lg:hidden dark:border-gray-700"
            aria-label="View cart"
          >
            <ShoppingBag size={18} />
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#513012] px-1 text-[10px] font-bold text-white dark:bg-[#8B5A2B]">
                {cartCount}
              </span>
            )}
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || lines.length === 0}
            className="rounded-xl bg-[#513012] px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-[#3f250e] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24]"
          >
            {submitting
              ? (addToOrderId != null ? 'Adding…' : 'Creating…')
              : (addToOrderId != null ? 'Add to Order' : 'Create Order')}
          </button>
        </div>
      </div>

      {/* Hand-typed custom item sheet */}
      {customOpen && (
        <CustomItemSheet
          name={customName}
          price={customPrice}
          onName={setCustomName}
          onPrice={setCustomPrice}
          onConfirm={confirmCustomItem}
          onClose={() => setCustomOpen(false)}
        />
      )}

      {/* Mobile cart drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-[60] flex items-end lg:hidden" onClick={() => setCartOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div
            className="relative max-h-[80vh] w-full overflow-hidden rounded-t-3xl bg-white dark:bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-800">
              <span className="font-bold">Your order</span>
              <button onClick={() => setCartOpen(false)} aria-label="Close" className="rounded-lg p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X size={18} className="text-gray-400" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              <CartPanel
                lines={lines}
                showPrices={showPrices}
                onChangeQty={changeQty}
                onRemove={removeLine}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────── subcomponents ─────────────────────── */

function StepDot({ active, done, label, onClick }: {
  active: boolean;
  done: boolean;
  label: string;
  onClick?: () => void;
}) {
  const cls = active
    ? 'bg-[#513012] text-white dark:bg-[#8B5A2B]'
    : done
      ? 'bg-[#513012]/10 text-[#513012] dark:bg-[#8B5A2B]/25 dark:text-amber-300'
      : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${cls} ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {label}
    </button>
  );
}

/**
 * Top-down dining-table glyph for the table picker.
 *
 * A vector rather than a bitmap so it stays crisp and adopts the card's colour
 * (amber when free, blue when the table is already serving). Swap this for an
 * <img>/GIF in `public/` if a photographic look is preferred.
 */
function TableGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="12" cy="12" r="2.4" />
      <circle cx="12" cy="6.3" r="1.2" />
      <circle cx="12" cy="17.7" r="1.2" />
      <circle cx="6.3" cy="12" r="1.2" />
      <circle cx="17.7" cy="12" r="1.2" />
    </svg>
  );
}

function TableStep({ isHotel, tables, search, onSearch, occupied, onPick, onAddExisting }: {
  isHotel: boolean;
  tables: DineLocation[];
  search: string;
  onSearch: (v: string) => void;
  occupied: Map<string, number[]>;
  onPick: (label: string) => void;
  onAddExisting: (orderId: number, label: string) => void;
}) {
  // A free table jumps straight in; an occupied one first asks new-or-append,
  // offering every order already on the table.
  const [choice, setChoice] = useState<{ label: string; orderIds: number[] } | null>(null);
  const servingCount = tables.filter((t) => (occupied.get(t.label)?.length ?? 0) > 0).length;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-gray-700 dark:text-gray-200">
            {isHotel ? 'Select a room' : 'Select a table'}
          </p>
          {servingCount > 0 && (
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500">
              <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
              {servingCount} already serving — tap to add or start new
            </p>
          )}
        </div>
        <div className="relative w-40 sm:w-56">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={isHotel ? 'Find room…' : 'Find table…'}
            className="w-full rounded-xl border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#b8936a] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
        </div>
      </div>

      {tables.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-sm text-gray-400">
          <MapPin size={20} />
          <p>
            No {isHotel ? 'rooms' : 'tables'} found.
            <br />
            Add them on the QR menu page, or use Takeaway.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-7">
          {tables.map((t) => {
            const orderIds = occupied.get(t.label) ?? [];
            const busy = orderIds.length > 0;
            return (
              <button
                key={t.id}
                onClick={() => (busy ? setChoice({ label: t.label, orderIds }) : onPick(t.label))}
                className={`flex h-[74px] flex-col items-center justify-center rounded-2xl border text-center transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  busy
                    ? 'border-blue-300 bg-blue-50 hover:border-blue-500 dark:border-blue-800 dark:bg-blue-950/40 dark:hover:border-blue-500'
                    : 'border-gray-200 bg-white hover:border-[#513012] dark:border-gray-700 dark:bg-gray-900 dark:hover:border-amber-400'
                }`}
              >
                <TableGlyph
                  className={`mb-0.5 h-6 w-6 ${busy ? 'text-blue-500 dark:text-blue-400' : 'text-[#b8936a]'}`}
                />
                <span className={`px-1 text-sm font-bold leading-tight ${busy ? 'text-blue-700 dark:text-blue-300' : ''}`}>
                  {t.label}
                </span>
                {busy && (
                  <span className="mt-0.5 rounded-full bg-blue-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                    {orderIds.length > 1 ? `${orderIds.length} orders` : 'Serving'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <button
        onClick={() => onPick('')}
        className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 py-3 text-sm font-bold text-gray-500 transition-colors hover:border-[#513012] hover:text-[#513012] dark:border-gray-700 dark:text-gray-400 dark:hover:text-amber-300"
      >
        <ShoppingBag size={15} /> Takeaway / no {isHotel ? 'room' : 'table'}
      </button>

      {/* New vs append. An occupied table is never a dead end: staff can still
          start a fresh order on it, or add the basket to what's already there. */}
      {choice && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white p-4 shadow-xl dark:bg-card">
            <h3 className="text-base font-bold">
              {isHotel ? 'Room' : 'Table'} {choice.label}
            </h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {choice.orderIds.length === 1
                ? `Already serving order #${choice.orderIds[0]}. Start a new order or add to it.`
                : `Already serving ${choice.orderIds.length} orders. Add to one of them, or start another.`}
            </p>
            <div className="mt-4 space-y-2">
              {choice.orderIds.map((id) => (
                <button
                  key={id}
                  onClick={() => onAddExisting(id, choice.label)}
                  className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
                >
                  Add to order #{id}
                </button>
              ))}
              <button
                onClick={() => onPick(choice.label)}
                className="w-full rounded-xl border border-gray-200 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                New order on this {isHotel ? 'room' : 'table'}
              </button>
              <button
                onClick={() => setChoice(null)}
                className="w-full py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                Cancel
              </button>
            </div>
            <p className="mt-3 text-[11px] text-gray-400 dark:text-gray-500">
              The {isHotel ? 'room' : 'table'} stays blue until every order on it is settled.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryStep({ entries, search, onSearch, onPick }: {
  entries: { category: Category; items: MenuItem[] }[];
  search: string;
  onSearch: (v: string) => void;
  onPick: (id: number) => void;
}) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-gray-400">
        No categories with items yet. Add menu items first.
      </div>
    );
  }
  const q = search.trim().toLowerCase();
  const visible = q
    ? entries.filter(({ category }) => category.name.toLowerCase().includes(q))
    : entries;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-gray-700 dark:text-gray-200">Choose a category</p>
        <div className="relative w-full sm:w-60">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search categories…"
            className="w-full rounded-xl border border-gray-200 bg-white py-1.5 pl-9 pr-3 text-sm outline-none focus:border-[#b8936a] focus:ring-2 focus:ring-[#b8936a]/25 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400">No categories match “{search}”.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map(({ category, items }) => {
            const img = firstPhoto(category.photos);
            return (
              <button
                key={category.id}
                onClick={() => onPick(category.id)}
                className="group flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white p-2 text-left transition-all hover:-translate-y-0.5 hover:border-[#513012] hover:shadow-md dark:border-gray-700 dark:bg-gray-900 dark:hover:border-amber-400"
              >
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800">
                  {img ? (
                    <Image src={img} alt={category.name} fill className="object-cover" sizes="40px" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center">
                      <UtensilsCrossed size={15} className="text-gray-400" />
                    </span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{category.name}</span>
                  <span className="block text-[11px] text-gray-400 dark:text-gray-500">
                    {items.length} item{items.length === 1 ? '' : 's'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, showPrices, selected, onQuickAdd, onOpenSheet }: {
  item: MenuItem;
  showPrices: boolean;
  selected?: boolean;
  onQuickAdd: () => void;
  onOpenSheet: (focusOverride: boolean) => void;
}) {
  const img = firstPhoto(item.photos);
  const hasVariants = (item.option_groups ?? []).length > 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => { if (hasVariants) onOpenSheet(false); else onQuickAdd(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (hasVariants) onOpenSheet(false);
          else onQuickAdd();
        }
      }}
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all hover:-translate-y-0.5 hover:shadow-md dark:bg-gray-900 ${
        selected
          ? 'border-[#513012] ring-2 ring-[#513012]/30 dark:border-amber-400 dark:ring-amber-400/30'
          : 'border-gray-200 hover:border-[#513012] dark:border-gray-700 dark:hover:border-amber-400'
      }`}
    >
      <div className="relative aspect-[4/3] w-full bg-gray-100 dark:bg-gray-800">
        {img ? (
          <Image src={img} alt={item.name} fill className="object-cover" sizes="160px" />
        ) : (
          <span className="flex h-full w-full items-center justify-center">
            <UtensilsCrossed size={20} className="text-gray-400" />
          </span>
        )}
        {item.is_veg !== undefined && item.is_veg !== null && <VegBadge isVeg={item.is_veg} overlay />}
        {hasVariants && (
          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
            Options
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-2.5">
        <p className="truncate text-sm font-semibold">{item.name}</p>
        {showPrices && (
          <div className="mt-auto flex items-center justify-between pt-1">
            <span className="text-xs font-bold text-[#513012] dark:text-amber-300">
              Rs. {parseFloat(item.price).toFixed(0)}
            </span>
            <button
              onClick={(e) => { e.stopPropagation(); onOpenSheet(true); }}
              className="rounded-md border border-gray-200 px-1.5 py-0.5 text-[10px] font-bold text-gray-500 hover:border-[#513012] hover:text-[#513012] dark:border-gray-700 dark:text-gray-400 dark:hover:text-amber-300"
            >
              Custom
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Variant / custom-price chooser, docked as an inline sub-bar.
 *
 * It replaces the old modal sheet: keeping it beside the item grid means a
 * waiter can price one dish and tap the next without closing and reopening a
 * dialog — the grid never leaves the screen while the cart still builds.
 * On narrow screens it overlays the grid from the left and closes on demand.
 */
function ItemChooserPanel({
  item, selection, onSelectSingle, onToggleMulti, override, onOverride, overrideRef,
  qty, onQty, showPrices, error, onConfirm, onClose,
}: {
  item: MenuItem;
  selection: Record<number, number[]>;
  onSelectSingle: (groupId: number, optionId: number) => void;
  onToggleMulti: (groupId: number, optionId: number) => void;
  override: string;
  onOverride: (v: string) => void;
  overrideRef: RefObject<HTMLInputElement | null>;
  qty: number;
  onQty: (delta: number) => void;
  showPrices: boolean;
  error: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const groups = (item.option_groups ?? []).filter((g) => (g.options ?? []).some((o) => o.status !== false));
  return (
    <aside className="absolute inset-y-0 left-0 z-30 flex w-full max-w-xs flex-col overflow-hidden border-r border-gray-100 bg-white shadow-xl dark:border-gray-800 dark:bg-card sm:static sm:z-auto sm:w-60 sm:max-w-none sm:shadow-none">
      <div className="flex items-start justify-between gap-2 border-b border-gray-100 px-3 py-3 dark:border-gray-800">
        <div className="min-w-0">
          <div className="flex items-center">
            <VegBadge isVeg={item.is_veg} />
            <h3 className="truncate text-sm font-bold text-[#513012] dark:text-amber-300">{item.name}</h3>
          </div>
          <p className="text-[11px] text-gray-400 dark:text-gray-500">
            {groups.length > 0 ? 'Choose options' : 'Set a custom price'}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="shrink-0 rounded-lg p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800">
          <X size={16} className="text-gray-400" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {groups.map((g) => (
          <div key={g.id}>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[#8a6040] dark:text-amber-400">
              {g.name}{g.is_required ? ' *' : ''}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(g.options ?? []).filter((o) => o.status !== false).map((o) => {
                const selected = (selection[g.id] ?? []).includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() => (g.allow_multiple ? onToggleMulti(g.id, o.id) : onSelectSingle(g.id, o.id))}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      selected
                        ? 'border-[#513012] bg-[#f0e6d3] font-bold text-[#513012] dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-[#b8936a]/40 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800'
                    }`}
                  >
                    {selected && <Check size={12} />}
                    {o.name}
                    {showPrices && <span className="text-[10px] text-[#8a6040] dark:text-amber-400">Rs. {parseFloat(o.price).toFixed(0)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {showPrices && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[#8a6040] dark:text-amber-400">
              Custom price (optional)
            </p>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">Rs.</span>
              <input
                ref={overrideRef}
                type="number"
                min={0}
                value={override}
                onChange={(e) => onOverride(e.target.value)}
                placeholder="One-off price"
                className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#b8936a] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              />
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-gray-100 px-3 py-3 dark:border-gray-800">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8a6040] dark:text-amber-400">Quantity</span>
          <div className="flex items-center gap-2">
            <button onClick={() => onQty(-1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"><Minus size={13} /></button>
            <span className="w-7 text-center font-bold">{qty}</span>
            <button onClick={() => onQty(1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"><Plus size={13} /></button>
          </div>
        </div>
        {error && <p className="mb-2 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
        <button
          onClick={onConfirm}
          className="w-full rounded-xl bg-[#513012] py-2.5 text-sm font-bold text-white hover:bg-[#3f250e] dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24]"
        >
          Add to order
        </button>
      </div>
    </aside>
  );
}

function CustomItemSheet({ name, price, onName, onPrice, onConfirm, onClose }: {
  name: string;
  price: string;
  onName: (v: string) => void;
  onPrice: (v: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const valid = name.trim().length > 0 && Number.isFinite(parseFloat(price)) && parseFloat(price) >= 0;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center"
      style={{ background: 'rgba(20,10,2,0.75)', backdropFilter: 'blur(3px)' }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-white p-5 dark:bg-card sm:max-w-sm sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold">Custom item</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-gray-100 p-1.5 dark:bg-gray-800">
            <X size={16} className="text-gray-500" />
          </button>
        </div>
        <div className="space-y-3">
          <LabeledInput placeholder="Item name" value={name} onChange={onName} />
          <LabeledInput placeholder="Price (Rs.)" value={price} onChange={onPrice} />
        </div>
        <button
          onClick={onConfirm}
          disabled={!valid}
          className="mt-4 w-full rounded-xl bg-[#513012] py-3 text-sm font-bold text-white hover:bg-[#3f250e] disabled:opacity-40 dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24]"
        >
          Add to order
        </button>
      </div>
    </div>
  );
}

function CartPanel({ lines, showPrices, onChangeQty, onRemove }: {
  lines: CartLine[];
  showPrices: boolean;
  onChangeQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
}) {
  if (lines.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center text-sm text-gray-400">
        <ShoppingBag size={22} />
        <p>No items yet.<br />Tap a dish to add it.</p>
      </div>
    );
  }
  const total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-3 pt-3 text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">Order</p>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {lines.map((l) => (
          <div key={l.key} className="rounded-xl border border-gray-100 bg-gray-50 p-2.5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{l.name}</p>
                {l.optionLabel && <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">{l.optionLabel}</p>}
                {l.priceOverride !== undefined && (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Custom Rs. {l.priceOverride}</p>
                )}
              </div>
              <button onClick={() => onRemove(l.key)} aria-label="Remove" className="shrink-0 rounded-lg p-1 text-gray-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button onClick={() => onChangeQty(l.key, -1)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-sm hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"><Minus size={12} /></button>
                <span className="w-7 text-center text-sm font-bold">{l.quantity}</span>
                <button onClick={() => onChangeQty(l.key, 1)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-sm hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"><Plus size={12} /></button>
              </div>
              {showPrices && (
                <span className="text-sm font-bold text-[#513012] dark:text-amber-300">
                  Rs. {(l.unitPrice * l.quantity).toFixed(0)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {showPrices && (
        <div className="flex items-center justify-between border-t border-gray-100 px-3 py-3 dark:border-gray-800">
          <span className="text-sm font-bold">Total</span>
          <span className="text-lg font-bold text-[#513012] dark:text-amber-300">Rs. {total.toFixed(0)}</span>
        </div>
      )}
    </div>
  );
}

function LabeledInput({ icon, placeholder, value, onChange, className = '' }: {
  icon?: ReactNode;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">{icon}</span>}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-gray-200 bg-white py-2 ${icon ? 'pl-9' : 'pl-3'} pr-3 text-sm outline-none focus:border-[#b8936a] focus:ring-2 focus:ring-[#b8936a]/25 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100`}
      />
    </div>
  );
}
