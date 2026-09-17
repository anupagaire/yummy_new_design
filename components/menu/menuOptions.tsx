'use client';

/* ------------------------------------------------------------------ *
 * Shared building blocks for menu item variants (option groups) and
 * veg/non-veg badges, used by both the QR menu page and the public
 * restaurant pages.
 *
 * Pricing rule (locked): unit price (ex-VAT) = sum of the selected
 * options' prices. Items without option groups keep the base price.
 * ------------------------------------------------------------------ */

export interface MenuOption {
  id: number;
  name: string;
  price: string;
  is_default?: boolean;
}

export interface MenuOptionGroup {
  id: number;
  name: string;
  is_required?: boolean;
  allow_multiple?: boolean;
  options?: MenuOption[];
}

export interface SelectedOption {
  group_id: number;
  option_id: number;
}

/** Minimal shape any menu item exposes for option pricing/badges. */
export interface OptionableItem {
  id: string | number;
  price: number;
  price_with_vat?: number;
  vat_percentage?: number;
  is_veg?: boolean | null;
  option_groups?: MenuOptionGroup[];
}

/**
 * Round an amount UP to the nearest Rs. 5. Nepal has no notes below Rs. 5, so
 * the payable total is rounded up once so it is settleable with available
 * notes. Must mirror the backend's ``restaurant.pricing.round_up_to_5``.
 */
export function roundUpTo5(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value / 5) * 5;
}

/**
 * Prices are quoted **VAT-excluded** everywhere a customer browses, so the
 * printable bill reads ``Subtotal + VAT = Total`` and matches the menu exactly.
 * The payable total is rounded up once (see {@link orderTotals}).
 */

export function optionByIds(
  item: OptionableItem,
  options: SelectedOption[],
): MenuOption[] {
  const byId = new Map<number, MenuOption>();
  for (const g of item.option_groups || []) {
    for (const o of g.options || []) byId.set(o.id, o);
  }
  return options
    .map((s) => byId.get(s.option_id))
    .filter((o): o is MenuOption => !!o);
}

export function unitPriceExVat(
  item: OptionableItem,
  options: SelectedOption[],
): number {
  if (!item.option_groups || item.option_groups.length === 0) {
    return item.price;
  }
  const selected = optionByIds(item, options);
  if (selected.length === 0) return item.price;
  return selected.reduce((s, o) => s + parseFloat(o.price), 0);
}

/**
 * Price shown on every public card: the item's normal price, **VAT excluded**.
 *
 * Items with options have their base price kept equal to the default selection
 * (see restaurant.menu_defaults on the backend), so this single number is the
 * price the customer sees and what the bill prints as the line's taxable value.
 */
export function displayPrice(item: OptionableItem): number {
  return item.price;
}

/** Ex-VAT line total: unit price (ex-VAT) x quantity. */
export function lineTotalExVat(
  item: OptionableItem,
  options: SelectedOption[],
  quantity: number,
): number {
  return unitPriceExVat(item, options) * quantity;
}

/**
 * Payable breakdown for a cart: ex-VAT subtotal, VAT, and the total rounded up
 * once to Rs. 5 — exactly what the backend computes, so the cart and the
 * printed bill always agree.
 */
export function orderTotals(
  lines: { item: OptionableItem; options?: SelectedOption[]; quantity: number }[],
): { subtotal: number; vat: number; total: number; vatPercent: number } {
  const vatPercent = lines.find((l) => (l.item.vat_percentage || 0) > 0)?.item.vat_percentage || 0;
  const subtotal = lines.reduce(
    (sum, l) => sum + lineTotalExVat(l.item, l.options || [], l.quantity),
    0,
  );
  const vat = Math.round((subtotal * vatPercent) / 100 * 100) / 100;
  const total = roundUpTo5(subtotal + vat);
  return { subtotal, vat, total, vatPercent };
}

/** Human-readable label of the selected options, e.g. "Half, Non-veg". */
export function optionsLabel(
  item: OptionableItem,
  options: SelectedOption[],
): string {
  return optionByIds(item, options)
    .map((o) => o.name)
    .join(', ');
}

/** Stable cart-line key so different option combos of one item stay separate. */
export function lineKeyOf(
  itemId: string | number,
  options: SelectedOption[],
): string {
  const opts = (options || [])
    .map((o) => `${o.group_id}:${o.option_id}`)
    .sort()
    .join(',');
  return `${itemId}|${opts}`;
}

/* ------------------------------------------------------------------ *
 * Veg / non-veg badge (green square + dot / red square + dot).
 * ------------------------------------------------------------------ */
