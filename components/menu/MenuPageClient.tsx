'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { Plus, Minus } from 'lucide-react';
import MenuSection, { CartItem, AuthData, MenuItem } from '@/components/menu/MenuSection';
import CategorySlider from '@/components/home/CategorySlider';
import { SelectedOption, lineKeyOf, VegBadge, fromPriceWithVat, OptionPickerModal } from '@/components/menu/menuOptions';
import { motion, AnimatePresence } from 'framer-motion';

const CART_KEY = 'qr_menu_cart';
const AUTH_KEY = 'qr_menu_auth';

function saveCart(cart: CartItem[]): void {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
}
function loadCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_KEY);
    if (saved) { const p = JSON.parse(saved); if (Array.isArray(p)) return p; }
  } catch {}
  return [];
}
function clearCart() { try { localStorage.removeItem(CART_KEY); } catch {} }
function getAuth(): AuthData | null {
  try {
    const s = localStorage.getItem(AUTH_KEY);
    if (s) return JSON.parse(s);
    const dashToken = localStorage.getItem('access_token');
    const dashRefresh = localStorage.getItem('refresh_token');
    if (dashToken) {
      const dashUser = JSON.parse(localStorage.getItem('user') || '{}');
      return { access: dashToken, refresh: dashRefresh || '', email: dashUser.email || '' };
    }
    return null;
  } catch { return null; }
}
function saveAuth(d: AuthData) { localStorage.setItem(AUTH_KEY, JSON.stringify(d)); }
function clearAuth() { localStorage.removeItem(AUTH_KEY); }



interface TopRatedItem {
  id: number;
  name: string;
  description: string;
  price: number;
  price_with_vat: number;
  vat_percentage: number;
  image: string;
  category: string;
  rating: { avg: number; count: number };
  is_veg?: boolean | null;
  option_groups?: { id: number; name: string; is_required?: boolean; allow_multiple?: boolean; options?: { id: number; name: string; price: string; is_default?: boolean }[] }[];
}

interface Props {
  menuItems: MenuItem[];
  topRated: TopRatedItem[];
  restaurantId: number;
  restaurantName: string;
  acceptsOnlineOrders: boolean;
  totalItems: number;
}

