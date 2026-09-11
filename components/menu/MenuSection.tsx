"use client";

import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart, X, Plus, Minus,User,
  Truck, CheckCircle2, UtensilsCrossed
} from 'lucide-react';
import Image from 'next/image';
import OrderDrawer from '@/components/menu/OrderDrawer';
import MenuReviewSection from './MenuReviewSection';
import CategorySlider from '@/components/home/CategorySlider';
import { useRouter } from 'next/navigation';
import {
  MenuOptionGroup,
  SelectedOption,
  VegBadge,
  unitPriceWithVat,
  fromPriceWithVat,
  lineKeyOf,
  OptionPickerModal,
} from '@/components/menu/menuOptions';
export interface MenuItem {
  id: string | number;
  name: string;
  description: string;
  price: number;
  price_with_vat?: number;
  vat_percentage?: number;
  image: string | null;
  category?: string;
  rating?: { avg: number; count: number };
  is_veg?: boolean | null;
  option_groups?: MenuOptionGroup[];
}

export interface CartItem { item: MenuItem & { photo_url?: string | null; photos?: { photo_url?: string | null }[] }; quantity: number; options?: SelectedOption[]; }

export interface AuthData { access: string; refresh: string; email: string; }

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

interface MenuSectionProps {
  menuItems: any[];
  restaurantId: number;
  acceptsOnlineOrders: boolean;
  ratingsById?: Record<number, { avg: number; count: number }>;
  // Cart props — optional, falls back to internal state when not provided (e.g. RestaurantTabs)
  cart?: CartItem[];
  addToCart?: (item: MenuItem, options?: SelectedOption[]) => void;
  updateQty?: (cartKey: string, delta: number) => void;
  getQty?: (itemId: string | number) => number;
  auth?: AuthData | null;
  handleAuthChange?: (a: AuthData | null) => void;
  drawerOpen?: boolean;
  setDrawerOpen?: (open: boolean) => void;
  orderSuccess?: boolean;
  setOrderSuccess?: (v: boolean) => void;
  handleOrderSuccess?: () => void;
}

function getCategoryEmoji(category?: string): string {
  const map: Record<string, string> = { pizza: '🍕', burger: '🍔', drink: '🥤', drinks: '🥤', coffee: '☕', dessert: '🍰', desserts: '🍰', soup: '🍜', salad: '🥗', starter: '🥗', starters: '🥗', food: '🍛', noodle: '🍜', sushi: '🍣', sandwich: '🥪', pasta: '🍝', bread: '🥖' };
  const key = (category ?? '').toLowerCase();
  for (const [k, v] of Object.entries(map)) { if (key.includes(k)) return v; }
  return '🍽️';
}

const cardVariant = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } };
const stagger = { show: { transition: { staggerChildren: 0.05 } } };

function CartBar({ cart, onOpen }: { cart: CartItem[]; onOpen: () => void }) {
  const totalItems = cart.reduce((s, c) => s + c.quantity, 0);
  const totalPrice = cart.reduce((s, c) => s + unitPriceWithVat(c.item, c.options || []) * c.quantity, 0);
  if (totalItems === 0) return null;
  return (
    <div className="fixed bottom-4 sm:bottom-6 left-0 right-0 z-50 flex justify-center px-3 sm:px-4">
      <button onClick={onOpen} className="flex items-center bg-secondary text-white justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl shadow-2xl w-full max-w-sm">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span className="bg-white/20 rounded-lg px-2 py-0.5 text-xs font-bold">{totalItems}</span>
          items in cart
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <ShoppingCart size={15} />
          View Order · Rs. {totalPrice.toFixed(0)}
        </span>
      </button>
    </div>
  );
}

