'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';

interface MenuItem {
  id: number;
  name: string;
  description?: string;
  price: string;
  status: boolean;
  category: number;
  image?: string | null;
  photo_url?: string | null;
  photos?: { id: number; photo_url: string | null }[];
}

interface Category {
  id: number;
  name: string;
  status: boolean;
  menus?: MenuItem[];
}

interface Restaurant {
  id: number;
  name: string;
  address: string;
  city: string;
  table_count: number;
  photos?: { id: number; photo_url: string }[];
  categories?: Category[];
  menus?: MenuItem[];
}

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  categoryName: string;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

function resolveImage(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function getCleanErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('<!DOCTYPE') || msg.includes('<html')) {
      return 'Server error. Please try again later.';
    }
    if (msg.startsWith('{')) {
      try {
        const parsed = JSON.parse(msg);
        return parsed.detail || parsed.message || parsed.error || 'Something went wrong.';
      } catch {
        return msg.slice(0, 200);
      }
    }
    return msg;
  }
  return 'An unexpected error occurred. Please try again.';
}
function getCategoryEmoji(category?: string): string {
  const map: Record<string, string> = {
    pizza: '🍕', burger: '🍔', drink: '🥤', drinks: '🥤', coffee: '☕',
    dessert: '🍰', desserts: '🍰', soup: '🍜', salad: '🥗',
    starter: '🥗', starters: '🥗', food: '🍛', noodle: '🍜',
    noodles: '🍜', rice: '🍚', chicken: '🍗', fish: '🐟',
    sushi: '🍣', sandwich: '🥪', pasta: '🍝', bread: '🥖',
    momo: '🥟', dumpling: '🥟', dumplings: '🥟',
  };
  const key = (category ?? '').toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (key.includes(k)) return v;
  }
  return '🍽️';
}

function OrnamentDivider() {
  return (
    <div className="flex items-center justify-center gap-2 my-1">
      <div className="h-px flex-1" style={{ background: 'linear-gradient(to right, transparent, #b8936a)' }} />
      <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
        <path d="M10 6 L6 2 L2 6 L6 10 Z" fill="#b8936a" opacity="0.7" />
        <path d="M10 6 L14 2 L18 6 L14 10 Z" fill="#b8936a" opacity="0.7" />
        <circle cx="10" cy="6" r="1.5" fill="#b8936a" />
      </svg>
      <div className="h-px flex-1" style={{ background: 'linear-gradient(to left, transparent, #b8936a)' }} />
    </div>
  );
}

function CartBar({ cart, onOpen }: { cart: CartItem[]; onOpen: () => void }) {
  const totalItems = cart.reduce((s, c) => s + c.quantity, 0);
  const totalPrice = cart.reduce((s, c) => s + parseFloat(c.menuItem.price) * c.quantity, 0);
  if (totalItems === 0) return null;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-5 pointer-events-none">
      <button
        onClick={onOpen}
        className="pointer-events-auto w-full max-w-2xl mx-auto flex items-center justify-between px-6 py-4 rounded-2xl shadow-2xl"
        style={{ background: '#513012', color: '#fdf6ec', display: 'flex' }}
      >
        <span className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-sm" style={{ background: '#b8936a' }}>
          {totalItems}
        </span>
        <span className="font-bold tracking-wide" style={{ fontFamily: 'Lato, sans-serif' }}>View Order</span>
        <span className="font-bold">Rs. {totalPrice.toFixed(0)}</span>
      </button>
    </div>
  );
}

