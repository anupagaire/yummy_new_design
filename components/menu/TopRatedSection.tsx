'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Plus, Minus } from 'lucide-react';
import { getRestaurantDetail, buildRatingsById } from '@/lib/restaurant';
import { resolveUrl } from '@/lib/utils';
import {
  SelectedOption,
  VegBadge,
  lineKeyOf,
  fromPriceWithVat,
  OptionPickerModal,
} from '@/components/menu/menuOptions';

interface TopRatedSectionClientProps {
  restaurantId: number;
  slug?: string;
  limit?: number;
  acceptsOnlineOrders?: boolean;
  addToCart?: (item: any, options?: SelectedOption[]) => void;
  getQty?: (itemId: string | number) => number;
  updateQty?: (cartKey: string, delta: number) => void;
}

export default function TopRatedSectionClient({
  restaurantId, slug, limit = 3, acceptsOnlineOrders = true,
  addToCart: addToCartProp, getQty: getQtyProp, updateQty: updateQtyProp,
}: TopRatedSectionClientProps) {
  const [topRated, setTopRated] = useState<any[]>([]);
  const [ratingsById, setRatingsById] = useState<Record<number, { avg: number; count: number }>>({});
  const [loading, setLoading] = useState(true);

  // ── Option-group picker for items with variants (Half/Full, 1pc/2pc, …) ──
  const [pickerItem, setPickerItem] = useState<any | null>(null);
  const [pickerSelection, setPickerSelection] = useState<Record<number, number[]>>({});
  const [pickerError, setPickerError] = useState('');

  useEffect(() => {
    async function fetchData() {
      try {
        const restaurant = await getRestaurantDetail(restaurantId);
        if (!restaurant) return;
        const categoryMap = Object.fromEntries(
          (restaurant.categories ?? []).map((cat: any) => [cat.id, cat.name])
        );
        const activeMenus = (restaurant.menus ?? []).filter((item: any) => item.status);
        const menuItems = activeMenus.map((item: any) => ({
          id: item.id,
          name: item.name,
          description: item.description || '',
          price: parseFloat(item.price),
          price_with_vat: item.price_with_vat ? parseFloat(item.price_with_vat) : parseFloat(item.price),
          vat_percentage: parseFloat(item.vat_percentage ?? 0),
          image: resolveUrl(item.photos?.[0]?.photo_url),
          category: item.category_name || categoryMap[item.category] || 'Other',
          is_veg: item.is_veg ?? null,
          option_groups: item.option_groups ?? undefined,
        }));
        const ratingsMap = buildRatingsById(activeMenus);
        const sorted = [...menuItems]
          .filter((m: any) => (ratingsMap[m.id]?.count ?? 0) > 0)
          .sort((a: any, b: any) => (ratingsMap[b.id]?.avg ?? 0) - (ratingsMap[a.id]?.avg ?? 0))
          .slice(0, limit);
        setTopRated(sorted);
        setRatingsById(ratingsMap);
      } catch (err) {
        console.error('Failed to fetch top rated:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [restaurantId, limit]);

  if (loading || topRated.length === 0) return null;

  const medals = ['🥇', '🥈', '🥉'];
  const hasCartProps = !!addToCartProp && !!getQtyProp && !!updateQtyProp;

  const openPicker = (item: any) => {
    const selection: Record<number, number[]> = {};
    for (const g of item.option_groups || []) {
      if (g.is_required && !g.allow_multiple) {
        const def = (g.options || []).find((o: any) => o.is_default) || (g.options || [])[0];
        selection[g.id] = def ? [def.id] : [];
      } else {
        selection[g.id] = [];
      }
    }
    setPickerItem(item);
    setPickerSelection(selection);
    setPickerError('');
  };

  const confirmPicker = () => {
    if (!pickerItem || !addToCartProp) return;
    const options: SelectedOption[] = [];
    for (const g of pickerItem.option_groups || []) {
      const ids = pickerSelection[g.id] || [];
      if (g.is_required && !g.allow_multiple && ids.length !== 1) {
        setPickerError(`Please choose an option for "${g.name}".`);
        return;
      }
      if (!g.allow_multiple && ids.length > 1) {
        setPickerError(`Only one option can be selected for "${g.name}".`);
        return;
      }
      for (const oid of ids) options.push({ group_id: g.id, option_id: oid });
    }
    addToCartProp(pickerItem, options);
    setPickerItem(null);
  };

  return (
    <div className="pt-4 sm:pt-8 pb-2">
      <div className="flex items-center justify-between mb-3 sm:mb-5 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-primary leading-none">Top Rated</h2>
            <p className="text-[10px] sm:text-xs text-primary/50 mt-0.5">Loved by customers</p>
          </div>
        </div>
        <span className="text-[10px] sm:text-xs bg-secondary/10 border border-secondary/30 text-secondary px-2 sm:px-3 py-0.5 sm:py-1 rounded-full font-semibold">
          Customer picks
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
        {topRated.map((item: any, index: number) => {
          const rating = ratingsById[item.id] || { avg: 0, count: 0 };
          const qty = hasCartProps ? getQtyProp!(item.id) : 0;
          return (
            <div key={item.id} className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-accent hover:shadow-md transition-all duration-200 flex gap-0">
              <div className="relative w-20 sm:w-28 shrink-0 bg-primary/5">
                {item.image ? (
                  <Image src={item.image} alt={item.name} fill className="object-cover" sizes="112px" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-2xl sm:text-3xl">🍽️</div>
                )}
                <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 text-base sm:text-lg leading-none drop-shadow">{medals[index]}</span>
                <VegBadge isVeg={item.is_veg} overlay />
              </div>

              <div className="flex-1 p-2 sm:p-3 flex flex-col justify-between min-w-0">
                <div>
                  <p className="font-semibold text-xs sm:text-sm text-primary line-clamp-1">
                    {item.name}
                  </p>
                  {item.description && (
                    <p className="text-[10px] sm:text-xs text-primary/50 mt-0.5 line-clamp-1 sm:line-clamp-2 leading-relaxed">{item.description}</p>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div>
                    {item.option_groups && item.option_groups.length > 0 ? (
                      <span className="text-xs sm:text-sm font-bold text-primary">from Rs. {fromPriceWithVat(item).toFixed(0)}</span>
                    ) : (
                      <span className="text-xs sm:text-sm font-bold text-primary">Rs. {item.price_with_vat.toLocaleString()}</span>
                    )}
                    {(item.vat_percentage ?? 0) > 0 && <span className="block text-[9px] text-green-600 font-medium">VAT incl.</span>}
                  </div>
                  <div className="flex items-center gap-0.5 sm:gap-1 bg-secondary px-1.5 sm:px-2 py-0.5 rounded-full">
                    <span className="text-white text-xs">★</span>
                    <span className="text-xs font-bold text-white">{rating.avg.toFixed(1)}</span>
                    <span className="text-xs text-white/70">({rating.count})</span>
                  </div>
                </div>
                {acceptsOnlineOrders && (
                  hasCartProps ? (
                    item.option_groups && item.option_groups.length > 0 ? (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {qty > 0 && <span className="text-xs font-bold" style={{ color: '#513012' }}>×{qty}</span>}
                        <button
                          onClick={() => openPicker(item)}
                          className="flex-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white justify-center cursor-pointer active:scale-95 transition-transform"
                          style={{ background: '#513012' }}
                        >
                          🛒 Order
                        </button>
                      </div>
                    ) : qty === 0 ? (
                      <button onClick={() => addToCartProp!(item, [])} className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white w-full justify-center cursor-pointer active:scale-95 transition-transform" style={{ background: '#513012' }}>
                        🛒 Order
                      </button>
                    ) : (
                      <div className="mt-2 flex items-center gap-1 bg-secondary rounded-xl px-2 py-1 justify-center">
                        <button onClick={() => updateQtyProp!(lineKeyOf(item.id, []), -1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors"><Minus size={12} /></button>
                        <span className="text-white font-bold text-sm w-5 text-center">{qty}</span>
                        <button onClick={() => updateQtyProp!(lineKeyOf(item.id, []), 1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors"><Plus size={12} /></button>
                      </div>
                    )
                  ) : (
                    slug && (
                      <button onClick={() => {
                        const cartKey = 'qr_menu_cart';
                        try {
                          const existing = JSON.parse(localStorage.getItem(cartKey) || '[]');
                          const found = existing.find((c: any) => c.item?.id === item.id);
                          if (found) { found.quantity += 1; } else {
                            existing.push({ item: { id: item.id, name: item.name, description: item.description || '', price: item.price_with_vat ?? item.price, price_with_vat: item.price_with_vat, vat_percentage: item.vat_percentage, image: item.image || null, category: item.category }, quantity: 1 });
                          }
                          localStorage.setItem(cartKey, JSON.stringify(existing));
                        } catch {}
                        window.location.href = `/restaurants/${slug}/menu`;
                      }} className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white w-full justify-center cursor-pointer" style={{ background: '#513012' }}>
                        🛒 Order
                      </button>
                    )
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 mt-4 sm:mt-8 mb-2">
        <div className="flex-1 h-px bg-gray-100" />
        {slug ? (
          <Link href={`/restaurants/${slug}/menu`} className="text-[10px] sm:text-xs text-secondary font-semibold px-1.5 sm:px-2 hover:underline whitespace-nowrap">View Full Menu →</Link>
        ) : (
          <span className="text-xs text-primary/50 font-medium px-2">Full Menu</span>
        )}
        <div className="flex-1 h-px bg-gray-100" />
      </div>

      {pickerItem && (
        <OptionPickerModal
          item={pickerItem}
          categoryName={pickerItem.category || ''}
          selection={pickerSelection}
          error={pickerError}
          onSelectSingle={(groupId, optionId) =>
            setPickerSelection((s) => ({ ...s, [groupId]: [optionId] }))
          }
          onToggleMulti={(groupId, optionId) =>
            setPickerSelection((s) => {
              const cur = s[groupId] || [];
              return {
                ...s,
                [groupId]: cur.includes(optionId)
                  ? cur.filter((x) => x !== optionId)
                  : [...cur, optionId],
              };
            })
          }
          onConfirm={confirmPicker}
          onClose={() => setPickerItem(null)}
        />
      )}
    </div>
  );
}