function OrderSuccess({ onBack,  restaurantSlug }: { 
  onBack: () => void; 
  orderId?: number; 
  restaurantSlug?: string;
}) {
  const router = useRouter();

  const handleTrackOrder = () => {
    // Go to customer orders page
    router.push('/customer/orders');
  };

  const handleBackToMenu = () => {
    if (restaurantSlug) {
      router.push(`/restaurants/${restaurantSlug}`);
    } else {
      onBack();
    }
  };

  const handleGoToLogin = () => {
    router.push('/login?redirect=/customer/orders');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center px-8 bg-white/95 backdrop-blur-sm">
      <div className="max-w-sm w-full bg-white rounded-3xl p-8 shadow-2xl border border-black/5">
        {/* Success Icon */}
        <div className="text-6xl mb-4">🎉</div>
        
        <h2 className="font-bold text-2xl text-black mb-1">Order Placed!</h2>
        
        <p className="text-sm text-green-600 font-semibold flex items-center justify-center gap-1 mb-4">
          <Truck size={14} /> On its way to you
        </p>
        
        <p className="text-sm text-black/50 mb-6 max-w-xs mx-auto">
          Your order has been received. We&apos;ll contact you shortly to confirm delivery.
        </p>

      
        <div className="space-y-2.5">
          {/* Track Order Button */}
          <button
            onClick={handleTrackOrder}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-black text-white hover:bg-black/80 transition-all"
          >
            <Truck size={18} />
            Track Order
          </button>

          {/* Back to Menu Button */}
          <button
            onClick={handleBackToMenu}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold border-2 border-black/10 text-black hover:bg-black/5 transition-all"
          >
            <UtensilsCrossed size={18} />
            Back to Menu
          </button>

          {/* Divider */}
          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-black/5"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-white text-black/30">or</span>
            </div>
          </div>

          {/* Login Portal Link */}
          <button
            onClick={handleGoToLogin}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-medium text-black/40 hover:text-black hover:bg-black/5 transition-all"
          >
            <User size={16} />
            Go to Login Portal
          </button>
        </div>
      </div>
    </div>
  );
}