function TablePicker({ tableCount, selected, onSelect }: {
  tableCount: number;
  selected: number | null;
  onSelect: (n: number) => void;
}) {
  const tables = Array.from({ length: tableCount }, (_, i) => i + 1);
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))' }}>
      {tables.map((n) => (
        <button
          key={n}
          onClick={() => onSelect(n)}
          style={{
            padding: '10px 0',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 14,
            border: selected === n ? '2px solid #513012' : '1.5px solid rgba(184,147,106,0.4)',
            background: selected === n ? '#513012' : '#fdf6ec',
            color: selected === n ? '#fdf6ec' : '#513012',
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}


function OrderDrawer({
  cart,
  restaurant,
  token,
  siteKey,
  executeRecaptcha,
  verifyCaptcha,
  onClose,
  onUpdateQty,
  onSuccess,
  presetTableNumber,
}: {
  cart: CartItem[];
  restaurant: Restaurant;
  token: string;
  siteKey: string | null;
  executeRecaptcha: () => Promise<string>;
  verifyCaptcha: (recaptchaToken: string) => Promise<string>;
  onClose: () => void;
  onUpdateQty: (itemId: number, delta: number) => void;
  onSuccess: (tableNumber: number) => void;
  presetTableNumber?: number | null;  
}) {
  // const [tableNumber, setTableNumber] = useState<number | null>(null);
    const [tableNumber, setTableNumber] = useState<number | null>(presetTableNumber ?? null);  // ✅ CHANGED

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const totalPrice = cart.reduce((s, c) => s + parseFloat(c.menuItem.price) * c.quantity, 0);
  const API = process.env.NEXT_PUBLIC_API_URL;

  const handleSubmit = async () => {
    if (cart.length === 0) return;

    if (!tableNumber) {
      setError('Please select your table number before placing the order.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      if (!token) throw new Error('Invalid QR token. Please scan again.');
      if (!restaurant?.id) throw new Error('Restaurant not found.');

      
      let captchaToken: string | null = null;
      if (siteKey) {
        try {
          const recaptchaToken = await executeRecaptcha();
          captchaToken = await verifyCaptcha(recaptchaToken);
        } catch {
          // If captcha fails, continue without it — backend decides
        }
      }

      const payload = {
        restaurant: restaurant.id,
        table_number: tableNumber,
        customer_name: name.trim() || 'Guest',
        customer_phone: phone.trim() || null,
        customer_email: email.trim() || null,
        notes: notes.trim() || null,
        items: cart.map((c) => ({ menu_id: c.menuItem.id, quantity: c.quantity })),
        ...(captchaToken ? { captcha_token: captchaToken } : {}),
      };

      const res = await fetch(`${API}/api/v1/orders/?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      const responseText = await res.text();
      if (!res.ok) {
        let errorMsg = `Error ${res.status}`;
        try {
          const errJson = JSON.parse(responseText);
          if (errJson.detail) errorMsg = errJson.detail;
          else if (errJson.error) errorMsg = errJson.error;
          else if (errJson.non_field_errors) errorMsg = errJson.non_field_errors[0];
          else {
            const firstKey = Object.keys(errJson)[0];
            const firstVal = errJson[firstKey];
            errorMsg = `${firstKey}: ${Array.isArray(firstVal) ? firstVal[0] : firstVal}`;
          }
        } catch { errorMsg = responseText.slice(0, 200); }
        throw new Error(errorMsg);
      }

      onSuccess(tableNumber);
    } catch (err: unknown) {
        setError(getCleanErrorMessage(err)); 
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        style={{ background: 'rgba(30,15,2,0.55)', backdropFilter: 'blur(2px)' }}
        onClick={onClose}
      />
      <div
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl overflow-y-auto"
        style={{ background: '#fffdf8', maxHeight: '90vh' }}
      >
       
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: '#d4b896' }} />
        </div>

        <div className="px-5 pb-10 max-w-2xl mx-auto">
          
          <div className="flex items-center justify-between py-4">
            <h2 className="font-bold text-xl" style={{ color: 'secondary', fontFamily: 'Playfair Display, serif' }}>
              Your Order
            </h2>
            <button onClick={onClose} style={{ color: '#9a7458', fontSize: 22 }}>✕</button>
          </div>
          <OrnamentDivider />

          <div className="mt-4">
            {cart.map((c) => (
              <div
                key={c.menuItem.id}
                className="flex items-center justify-between gap-3 py-3"
                style={{ borderBottom: '1px dashed rgba(184,147,106,0.28)' }}
              >
                <div className="flex-1">
                  <p className="font-semibold text-sm" style={{ color: 'secondary' }}>{c.menuItem.name}</p>
                  <p className="text-xs" style={{ color: '#9a7458' }}>{c.categoryName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onUpdateQty(c.menuItem.id, -1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center font-bold"
                    style={{ background: '#f0e6d3', color: '#513012', border: 'none', cursor: 'pointer' }}
                  >−</button>
                  <span className="w-5 text-center font-bold text-sm" style={{ color: 'secondary' }}>{c.quantity}</span>
                  <button
                    onClick={() => onUpdateQty(c.menuItem.id, 1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center font-bold"
                    style={{ background: '#513012', color: '#fdf6ec', border: 'none', cursor: 'pointer' }}
                  >+</button>
                </div>
                <span className="font-bold text-sm w-16 text-right" style={{ color: '#513012' }}>
                  Rs. {(parseFloat(c.menuItem.price) * c.quantity).toFixed(0)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center py-4 mt-2">
            <span className="font-bold" style={{ color: 'secondary', fontFamily: 'Playfair Display, serif' }}>Total</span>
            <span className="font-bold text-xl" style={{ color: '#513012' }}>Rs. {totalPrice.toFixed(0)}</span>
          </div>
          <OrnamentDivider />

          <div className="mt-5">
            <div className="flex items-center justify-between mb-3">

<p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#b8936a' }}>
      {presetTableNumber ? 'Your Table' : 'Select Your Table *'}
    </p>
    {tableNumber && (
      <span
        className="text-xs font-bold px-3 py-1 rounded-full"
        style={{ background: '#513012', color: '#fdf6ec' }}
      >
        Table {tableNumber} selected ✓
      </span>
    )}

 </div>

{presetTableNumber ? (
    // ✅ QR ma table number thiyo — picker dekhाउनु पर्दैन, seedhai confirm text
    <p className="text-sm text-center py-2" style={{ color: '#9a7458' }}>
      You&apos;re ordering from <strong style={{ color: '#513012' }}>Table {presetTableNumber}</strong>.
    </p>
  ) : restaurant.table_count > 0 ? (
    <TablePicker
      tableCount={restaurant.table_count}
      selected={tableNumber}
      onSelect={setTableNumber}
    />
  ) : (
    <p className="text-sm text-center py-3" style={{ color: '#9a7458' }}>
      No tables configured. Please ask staff for help.
    </p>
  )}


              {/* <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#b8936a' }}>
                Select Your Table *
              </p> */}
              {/* {tableNumber && (
                <span
                  className="text-xs font-bold px-3 py-1 rounded-full"
                  style={{ background: '#513012', color: '#fdf6ec' }}
                >
                  Table {tableNumber} selected ✓
                </span>
              )} */}
            </div>

            {/* {restaurant.table_count > 0 ? (
              <TablePicker
                tableCount={restaurant.table_count}
                selected={tableNumber}
                onSelect={setTableNumber}
              />
            ) : (
              <p className="text-sm text-center py-3" style={{ color: '#9a7458' }}>
                No tables configured. Please ask staff for help.
              </p>
            )} */}
          {/* </div> */}

          <OrnamentDivider />
<div className="mt-5 space-y-3">
  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#b8936a' }}>
    Your Details (optional)
  </p>
  {[
    { label: 'Name', value: name, set: setName, type: 'text', placeholder: 'Your name' },
    { 
      label: 'Phone', 
      value: phone, 
      set: setPhone, 
      type: 'tel', 
      placeholder: '+977 98XXXXXXXX', 
      isPhone: true // ✅ 1. यहाँ isPhone: true थपिएको छ
    },          
    { label: 'Email', value: email, set: setEmail, type: 'email', placeholder: 'you@email.com' },
  ].map(({ label, value, set, type, placeholder, isPhone }) => ( // ✅ 2. यहाँ isPhone destructuring मा थपिएको छ
    <div key={label}>
      <label className="text-xs mb-1 block" style={{ color: '#9a7458' }}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => {
          if (isPhone) {
            // ✅ 3. Phone को लागि special logic
            let val = e.target.value;
            if (!val.startsWith('+977')) val = '+977 ';
            if (val.length > 15) val = val.slice(0, 15); // Max 15 chars (+977 98XXXXXXX)
            set(val);
          } else {
            // ✅ Name र Email को लागि normal logic
            set(e.target.value);
          }
        }}
        onFocus={() => {
          // ✅ 4. Click गर्दा empty छ भने automatically '+977 ' राखिदिने
          if (isPhone && (!value || value === '+977')) {
            set('+977 ');
          }
        }}
        placeholder={placeholder}
        className="w-full px-4 py-3 rounded-xl text-sm outline-none"
        style={{
          background: '#fdf6ec',
          border: '1px solid rgba(184,147,106,0.35)',
          color: '#513012', // (Note: 'secondary' string inline style मा काम गर्दैन, त्यसैले hex code राखेको छु)
          fontFamily: 'Lato, sans-serif',
        }}
      />
    </div>
  ))}
  
  <div>
    <label className="text-xs mb-1 block" style={{ color: '#9a7458' }}>Special Notes</label>
    <textarea
      value={notes}
      onChange={(e) => setNotes(e.target.value)}
      placeholder="Any special requests..."
      rows={2}
      className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none"
      style={{
        background: '#fdf6ec',
        border: '1px solid rgba(184,147,106,0.35)',
        color: '#513012',
        fontFamily: 'Lato, sans-serif',
      }}
    />
  </div>
</div>
      
          {siteKey && (
            <p className="mt-4 text-[11px] leading-relaxed" style={{ color: '#b09080' }}>
              Protected by reCAPTCHA —{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#9a7458', textDecoration: 'underline' }}>
                Privacy Policy
              </a>{' '}
              &amp;{' '}
              <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" style={{ color: '#9a7458', textDecoration: 'underline' }}>
                Terms
              </a>{' '}
              apply.
            </p>
          )}

          {/* Error */}
          {error && (
            <p className="mt-3 text-sm text-center" style={{ color: '#c0392b' }}>{error}</p>
          )}

          {/* Place order button */}
          <button
            onClick={handleSubmit}
            disabled={submitting || cart.length === 0 || !tableNumber}
            className="mt-6 w-full py-4 rounded-2xl font-bold text-base tracking-wide"
            style={{
              background: submitting || !tableNumber ? '#b8936a' : '#513012',
              color: '#fdf6ec',
              fontFamily: 'Lato, sans-serif',
              border: 'none',
              cursor: submitting || !tableNumber ? 'not-allowed' : 'pointer',
              opacity: !tableNumber ? 0.75 : 1,
            }}
          >
            {submitting
              ? 'Placing Order...'
              : !tableNumber
              ? 'Select a table to continue'
              : `Place Order · Table ${tableNumber} · Rs. ${totalPrice.toFixed(0)}`}
          </button>
        </div>
      </div>
    </>
  );
}

function OrderSuccess({
  restaurantName,
  tableNumber,
  onBack,
}: {
  restaurantName: string;
  tableNumber: number;
  onBack: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center px-8"
      style={{ background: '#fdf6ec', fontFamily: 'Lato, sans-serif' }}
    >
      <div className="text-7xl mb-6">🎉</div>
      <h2 className="font-bold text-3xl mb-1" style={{ color: '#513012', fontFamily: 'Playfair Display, serif' }}>
        Order Placed!
      </h2>
      <p className="text-base font-bold mb-3" style={{ color: '#b8936a' }}>Table {tableNumber}</p>
      <OrnamentDivider />
      <p className="text-sm mt-4 mb-8" style={{ color: '#9a7458' }}>
        Your order has been sent to {restaurantName}. Staff will serve you at Table {tableNumber} shortly.
      </p>
      <button
        onClick={onBack}
        className="px-8 py-3 rounded-2xl font-bold"
        style={{ background: '#513012', color: '#fdf6ec', border: 'none', cursor: 'pointer' }}
      >
        Back to Menu
      </button>
    </div>
  );
}

// ── Compact, list-style card: small thumbnail + details, instead of a
// full-width hero image. Fits far more items per screen and reads like an
// actual printed menu rather than a product-grid. ──
function MenuItemCard({ item, categoryName, qty, onAdd, onUpdate }: {
  item: MenuItem;
  categoryName: string;
  qty: number;
  onAdd: () => void;
  onUpdate: (delta: number) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const rawImage = item.image || item.photo_url || (item as any).photos?.[0]?.photo_url || null;
  const imageUrl = resolveImage(rawImage);
  const showImage = imageUrl && !imgError;

  return (
    <div className="menu-row">
      <div className="menu-row-thumb">
        {showImage ? (
          <Image
            src={imageUrl}
            alt={item.name}
            fill
            sizes="72px"
            className="object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span style={{ fontSize: 26, lineHeight: 1 }}>{getCategoryEmoji(categoryName)}</span>
        )}
      </div>

      <div className="menu-row-body">
        <h4 className="menu-serif font-semibold leading-snug" style={{ fontSize: 14.5, color: 'secondary' }}>
          {item.name}
        </h4>
        {item.description && (
          <p
            className="leading-snug"
            style={{
              fontSize: 11.5, color: '#9a7458', marginTop: 2,
              display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}
          >
            {item.description}
          </p>
        )}
        <span className="font-bold menu-serif" style={{ fontSize: 14, color: '#513012', marginTop: 4, display: 'block' }}>
          Rs. {item.price}
        </span>
      </div>

      <div className="menu-row-action">
        {qty === 0 ? (
          <button onClick={onAdd} className="qty-btn add-btn">+</button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <button onClick={() => onUpdate(1)} className="qty-btn add-btn">+</button>
            <span style={{ fontWeight: 700, fontSize: 13, color: 'secondary' }}>{qty}</span>
            <button onClick={() => onUpdate(-1)} className="qty-btn sub-btn">−</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PublicMenuPage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';


const tableFromUrl = searchParams.get('table_number');
const tableNumberFromQR = tableFromUrl ? Number(tableFromUrl) : null;


  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderedTable, setOrderedTable] = useState<number>(1);
  const [visibleCount, setVisibleCount] = useState(50); // pagination — how many items to show at once
  const [searchQuery, setSearchQuery] = useState(''); 
const [tableNumber, setTableNumber] = useState<number | null>(tableNumberFromQR ?? null);
 
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const recaptchaLoaded = useRef(false);

  const API = process.env.NEXT_PUBLIC_API_URL;

  const isBadSlug = !slug || slug === '_enterprise' || slug.startsWith('_');

  useEffect(() => {
    console.log('Slug from URL:', slug);
    console.log('Token from URL:', token);
  }, [slug, token]);

  useEffect(() => {
    if (isBadSlug) return;
    const fetchSiteKey = async () => {
      try {
        const res = await fetch(`${API}/api/v1/captcha/site-key/`);
        if (res.ok) {
          const data = await res.json();
          setSiteKey(data.site_key || data.key);
        }
      } catch (e) {
        console.error('Failed to fetch captcha site key:', e);
      }
    };
    fetchSiteKey();
  }, [isBadSlug, API]);

  useEffect(() => {
    if (!siteKey || recaptchaLoaded.current) return;
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=${siteKey}`;
    script.async = true;
    script.defer = true;
    script.onload = () => { recaptchaLoaded.current = true; };
    document.body.appendChild(script);
    return () => {
      const s = document.querySelector(`script[src*="recaptcha/api.js"]`);
      if (s) document.body.removeChild(s);
    };
  }, [siteKey]);

  const executeRecaptcha = (): Promise<string> =>
    new Promise((resolve, reject) => {
      if (!siteKey) return reject(new Error('reCAPTCHA not initialized'));
      const grecaptcha = (window as any).grecaptcha;
      const attempt = () => {
        if (typeof (window as any).grecaptcha === 'undefined') return setTimeout(attempt, 200);
        (window as any).grecaptcha.ready(() => {
          (window as any).grecaptcha
            .execute(siteKey, { action: 'order' })
            .then(resolve)
            .catch(reject);
        });
      };
      attempt();
    });

  const verifyCaptcha = async (recaptchaToken: string): Promise<string> => {
    const res = await fetch(`${API}/api/v1/captcha/verify/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recaptcha_token: recaptchaToken }),
    });
    if (!res.ok) throw new Error('Captcha verification failed. Please try again.');
    const data = await res.json();
    return data.captcha_token;
  };

  useEffect(() => {
    const fetchMenu = async () => {
      console.log('QR Scan Debug:', { slug, token, tokenLength: token.length });

      // ── FIXED: guard moved inside the effect instead of an early return
      // above the hooks. Same behavior (skips the fetch for a bad slug),
      // but no longer breaks hook ordering. ──
      if (isBadSlug) {
        setLoading(false);
        return;
      }

      if (!token) {
        setError('Token not found in URL.');
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `${API}/api/v1/qr-menu/menu/?token=${encodeURIComponent(token)}`,
          { cache: 'no-store' },
        );

        console.log('Menu API Status:', res.status);

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          console.error('Error from backend:', errData);
          throw new Error(errData.detail || `Invalid QR Code (${res.status})`);
        }

        const data = await res.json();
        console.log('✅ Menu Loaded Successfully');

        const restaurantData: Restaurant = data.restaurant ?? data;
        setRestaurant(restaurantData);
        const firstActive = restaurantData.categories?.find((c) => c.status !== false);
        if (firstActive) setActiveCategory(firstActive.name);
      } catch (err: any) {
        console.error(err);
        setError(err.message || 'Failed to load menu');
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, [slug, token, API]);

  const addToCart = (item: MenuItem, categoryName: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === item.id);
      if (existing) return prev.map((c) => c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { menuItem: item, quantity: 1, categoryName }];
    });
  };

  const updateQty = (itemId: number, delta: number) => {
    setCart((prev) =>
      prev.map((c) => c.menuItem.id === itemId ? { ...c, quantity: c.quantity + delta } : c)
        .filter((c) => c.quantity > 0),
    );
  };

  const getQty = (itemId: number) => cart.find((c) => c.menuItem.id === itemId)?.quantity || 0;

  const getItemsForCategory = (category: Category): MenuItem[] => {
    if (category.menus && category.menus.length > 0) return category.menus.filter((i) => i.status !== false);
    if (restaurant?.menus && restaurant.menus.length > 0) return restaurant.menus.filter((i) => i.category === category.id && i.status !== false);
    return [];
  };

  if (isBadSlug) {
    return null;
  }

  if (loading) return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700&family=Lato:wght@300;400;700&display=swap');`}</style>
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: '#fdf6ec' }}>
        <div className="w-12 h-12 rounded-full border-4 animate-spin" style={{ borderColor: '#b8936a', borderTopColor: 'transparent' }} />
        <p style={{ color: '#8a6040', fontSize: 15, fontFamily: 'Lato, sans-serif' }}>Loading menu...</p>
      </div>
    </>
  );

  if (error || !restaurant) return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700&family=Lato:wght@300;400;700&display=swap');`}</style>
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-6" style={{ background: '#fdf6ec' }}>
        <div className="text-6xl mb-6">😕</div>
        <h1 className="font-bold text-3xl mb-3" style={{ color: '#513012', fontFamily: 'Playfair Display, serif' }}>Menu Unavailable</h1>
        <p style={{ color: '#a0856b' }}>{error || 'Something went wrong.'}</p>
        <p className="text-xs text-secondary mt-10">Please ask the restaurant staff for a new QR code.</p>
      </div>
    </>
  );

  if (orderSuccess) return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700&family=Lato:wght@300;400;700&display=swap');`}</style>
      <OrderSuccess
        restaurantName={restaurant.name}
        tableNumber={orderedTable}
        onBack={() => { setOrderSuccess(false); setCart([]); }}
      />
    </>
  );

  const categories = restaurant.categories?.filter((c) => c.status !== false) || [];
  const coverPhoto = restaurant.photos?.[0]?.photo_url;

  const searchLower = searchQuery.trim().toLowerCase();
  const isSearching = searchLower.length > 0;

  const searchedCategories = isSearching
    ? categories
        .map((cat) => ({
          category: cat,
          items: getItemsForCategory(cat).filter(
            (item) =>
              item.name.toLowerCase().includes(searchLower) ||
              (item.description || '').toLowerCase().includes(searchLower),
          ),
        }))
        .filter((c) => c.items.length > 0)
    : null;

  const totalSearchResults = searchedCategories?.reduce((s, c) => s + c.items.length, 0) ?? 0;

  
  const totalMenuItems = categories.reduce(
    (total, cat) => total + getItemsForCategory(cat).length,
    0,
  );

  let remaining = visibleCount;
  const paginatedCategories = categories
    .map((cat) => {
      const items = getItemsForCategory(cat);
      const visibleItems = remaining > 0 ? items.slice(0, remaining) : [];
      remaining -= visibleItems.length;
      return { category: cat, items: visibleItems };
    })
    .filter((c) => c.items.length > 0);

  const visibleCategories = isSearching ? searchedCategories! : paginatedCategories;
  const hasMoreItems = !isSearching && visibleCount < totalMenuItems;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Lato:wght@300;400;700&display=swap');
        .menu-serif { font-family: 'Playfair Display', Georgia, serif; }
        .menu-sans  { font-family: 'Lato', sans-serif; }
        .paper-bg {
          background-color: #fdf6ec;
          background-image:
            radial-gradient(ellipse at 20% 0%, rgba(184,147,106,0.10) 0%, transparent 55%),
            radial-gradient(ellipse at 80% 100%, rgba(81,48,18,0.07) 0%, transparent 55%);
          min-height: 100vh;
        }
        .cat-pill {
          font-size: 10px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
          border-radius: 999px; padding: 6px 16px; border: 1px solid #d4b896; color: #8a6040;
          background: transparent; transition: all 0.2s; white-space: nowrap; cursor: pointer;
        }
        .cat-pill.active { background: #513012; color: #fdf6ec; border-color: #513012; }

        /* Search bar */
        .search-wrap { position: relative; }
        .search-input {
          width: 100%; padding: 11px 40px 11px 40px; border-radius: 999px;
          border: 1.5px solid rgba(184,147,106,0.4); background: #fffdf8;
          color: #513012; font-size: 14px; font-family: 'Lato', sans-serif; outline: none;
          transition: border-color 0.15s;
        }
        .search-input:focus { border-color: #513012; }
        .search-input::placeholder { color: #b8a082; }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; }
        .search-clear {
          position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
          width: 24px; height: 24px; border-radius: 50%; border: none; cursor: pointer;
          background: #f0e6d3; color: #7a4820; font-size: 13px; display: flex;
          align-items: center; justify-content: center;
        }

        /* Compact list-style menu row (replaces the old big image cards) */
        .menu-row {
          display: flex; align-items: center; gap: 12px; padding: 10px 4px;
          border-bottom: 1px dashed rgba(184,147,106,0.25);
        }
        .menu-row:last-child { border-bottom: none; }
        .menu-row-thumb {
          position: relative; width: 72px; height: 72px; border-radius: 14px;
          overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #fdf6ec 0%, #f0e6d3 100%);
          border: 1px solid rgba(184,147,106,0.2);
        }
        .menu-row-body { flex: 1; min-width: 0; }
        .menu-row-action { flex-shrink: 0; }

        .qty-btn {
          width: 26px; height: 26px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 15px; transition: all 0.15s;
          cursor: pointer; border: none; flex-shrink: 0;
        }
        .add-btn { background: #513012; color: #fdf6ec; }
        .add-btn:hover { background: #7a4820; }
        .sub-btn { background: #f0e6d3; color: #513012; }
        .sub-btn:hover { background: #e8d5be; }
      `}</style>

      <div className="paper-bg menu-sans" style={{ paddingBottom: 100 }}>

        {/* HERO — trimmed down so the useful content (search + menu) starts sooner */}
        <div className="relative">
          {coverPhoto && (
            <div className="relative w-full overflow-hidden" style={{ height: 150 }}>
              <Image src={coverPhoto} alt={restaurant.name} fill priority sizes="120vw" className="object-cover" />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.25), rgba(0,0,0,0.05) 50%, #fdf6ec 100%)' }} />
            </div>
          )}
          <div className={`text-center px-5 ${coverPhoto ? '-mt-10 relative z-10' : 'pt-8'} pb-4`}>
            <div
              className="mx-auto mb-3 w-14 h-14 rounded-full flex items-center justify-center ring-4 ring-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, #2d1600, #7a3f1a)' }}
            >
              <span className="text-2xl font-bold text-white menu-serif">{restaurant.name?.[0] || '?'}</span>
            </div>
            <h1 className="menu-serif font-bold leading-tight" style={{ fontSize: 'clamp(22px, 6vw, 32px)', color: 'secondary' }}>
              {restaurant.name}
            </h1>
            {(restaurant.address || restaurant.city) && (
              <p className="text-xs mt-1" style={{ color: '#9a7458' }}>
                📍 {[restaurant.address, restaurant.city].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        </div>

        {/* SEARCH + CATEGORY NAV — sticky together so search is always reachable */}
        <div
          className="sticky top-0 z-20 border-b"
          style={{ background: 'rgba(253,246,236,0.97)', backdropFilter: 'blur(8px)', borderColor: 'rgba(184,147,106,0.25)' }}
        >
          <div className="px-4 pt-3 pb-2 max-w-2xl mx-auto">
            <div className="search-wrap">
              <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="7" stroke="#b8936a" strokeWidth="2" />
                <path d="M20 20L16.65 16.65" stroke="#b8936a" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for a dish, e.g. momo..."
                className="search-input"
              />
              {isSearching && (
                <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Clear search">✕</button>
              )}
            </div>
          </div>

          {!isSearching && categories.length > 0 && (
            <div className="flex gap-2 px-4 pb-3 overflow-x-auto max-w-2xl mx-auto" style={{ scrollbarWidth: 'none' }}>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  className={`cat-pill ${activeCategory === cat.name ? 'active' : ''}`}
                  onClick={() => {
                    setActiveCategory(cat.name);
                    document.getElementById(`cat-${cat.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {isSearching && (
            <p className="px-4 pb-3 text-xs max-w-2xl mx-auto" style={{ color: '#9a7458' }}>
              {totalSearchResults > 0
                ? `${totalSearchResults} dish${totalSearchResults > 1 ? 'es' : ''} found for "${searchQuery}"`
                : `No dishes found for "${searchQuery}"`}
            </p>
          )}
        </div>

        <div className="px-4 sm:px-5 py-5 max-w-2xl mx-auto" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {categories.length === 0 && (
            <div className="text-center py-20">
              <div className="text-5xl mb-4">🥗</div>
              <p className="menu-serif italic text-xl" style={{ color: '#b8936a' }}>No menu items available yet.</p>
            </div>
          )}

          {isSearching && totalSearchResults === 0 && (
            <div className="text-center py-16">
              <div className="text-5xl mb-4">🔍</div>
              <p className="menu-serif italic text-lg" style={{ color: '#b8936a' }}>
                Couldn&apos;t find &quot;{searchQuery}&quot; on the menu.
              </p>
              <p className="text-sm mt-2" style={{ color: '#9a7458' }}>Try a different word, or browse by category.</p>
            </div>
          )}

          {visibleCategories.map(({ category, items }) => (
            <div key={category.id} id={`cat-${category.id}`} style={{ scrollMarginTop: 100 }}>
              <div className="text-center mb-2">
                <OrnamentDivider />
                <h2 className="menu-serif font-bold mt-2 mb-1" style={{ fontSize: 19, color: 'secondary' }}>
                  {category.name}
                </h2>
                <OrnamentDivider />
              </div>
              <div>
                {items.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    categoryName={category.name}
                    qty={getQty(item.id)}
                    onAdd={() => addToCart(item, category.name)}
                    onUpdate={(delta) => updateQty(item.id, delta)}
                  />
                ))}
              </div>
            </div>
          ))}

          {/* "See More" pagination — loads 50 more items at a time (hidden while searching) */}
          {hasMoreItems && (
            <div className="text-center py-2">
              <button
                onClick={() => setVisibleCount((c) => c + 50)}
                className="px-6 py-3 rounded-full font-bold text-sm"
                style={{
                  background: '#513012',
                  color: '#fdf6ec',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                See More ({totalMenuItems - visibleCount} left)
              </button>
            </div>
          )}

          {categories.length > 0 && (
            <div className="text-center pt-2 pb-6">
              <OrnamentDivider />
              <p className="uppercase tracking-widest font-bold mt-3" style={{ color: '#c9a87a', fontSize: 12 }}>
                {restaurant.name} • {restaurant.city}
              </p>
              <OrnamentDivider />
            </div>
          )}
        </div>
      </div>

      <CartBar cart={cart} onOpen={() => setDrawerOpen(true)} />

      {drawerOpen && (
        <OrderDrawer
          cart={cart}
          restaurant={restaurant}
          token={token}
          siteKey={siteKey}
          executeRecaptcha={executeRecaptcha}
          verifyCaptcha={verifyCaptcha}
          onClose={() => setDrawerOpen(false)}
          onUpdateQty={updateQty}
          presetTableNumber={tableNumberFromQR} 
          onSuccess={(tableNum) => {
            setOrderedTable(tableNum);
            setDrawerOpen(false);
            setOrderSuccess(true);
          }}
        />
      )}
    </>
  );
}