'use client';

import { useState, useMemo, useEffect } from 'react';
import MenuSection, { CartItem, AuthData, MenuItem } from '@/components/menu/MenuSection';
import { SelectedOption, lineKeyOf } from '@/components/menu/menuOptions';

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



interface MenuListClientProps {
  initialItems: MenuItem[];
  restaurantId: number;
  acceptsOnlineOrders?: boolean;
}

export default function MenuListClient({ initialItems, restaurantId, acceptsOnlineOrders = true }: MenuListClientProps) {
  // ── Cart state (lifted from MenuSection) ──
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [auth, setAuth] = useState<AuthData | null>(null);

  useEffect(() => {
    setCart(loadCart());
    setCartLoaded(true);
    setAuth(getAuth());
  }, []);

  useEffect(() => {
    if (cart.length > 0) saveCart(cart);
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

  // ── Search & pagination ──
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const filteredItems = useMemo(
    () =>
      initialItems.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase()) ||
        (item.category ?? '').toLowerCase().includes(search.toLowerCase())
      ),
    [initialItems, search]
  );

  const currentItems = filteredItems.slice(0, page * PAGE_SIZE);
  const hasMore = currentItems.length < filteredItems.length;

  const ratingsById = useMemo(() => {
    const map: Record<string | number, { avg: number; count: number }> = {};
    for (const item of initialItems) {
      if (item.rating && item.rating.count > 0) {
        map[item.id] = item.rating;
      }
    }
    return map;
  }, [initialItems]);

  const handleShowMore = () => setPage(prev => prev + 1);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          placeholder="Search menu items by name, description, or category..."
          value={search}
          onChange={handleSearchChange}
          className="w-full px-4 py-3 pl-11 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white shadow-sm transition-all"
        />
        <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      {/* Menu Section */}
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

      {/* Show More Button */}
      {hasMore && (
        <div className="text-center pt-4">
          <button
            onClick={handleShowMore}
            className="px-8 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-sm hover:shadow-md active:scale-95"
          >
            Show More ({filteredItems.length - currentItems.length} remaining)
          </button>
        </div>
      )}
      
      {/* Empty State */}
      {filteredItems.length === 0 && (
        <div className="text-center py-16 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          <p className="text-gray-500 text-lg font-medium">No menu items found matching &quot;{search}&quot;</p>
          <button 
            onClick={() => { setSearch(''); setPage(1); }}
            className="mt-3 text-primary font-semibold hover:underline"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