function MenuCard({ item, restaurantId, qty, onAdd, onUpdate, rating, acceptsOnlineOrders }: {
  item: MenuItem;
  restaurantId: number;
  qty: number;
  onAdd: () => void;
  onUpdate: (delta: number) => void;
  rating?: { avg: number; count: number };
  acceptsOnlineOrders?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const showPlaceholder = !item.image || imgError;
  const displayRating = rating || { avg: 0, count: 0 };

  const handleDrawerClose = useCallback(() => { setReviewDrawerOpen(false); }, []);

  return (
    <>
      <motion.div variants={cardVariant} layout className="bg-white rounded-2xl border border-gray-100 hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden h-full">
        <div className="relative w-full h-40 bg-gray-50 flex-shrink-0">
          {showPlaceholder ? (
            <div className="w-full h-full min-h-[112px] flex items-center justify-center text-4xl bg-gray-100">{getCategoryEmoji(item.category)}</div>
          ) : (
            <Image src={item.image!} alt={item.name} fill sizes="(max-width: 640px) 112px, 33vw" onError={() => setImgError(true)} className="object-cover" />
          )}
          <VegBadge isVeg={item.is_veg} overlay />
        </div>
        <div className="flex flex-col flex-1 p-3 sm:p-4 min-w-0">
          {item.category && (
            <span className="text-[10px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full w-fit mb-1.5 uppercase tracking-wide">{item.category}</span>
          )}
          <h3 className="font-bold text-sm text-gray-900 line-clamp-2 leading-snug">
            {item.name}
          </h3>
          <button onClick={() => setReviewDrawerOpen(true)} className="flex items-center gap-1 mt-1.5 w-fit cursor-pointer hover:opacity-80 transition-opacity" style={{ background: 'none', border: 'none', padding: 0 }} title="Tap to read or write a review">
            {displayRating.count > 0 ? (
              <span className="inline-flex flex-col gap-0.5">
                <span className="inline-flex items-center gap-1 bg-green-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                  {displayRating.avg.toFixed(1)} ★
                  <span className="font-normal text-green-100">({displayRating.count})</span>
                </span>
                <span className="text-[10px] text-gray-500 font-semibold flex items-center gap-0.5">✏️ Write a review & rate</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-gray-100 border border-gray-200 text-gray-600 text-[10px] font-semibold px-2 py-0.5 rounded-full">✏️ Write a review</span>
            )}
          </button>
          {item.description && <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">{item.description}</p>}
          <div className="flex-1"></div>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-50">
            <div>
              {item.option_groups && item.option_groups.length > 0 ? (
                <span className="font-bold text-base text-gray-900">from Rs. {fromPriceWithVat(item).toFixed(0)}</span>
              ) : (
                <span className="font-bold text-base text-gray-900">Rs. {(item.price_with_vat ?? item.price).toLocaleString()}</span>
              )}
              {(item.vat_percentage ?? 0) > 0 && <span className="block text-[9px] text-green-600 font-medium">VAT incl.</span>}
            </div>
            {acceptsOnlineOrders !== false && (
              qty === 0 ? (
                <button onClick={onAdd} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer active:scale-95 transition-transform" style={{ background: '#513012' }}>🛒 Order</button>
              ) : (
                <div className="flex items-center gap-1 bg-secondary rounded-xl px-2 py-1">
                  <button onClick={() => onUpdate(-1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors"><Minus size={12} /></button>
                  <span className="text-white font-bold text-sm w-5 text-center">{qty}</span>
                  <button onClick={() => onUpdate(1)} className="w-6 h-6 flex items-center justify-center text-white rounded-full hover:bg-white/20 transition-colors"><Plus size={12} /></button>
                </div>
              )
            )}
          </div>
        </div>
      </motion.div>
      {reviewDrawerOpen && <MenuReviewSection menuId={Number(item.id)} menuName={item.name} restaurantId={restaurantId} onClose={handleDrawerClose} />}
    </>
  );
}

export default function MenuSection(props: MenuSectionProps) {
  const {
    menuItems, restaurantId, acceptsOnlineOrders, ratingsById,
    cart: cartProp, addToCart: addToCartProp, updateQty: updateQtyProp, getQty: getQtyProp,
    auth: authProp, handleAuthChange: handleAuthChangeProp,
    drawerOpen: drawerOpenProp, setDrawerOpen: setDrawerOpenProp,
    orderSuccess: orderSuccessProp, setOrderSuccess: setOrderSuccessProp,
    handleOrderSuccess: handleOrderSuccessProp,
  } = props;

  // ── Internal fallback state (used when props are not provided, e.g. RestaurantTabs) ──
  const [internalCart, setInternalCart] = useState<CartItem[]>([]);
  const [internalCartLoaded, setInternalCartLoaded] = useState(false);
  const [internalDrawerOpen, setInternalDrawerOpen] = useState(false);
  const [internalOrderSuccess, setInternalOrderSuccess] = useState(false);
  const [internalAuth, setInternalAuth] = useState<AuthData | null>(null);

  // Initialize internal state from localStorage on first render
  if (!internalCartLoaded) {
    setInternalCart(loadCart());
    setInternalCartLoaded(true);
    setInternalAuth(getStoredAuth());
  }

  // Use provided props or fall back to internal state
  const cart = cartProp ?? internalCart;
  const drawerOpen = drawerOpenProp ?? internalDrawerOpen;
  const orderSuccess = orderSuccessProp ?? internalOrderSuccess;
  const auth = authProp ?? internalAuth;

  const handleAuthChangeInternal = (a: AuthData | null) => {
    if (a) saveStoredAuth(a); else clearStoredAuth();
    setInternalAuth(a);
  };
  const handleAuthChange = handleAuthChangeProp ?? handleAuthChangeInternal;

  const addToCartInternal = (item: MenuItem, options: SelectedOption[] = []) => {
    setInternalCart((prev) => {
      const key = lineKeyOf(item.id, options);
      const existing = prev.find((c) => lineKeyOf(c.item.id, c.options || []) === key);
      if (existing) {
        return prev.map((c) => (lineKeyOf(c.item.id, c.options || []) === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { item: item as any, quantity: 1, options }];
    });
  };
  const addToCart = addToCartProp ?? addToCartInternal;

  const updateQtyInternal = (cartKey: string, delta: number) => {
    setInternalCart((prev) => {
      const updated = prev
        .map((c) => (lineKeyOf(c.item.id, c.options || []) === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0);
      if (updated.length === 0) clearCart();
      return updated;
    });
  };
  const updateQty = updateQtyProp ?? updateQtyInternal;

  const getQtyInternal = (itemId: string | number) =>
    internalCart.filter((c) => c.item.id === itemId).reduce((s, c) => s + c.quantity, 0);
  const getQty = getQtyProp ?? getQtyInternal;

  const handleOrderSuccessInternal = () => {
    setInternalCart([]);
    clearCart();
    setInternalDrawerOpen(false);
    setInternalOrderSuccess(true);
  };
  const handleOrderSuccess = handleOrderSuccessProp ?? handleOrderSuccessInternal;

  // ── Option-group picker (items with variants like Half/Full, 1pc/2pc) ──
  const [pickerItem, setPickerItem] = useState<MenuItem | null>(null);
  const [pickerCategory, setPickerCategory] = useState('');
  const [pickerSelection, setPickerSelection] = useState<Record<number, number[]>>({});
  const [pickerError, setPickerError] = useState('');

  const openPicker = (item: MenuItem, categoryName: string) => {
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
    setPickerCategory(categoryName);
    setPickerSelection(selection);
    setPickerError('');
  };

  const handleAdd = (item: MenuItem) => {
    if (item.option_groups && item.option_groups.length > 0) {
      openPicker(item, item.category || '');
      return;
    }
    addToCart(item, []);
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

  const [activeCategory, setActiveCategory] = useState('All');

  const categories = useMemo(() => {
    const cats = Array.from(new Set(menuItems.map((i: any) => i.category ?? 'Other')));
    return ['All', ...cats];
  }, [menuItems]);

  const filtered = useMemo(() =>
    activeCategory === 'All' ? menuItems : menuItems.filter((i: any) => (i.category ?? 'Other') === activeCategory),
    [menuItems, activeCategory]);

  if (orderSuccess)
    return <OrderSuccess onBack={() => setOrderSuccessProp ? setOrderSuccessProp(false) : setInternalOrderSuccess(false)} />;

  return (
    <>
      <div style={{ paddingBottom: cart.length > 0 ? 100 : 24 }}>
        {acceptsOnlineOrders && (
          <div className="flex items-center gap-2.5 bg-green-50 border border-green-200 rounded-2xl px-4 py-3 mb-6">
            <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center shrink-0"><Truck size={13} color="#fff" /></span>
            <div className="flex-1">
              <p className="text-xs font-bold text-green-800">Delivery available</p>
              <p className="text-xs text-green-600">Order now · Pay on delivery</p>
            </div>
            <CheckCircle2 size={16} className="text-green-500 shrink-0" />
          </div>
        )}

        <CategorySlider categories={categories} activeCategory={activeCategory} onSelect={setActiveCategory} />
        <p className="text-xs text-gray-500 font-medium mb-4 uppercase tracking-wide">{filtered.length} items</p>

        <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <AnimatePresence mode="popLayout">
            {filtered.map((item: any) => (
              <MenuCard
                key={item.id}
                item={item}
                restaurantId={restaurantId}
                qty={getQty(item.id)}
                rating={ratingsById?.[Number(item.id)] || { avg: 0, count: 0 }}
                onAdd={() => handleAdd(item)}
                onUpdate={(delta) => {
                  const existing = cart.find((c) => c.item.id === item.id);
                  if (existing) updateQty(lineKeyOf(existing.item.id, existing.options || []), delta);
                }}
                acceptsOnlineOrders={acceptsOnlineOrders}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      {acceptsOnlineOrders !== false && <CartBar cart={cart} onOpen={() => setDrawerOpenProp ? setDrawerOpenProp(true) : setInternalDrawerOpen(true)} />}

      {acceptsOnlineOrders !== false && drawerOpen && (
        <OrderDrawer
          cart={cart}
          restaurantId={restaurantId}
          auth={auth}
          onClose={() => setDrawerOpenProp ? setDrawerOpenProp(false) : setInternalDrawerOpen(false)}
          onUpdateQty={updateQty}
          onAuthChange={handleAuthChange}
          onSuccess={handleOrderSuccess}
        />
      )}

      {pickerItem && (
        <OptionPickerModal
          item={pickerItem}
          categoryName={pickerCategory}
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