export function VegBadge({ isVeg, overlay = false }: { isVeg?: boolean | null; overlay?: boolean }) {
  if (isVeg === undefined || isVeg === null) return null;
  const color = isVeg ? '#2e7d32' : '#b3261e';
  const dot = (
    <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, display: 'block' }} />
  );
  const label = isVeg ? 'Veg' : 'Non-veg';

  // Overlay variant — pinned to the top-left corner of the item image.
  // The parent element must be ``position: relative``.
  if (overlay) {
    return (
      <span
        className="absolute z-10 inline-flex items-center justify-center shrink-0"
        style={{
          top: 6,
          left: 6,
          width: 16,
          height: 16,
          borderRadius: 4,
          border: `1.5px solid ${color}`,
          background: '#fff',
          boxShadow: '0 1px 4px rgba(0,0,0,0.28)',
        }}
        title={label}
        aria-label={label}
      >
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'block' }} />
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center justify-center shrink-0"
      style={{
        width: 14,
        height: 14,
        borderRadius: 3,
        border: `1.5px solid ${color}`,
        marginRight: 5,
        verticalAlign: 'middle',
      }}
      title={label}
      aria-label={label}
    >
      {dot}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * OptionPickerModal — bottom sheet / centered modal that lets the
 * customer choose variants (Half/Full, 1 pc/2 pc, veg/non-veg, …).
 * State lives in the caller; this component is purely presentational.
 * ------------------------------------------------------------------ */
export function OptionPickerModal({
  item,
  categoryName,
  selection,
  onSelectSingle,
  onToggleMulti,
  onConfirm,
  onClose,
  error,
}: {
  item: OptionableItem & { name: string };
  categoryName: string;
  selection: Record<number, number[]>;
  onSelectSingle: (groupId: number, optionId: number) => void;
  onToggleMulti: (groupId: number, optionId: number) => void;
  onConfirm: () => void;
  onClose: () => void;
  error: string;
}) {
  const selectedOptions: MenuOption[] = [];
  for (const g of item.option_groups || []) {
    for (const oid of selection[g.id] || []) {
      const opt = (g.options || []).find((o) => o.id === oid);
      if (opt) selectedOptions.push(opt);
    }
  }
  // Unit price is quoted VAT-excluded, matching the cards and the bill.
  const unit = selectedOptions.length > 0
    ? selectedOptions.reduce((s, o) => s + parseFloat(o.price), 0)
    : item.price;

  return (
    <div
      className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(20,10,2,0.9)', backdropFilter: 'blur(4px)', zIndex: 60 }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
        style={{ background: '#fffdf8', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}
      >
        <div
          className="px-5 pt-4 pb-3 flex items-start justify-between gap-3"
          style={{ borderBottom: '1px dashed rgba(184,147,106,0.3)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center">
              <VegBadge isVeg={item.is_veg} />
              <h3 className="font-bold menu-serif truncate" style={{ color: '#513012', fontSize: 16 }}>
                {item.name}
              </h3>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: '#9a7458' }}>{categoryName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              color: '#513012',
              fontSize: 16,
              background: 'rgba(184,147,106,0.12)',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {(item.option_groups || []).map((g) => (
            <div key={g.id}>
              <p className="font-bold text-xs uppercase tracking-widest mb-2" style={{ color: '#8a6040' }}>
                {g.name}
                {g.is_required ? ' *' : ''}
              </p>
              <div className="space-y-1.5">
                {(g.options || []).map((o) => {
                  const selected = (selection[g.id] || []).includes(o.id);
                  return (
                    <button
                      key={o.id}
                      onClick={() => (g.allow_multiple ? onToggleMulti(g.id, o.id) : onSelectSingle(g.id, o.id))}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm"
                      style={{
                        border: selected ? '1.5px solid #513012' : '1px solid rgba(184,147,106,0.3)',
                        background: selected ? '#f0e6d3' : '#fffdf8',
                        color: '#513012',
                        cursor: 'pointer',
                        fontWeight: selected ? 700 : 500,
                      }}
                    >
                      <span className="flex items-center gap-2">
                        {g.allow_multiple ? (
                          <span
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 4,
                              border: '1.5px solid #b8936a',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: selected ? '#513012' : 'transparent',
                            }}
                          >
                            {selected && <span style={{ color: '#fff', fontSize: 10 }}>✓</span>}
                          </span>
                        ) : (
                          <span
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: '50%',
                              border: '1.5px solid #b8936a',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {selected && (
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#513012' }} />
                            )}
                          </span>
                        )}
                        {o.name}
                      </span>
                      <span className="text-xs font-bold" style={{ color: '#8a6040' }}>
                        Rs. {parseFloat(o.price).toFixed(0)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="px-5 pb-1 text-xs font-medium" style={{ color: '#c0392b' }}>{error}</p>}

        <div
          className="px-5 py-4 flex items-center justify-between gap-3"
          style={{ borderTop: '1px dashed rgba(184,147,106,0.3)' }}
        >
          <span className="text-sm font-bold" style={{ color: '#513012' }}>
            Rs. {unit.toFixed(0)}{' '}
            <span style={{ fontWeight: 400, fontSize: 10, color: '#9a7458' }}>+ VAT</span>
          </span>
          <button
            onClick={onConfirm}
            className="px-6 py-2.5 rounded-xl font-bold text-sm"
            style={{ background: '#513012', color: '#fdf6ec', border: 'none', cursor: 'pointer' }}
          >
            Add to Order
          </button>
        </div>
      </div>
    </div>
  );
}