export default function MenuPageClient({ menuItems, topRated, restaurantId, restaurantName, acceptsOnlineOrders, totalItems }: Props) {
  // ── Cart state (single source of truth) ──
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [auth, setAuth] = useState<AuthData | null>(null);

  useEffect(() => {
    setCart(loadCart());
    setAuth(getAuth());
  }, []);

  useEffect(() => {
    // Only save non-empty carts to avoid overwriting external writes on mount
    if (cart.length > 0) {
      saveCart(cart);
    }
  }, [cart]);

  const handleAuthChange = (a: AuthData | null) => {
    if (a) saveAuth(a); else clearAuth();
    setAuth(a);
  };

  const addToCart = (item: MenuItem, options: SelectedOption[] = []) => {
    setCart((prev) => {
      const key = lineKeyOf(item.id, options);
      const existing = prev.find((c) => lineKeyOf(c.item.id, c.options || []) === key);
      if (existing) {
        return prev.map((c) =>
          lineKeyOf(c.item.id, c.options || []) === key ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { item: item as any, quantity: 1, options }];
    });
  };

  const updateQty = (cartKey: string, delta: number) => {
    setCart((prev) => {
      const updated = prev
        .map((c) => lineKeyOf(c.item.id, c.options || []) === cartKey ? { ...c, quantity: c.quantity + delta } : c)
        .filter((c) => c.quantity > 0);
      if (updated.length === 0) clearCart();
      return updated;
    });
  };

  const getQty = (itemId: string | number) =>
    cart.filter((c) => c.item.id === itemId).reduce((s, c) => s + c.quantity, 0);

  const handleOrderSuccess = () => {
    setCart([]);
    clearCart();
    setDrawerOpen(false);
    setOrderSuccess(true);
  };

  // ── Option-group picker for items with variants ──
  const [pickerItem, setPickerItem] = useState<MenuItem | null>(null);
  const [pickerSelection, setPickerSelection] = useState<Record<number, number[]>>({});
  const [pickerError, setPickerError] = useState('');

  const openPicker = (item: MenuItem) => {
    const selection: Record<number, number[]> = {};
    for (const g of item.option_groups || []) {
      if (g.is_required && !g.allow_multiple) {
        const def = (g.options || []).find((o) => o.is_default) || (g.options || [])[0];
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
    if (!pickerItem) return;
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
    addToCart(pickerItem, options);
    setPickerItem(null);
  };

  // ── Search & pagination ──
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const filteredItems = useMemo(
    () =>
      menuItems.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase()) ||
        (item.category ?? '').toLowerCase().includes(search.toLowerCase())
      ),
    [menuItems, search]
  );

  const currentItems = filteredItems.slice(0, page * PAGE_SIZE);
  const hasMore = currentItems.length < filteredItems.length;

  const ratingsById = useMemo(() => {
    const map: Record<string | number, { avg: number; count: number }> = {};
    for (const item of menuItems) {
      if (item.rating && item.rating.count > 0) map[item.id] = item.rating;
    }
    return map;
  }, [menuItems]);

  return (
    <>
      {/* ── Header ── */}
      <div className="relative w-full h-36 sm:h-32 bg-gradient-to-br from-primary via-[#132842] to-primary overflow-hidden">
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
              Menu of {restaurantName}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="text-white/40 text-xs">•</span>
              <span className="text-sm text-white/75">{totalItems} items</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        {/* ── Top Rated ── */}
        {topRated.length > 0 && (
          <div className="pt-8 pb-2">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div>
                  <h2 className="text-lg font-bold text-primary leading-none">Top Rated</h2>
                  <p className="text-xs text-primary/50 mt-0.5">Loved by customers</p>
                </div>
              </div>
              <span className="text-xs bg-secondary/10 border border-secondary/30 text-secondary px-3 py-1 rounded-full font-semibold">
                Customer picks
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {topRated.map((item, index) => {
                const rating = item.rating;
                const medals = ['🥇', '🥈', '🥉'];
                const qty = getQty(item.id);
                return (
                  <div
                    key={item.id}
                    className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-accent hover:shadow-md transition-all duration-200 flex gap-0"
                  >
                    <div className="relative w-28 shrink-0 bg-primary/5">
                      {item.image ? (
                        <Image 
                          src={item.image} 
                          alt={item.name} 
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover"
                          priority={index < 3}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl">🍽️</div>
                      )}
                      <span className="absolute top-2 right-2 text-lg leading-none drop-shadow">
                        {medals[index]}
                      </span>
                      <VegBadge isVeg={item.is_veg} overlay />
                    </div>
                    <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                      <div>
                        <p className="font-semibold text-sm text-primary line-clamp-1">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="text-xs text-primary/50 mt-0.5 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div>
                          {item.option_groups && item.option_groups.length > 0 ? (
                            <span className="text-sm font-bold text-primary">
                              from Rs. {fromPriceWithVat(item).toFixed(0)}
                            </span>
                          ) : (
                            <span className="text-sm font-bold text-primary">
                              Rs. {item.price_with_vat.toLocaleString()}
                            </span>
                          )}
                          {item.vat_percentage > 0 && (
                            <span className="block text-[9px] text-green-600 font-medium">VAT incl.</span>
                          )}
                        </div>
                        {rating.count > 0 && (
                          <div className="flex items-center gap-1 bg-secondary px-2 py-0.5 rounded-full">
                            <span className="text-white text-xs">★</span>
                            <span className="text-xs font-bold text-white">{rating.avg.toFixed(1)}</span>
                            <span className="text-xs text-white/70">({rating.count})</span>
                          </div>
                        )}
                      </div>
                      {acceptsOnlineOrders && (
                        item.option_groups && item.option_groups.length > 0 ? (
                          <div className="mt-2 flex items-center justify-between gap-2">
                            {qty > 0 && <span className="text-xs font-bold" style={{ color: '#513012' }}>×{qty}</span>}
                            <button
                              onClick={() => openPicker(item)}
                              className="flex-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white justify-center active:scale-95 transition-transform"
                              style={{ background: '#513012' }}
                            >
                              🛒 Order
                            </button>
                          </div>
                        ) : qty === 0 ? (
                          <button
                            onClick={() => addToCart(item, [])}
                            className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white w-full justify-center active:scale-95 transition-transform"
                            style={{ background: '#513012' }}
                          >
                            🛒 Order
                          </button>
                        ) : (
                          <div className="mt-2 flex items-center gap-1 bg-secondary rounded-xl px-2 py-1 justify-center">
                            <button onClick={() => updateQty(lineKeyOf(item.id, []), -1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors">
                              <Minus size={12} />
                            </button>
                            <span className="text-white font-bold text-sm w-5 text-center">{qty}</span>
                            <button onClick={() => updateQty(lineKeyOf(item.id, []), 1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors">
                              <Plus size={12} />
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3 mt-8 mb-2">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-xs text-primary/50 font-medium px-2">Full Menu</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>
          </div>
        )}

        {/* ── Full Menu (with search + pagination) ── */}
        <div className="space-y-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Search menu items..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full px-4 py-3 pl-11 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white shadow-sm transition-all"
            />
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <MenuSection
            menuItems={currentItems}
            restaurantId={restaurantId}
            acceptsOnlineOrders={acceptsOnlineOrders}
            ratingsById={ratingsById}
            cart={cart}
            addToCart={addToCart}
            updateQty={updateQty}
            getQty={getQty}
            auth={auth}
            handleAuthChange={handleAuthChange}
            drawerOpen={drawerOpen}
            setDrawerOpen={setDrawerOpen}
            orderSuccess={orderSuccess}
            setOrderSuccess={setOrderSuccess}
            handleOrderSuccess={handleOrderSuccess}
          />

          {hasMore && (
            <div className="text-center pt-4">
              <button
                onClick={() => setPage(p => p + 1)}
                className="px-8 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-sm hover:shadow-md active:scale-95"
              >
                Show More ({filteredItems.length - currentItems.length} remaining)
              </button>
            </div>
          )}

          {filteredItems.length === 0 && (
            <div className="text-center py-16 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <p className="text-gray-500 text-lg font-medium">No items found matching &quot;{search}&quot;</p>
              <button onClick={() => { setSearch(''); setPage(1); }} className="mt-3 text-primary font-semibold hover:underline">
                Clear search
              </button>
            </div>
          )}
        </div>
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
    </>
  );
}
