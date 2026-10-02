'use client';

import { useState, useMemo, useEffect } from 'react';
import RestaurantAbout from '@/components/restaurant/RestaurantAbout';
import RestaurantTabs from '@/components/home/RestaurantTabs';
import RestaurantHero from '@/components/restaurant/RestaurantHero';
import RestaurantLocation from '@/components/restaurant/RestaurantLocation';
import ScrollToTop from '@/components/ScrollToTop';
import { CartItem, AuthData } from '@/components/menu/MenuSection';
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
function getStoredAuth(): AuthData | null {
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
function saveStoredAuth(d: AuthData) { localStorage.setItem(AUTH_KEY, JSON.stringify(d)); }
function clearStoredAuth() { localStorage.removeItem(AUTH_KEY); }

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  price_with_vat: number;
  vat_percentage: number;
  image: string | null;
  category: string;
  rating: { avg: number; count: number };
}

interface RestaurantPageClientProps {
  restaurant: any;
  restaurantImage: string;
  menuItems: MenuItem[];
  restaurantId: number;
  branches: { id: number; name: string; address: string; city: string }[];
  brandSlug: string;
  jsonLdHtml?: string;
  breadcrumbsHtml?: string;
}

export default function RestaurantPageClient({
  restaurant, restaurantImage, menuItems, restaurantId, branches, brandSlug,
}: RestaurantPageClientProps) {
  // ── Cart state (single source of truth) ──
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [auth, setAuth] = useState<AuthData | null>(null);

  useEffect(() => {
    setCart(loadCart());
    setAuth(getStoredAuth());
  }, []);

  useEffect(() => {
    if (cart.length > 0) saveCart(cart);
  }, [cart]);

  const handleAuthChange = (a: AuthData | null) => {
    if (a) saveStoredAuth(a); else clearStoredAuth();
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

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <ScrollToTop />
      {/* Restaurant JSON-LD is rendered on the server in the page component
          (see app/(main)/restaurants/[slug]/page.tsx) so its @id/url point at
          the frontend site and it carries alternateName/geo/cuisine/rating. */}

      <RestaurantHero restaurant={restaurant} restaurantImage={restaurantImage} />

      <RestaurantAbout
        restaurant={restaurant}
        addToCart={addToCart}
        getQty={getQty}
        updateQty={updateQty}
      />

      <div id="branches" className="max-w-325 mx-auto px-4 sm:px-6 pt-6 pb-16 sm:pb-20">
        <RestaurantTabs
          menuItems={menuItems}
          restaurantId={restaurantId}
          branches={branches}
          brandSlug={brandSlug}
          acceptsOnlineOrders={restaurant.accepts_online_orders !== false}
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
      </div>

      <RestaurantLocation restaurant={restaurant} />
    </div>
  );
}
