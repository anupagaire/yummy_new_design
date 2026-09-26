'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef, Suspense } from 'react';
import Image from 'next/image';
import { getCaptchaToken, clearCaptchaSession, prefetchCaptchaToken } from '@/lib/captcha';
import CaptchaField from '@/components/captcha/CaptchaField';
import { getCustomerCoords, checkQrLocation, type CustomerCoords } from '@/lib/geo';
import {
  saveOrder, getRecentOrders, saveCustomerDetails, getCustomerDetails, TrackedOrder,
  saveMenuUrl, getLastLocation, saveLastLocation,
} from '@/lib/orderTracking';
import { VegBadge } from '@/components/menu/menuOptions';
import { callWaiterForTable } from '@/lib/orderWorkflow';
import { fetchPublicWaiterCall, type PublicWaiterCall } from '@/lib/waiterCalls';
interface MenuItem {
  id: number;
  name: string;
  description?: string;
  price: string;
  price_with_vat?: string;
  vat_percentage?: number;
  status: boolean;
  category: number;
  image?: string | null;
  photo_url?: string | null;
  photos?: { id: number; photo_url: string | null }[];
  is_veg?: boolean | null;
  option_groups?: OptionGroup[];
}

interface Option {
  id: number;
  name: string;
  price: string;
  is_default?: boolean;
}

interface OptionGroup {
  id: number;
  name: string;
  is_required?: boolean;
  allow_multiple?: boolean;
  options?: Option[];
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
  venue_type?: 'restaurant' | 'hotel';
  table_count: number;
  room_count?: number;
  accepts_online_orders?: boolean;
  qr_geo_enabled?: boolean;
  is_peak_hour?: boolean;
  peak_hours_summary?: string;
  photos?: { id: number; photo_url: string }[];
  categories?: Category[];
  menus?: MenuItem[];
}

interface SelectedOption {
  group_id: number;
  option_id: number;
}

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  categoryName: string;
  options?: SelectedOption[];
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

function resolveImage(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function getCleanErrorMessage(error: unknown): string {
  if (!error) return 'Something went wrong. Please try again.';
  
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('<!DOCTYPE') || msg.includes('<html')) {
      return 'Server error. Please try again later.';
    }
    
    // Try to parse JSON error
    try {
      const parsed = JSON.parse(msg);
      // Extract meaningful message
      if (parsed.detail) return parsed.detail;
      if (parsed.message) return parsed.message;
      if (parsed.error) return parsed.error;
      if (parsed.non_field_errors) {
        return Array.isArray(parsed.non_field_errors) 
          ? parsed.non_field_errors.join('. ') 
          : parsed.non_field_errors;
      }
      // Field errors
      const firstKey = Object.keys(parsed)[0];
      if (firstKey && parsed[firstKey]) {
        const value = parsed[firstKey];
        if (Array.isArray(value)) return `${firstKey}: ${value.join(', ')}`;
        if (typeof value === 'string') return `${firstKey}: ${value}`;
        if (typeof value === 'object' && value !== null) {
          const nested = getCleanErrorMessage(JSON.stringify(value));
          if (nested) return nested;
        }
      }
      return 'Something went wrong. Please try again.';
    } catch {
      return msg.slice(0, 200);
    }
  }
  
  if (typeof error === 'string') {
    try {
      const parsed = JSON.parse(error);
      return getCleanErrorMessage(parsed);
    } catch {
      return error.slice(0, 200);
    }
  }
  
  return 'An unexpected error occurred. Please try again.';
}

// Country codes for phone input
const COUNTRY_CODES = [
  { code: '+977', label: 'NP', name: 'Nepal' },
  { code: '+91', label: 'IN', name: 'India' },
  { code: '+1', label: 'US', name: 'USA' },
  { code: '+44', label: 'UK', name: 'United Kingdom' },
  { code: '+61', label: 'AU', name: 'Australia' },
  { code: '+971', label: 'AE', name: 'UAE' },
  { code: '+974', label: 'QA', name: 'Qatar' },
  { code: '+966', label: 'SA', name: 'Saudi Arabia' },
  { code: '+975', label: 'BT', name: 'Bhutan' },
  { code: '+86', label: 'CN', name: 'China' },
  { code: '+81', label: 'JP', name: 'Japan' },
  { code: '+82', label: 'KR', name: 'South Korea' },
  { code: '+49', label: 'DE', name: 'Germany' },
  { code: '+33', label: 'FR', name: 'France' },
  { code: '+65', label: 'SG', name: 'Singapore' },
  { code: '+60', label: 'MY', name: 'Malaysia' },
  { code: '+66', label: 'TH', name: 'Thailand' },
  { code: '+855', label: 'KH', name: 'Cambodia' },
  { code: '+856', label: 'LA', name: 'Laos' },
];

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

/* ---------------------------------------------------------------------- *
 * Pricing helpers for menu item option groups (variants).
 * Prices are quoted **VAT-excluded** everywhere the guest browses; the cart
 * adds VAT and rounds the payable total up once, which is exactly what the
 * printed bill prints (Subtotal + VAT = Total).
 * ---------------------------------------------------------------------- */

/**
 * Round an amount UP to the nearest Rs. 5. Nepal has no notes below Rs. 5, so
 * the payable total is rounded up once so it is settleable with available
 * notes. Mirrors the backend round_up_to_5.
 */
function roundUpTo5(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value / 5) * 5;
}

function optionByIds(item: MenuItem, options: SelectedOption[]): Option[] {
  const byId = new Map<number, Option>();
  for (const g of item.option_groups || []) {
    for (const o of g.options || []) byId.set(o.id, o);
  }
  return options
    .map((s) => byId.get(s.option_id))
    .filter((o): o is Option => !!o);
}

function unitPriceExVat(item: MenuItem, options: SelectedOption[]): number {
  if (!item.option_groups || item.option_groups.length === 0) {
    return parseFloat(item.price);
  }
  const selected = optionByIds(item, options);
  if (selected.length === 0) return parseFloat(item.price);
  return selected.reduce((s, o) => s + parseFloat(o.price), 0);
}

/**
 * Price shown on every card: the item's normal price, **VAT excluded**, so it
 * matches the bill's taxable line exactly.
 *
 * Items with options have their base price kept equal to the default selection
 * on the backend, so this is also what the customer sees when they change
 * nothing.
 */
function basePrice(item: MenuItem): number {
  return parseFloat(item.price);
}

/** Ex-VAT line total: unit price (ex-VAT) x quantity. */
function lineTotalExVat(item: MenuItem, options: SelectedOption[], quantity: number): number {
  return unitPriceExVat(item, options) * quantity;
}

/**
 * Payable breakdown for the cart: ex-VAT subtotal, VAT, and the total rounded
 * up once to Rs. 5 — mirrors the backend so the cart and the printed bill
 * always agree.
 */
function cartTotals(cart: CartItem[]): { subtotal: number; vat: number; total: number; vatPercent: number } {
  const vatPercent = cart.find((c) => (c.menuItem.vat_percentage || 0) > 0)?.menuItem.vat_percentage || 0;
  const subtotal = cart.reduce(
    (s, c) => s + unitPriceExVat(c.menuItem, c.options || []) * c.quantity,
    0,
  );
  const vat = Math.round(((subtotal * vatPercent) / 100) * 100) / 100;
  const total = roundUpTo5(subtotal + vat);
  return { subtotal, vat, total, vatPercent };
}

function optionsLabel(item: MenuItem, options: SelectedOption[]): string {
  return optionByIds(item, options).map((o) => o.name).join(', ');
}

/** Stable cart-line key so different option combos of one item stay separate. */
const cartKeyOf = (c: CartItem) =>
  `${c.menuItem.id}|${(c.options || [])
    .map((o) => `${o.group_id}:${o.option_id}`)
    .sort()
    .join(',')}`;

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
  const totalPrice = cartTotals(cart).total;
  if (totalItems === 0) return null;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 px-3 sm:px-4 pb-4 sm:pb-5 pointer-events-none">
      <button
        onClick={onOpen}
        className="pointer-events-auto w-full max-w-2xl mx-auto flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 rounded-2xl shadow-2xl"
        style={{ background: '#513012', color: '#fdf6ec', display: 'flex' }}
      >
        <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm" style={{ background: '#b8936a' }}>
          {totalItems}
        </span>
        <span className="font-bold tracking-wide text-sm sm:text-base" style={{ fontFamily: 'Lato, sans-serif' }}>View Order</span>
        <span className="font-bold text-sm sm:text-base">Rs. {totalPrice.toFixed(0)}</span>
      </button>
    </div>
  );
}

/**
 * Floating "Call a Waiter" action for the QR menu.
 *
 * Works *before* an order exists: the backend geo-verifies the guest and,
 * when they already have a live order at the table, routes the call through
 * the normal waiter flow. `lifted` pushes it above the cart bar when the cart
 * is non-empty so the two never overlap.
 */
function WaiterCallFab({
  tableLabel,
  onCall,
  calling,
  notice,
  error,
  lifted,
  call,
}: {
  tableLabel: string | null;
  onCall: () => void;
  calling: boolean;
  notice: string;
  error: string;
  lifted: boolean;
  /** The guest's own call, followed until somebody answers it. */
  call: PublicWaiterCall | null;
}) {
  // "open" = nobody has taken it yet; "acknowledged" = somebody is on the way.
  const waiting = call?.status === 'open';
  const going = call?.status === 'acknowledged';
  const responder = call?.acknowledged_by_name;
  return (
    <div
      className="fixed right-3 sm:right-5 z-40 flex flex-col items-end gap-2 pointer-events-none"
      style={{ bottom: lifted ? 104 : 24 }}
    >
      {(notice || error) && (
        <div
          role={error ? 'alert' : 'status'}
          className="pointer-events-auto max-w-[75vw] sm:max-w-xs px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold shadow-lg"
          style={{
            background: error ? '#fee2e2' : '#065f46',
            color: error ? '#991b1b' : '#ecfdf5',
          }}
        >
          {error || notice}
        </div>
      )}
      {going && (
        <div
          role="status"
          className="pointer-events-auto max-w-[75vw] sm:max-w-xs px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold shadow-lg"
          style={{ background: '#065f46', color: '#ecfdf5' }}
        >
          ✓ {responder ? `${responder} is on the way` : 'A waiter is on the way'}
          {call?.place_label ? ` to ${call.place_label}` : ''}
        </div>
      )}
      {waiting && (
        <div
          role="status"
          className="pointer-events-auto max-w-[75vw] sm:max-w-xs px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold shadow-lg"
          style={{ background: '#fef3c7', color: '#92400e' }}
        >
          We told the team — waiting for someone to take your call…
        </div>
      )}
      <button
        type="button"
        onClick={onCall}
        disabled={calling || waiting}
        aria-label={
          tableLabel ? `Call a waiter to ${tableLabel}` : 'Call a waiter'
        }
        className="pointer-events-auto flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-xl transition active:scale-95 disabled:opacity-60"
        style={{ background: '#fffdf8', color: '#513012', border: '1.5px solid rgba(184,147,106,0.5)' }}
      >
        <span className="text-base leading-none">{calling ? '⏳' : waiting ? '⏳' : '🔔'}</span>
        <span className="whitespace-nowrap">
          {calling ? 'Calling…' : waiting ? 'Waiter requested' : 'Call a Waiter'}
        </span>
      </button>
    </div>
  );
}

function LocationPicker({ labels, selected, onSelect }: {
  labels: string[];
  selected: string | null;
  onSelect: (label: string) => void;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))' }}>
      {labels.map((label) => (
        <button
          key={label}
          onClick={() => onSelect(label)}
          style={{
            padding: '8px 0',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 13,
            border: selected === label ? '2px solid #513012' : '1.5px solid rgba(184,147,106,0.4)',
            background: selected === label ? '#513012' : '#fdf6ec',
            color: selected === label ? '#fdf6ec' : '#513012',
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------------- *
 * OrderDrawer — redesigned as a centered, two-column "checkout" modal.
 * NOTE: only markup/styling changed below. All state, validation,
 * captcha flow, and submit logic are identical to the original.
 * ---------------------------------------------------------------------- */
function OrderDrawer({
  cart, restaurant, token, onClose, onUpdateQty, onSuccess, presetTableNumber, initialTableNumber,
  onLocationChange, isHotel, cachedCoords, onCoordsCached,
}: {
  cart: CartItem[];
  restaurant: Restaurant;
  token: string;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onSuccess: (tableNumber: string | number, orderId?: number | null, trackingToken?: string | null) => void;
  presetTableNumber?: string | number | null;
  initialTableNumber?: string | number | null;
  onLocationChange?: (label: string | null) => void;
  isHotel: boolean;
  cachedCoords?: CustomerCoords | null;
  onCoordsCached?: (coords: CustomerCoords) => void;
}) {
  const locationLabel = isHotel ? 'Room' : 'Table';
  const dineLocations: string[] = isHotel ? [] : (restaurant as any).dine_locations ?? [];
  // A location is only usable when it still exists on this menu, so a stale
  // remembered table is ignored instead of blocking the order on submit.
  const asUsableLocation = (value?: string | number | null): string | null => {
    if (value == null || value === '') return null;
    const label = String(value);
    if (!isHotel && dineLocations.length > 0 && !dineLocations.includes(label)) return null;
    return label;
  };
  // The QR-encoded location wins (it is fixed to that table/room); otherwise
  // fall back to the table this device picked last time.
  const [tableNumber, setTableNumber] = useState<string | null>(
    () => asUsableLocation(presetTableNumber) ?? asUsableLocation(initialTableNumber),
  );

  // Keep the parent's remembered location in sync so re-opening this drawer (or
  // refreshing the page) restores the table/room the customer actually chose.
  useEffect(() => {
    onLocationChange?.(tableNumber);
  }, [tableNumber, onLocationChange]);
  const [name, setName] = useState(() => getCustomerDetails().name);
  const savedPhone = getCustomerDetails().phone;
  // Parse saved phone into country code + number
  const savedCountryCode = savedPhone ? COUNTRY_CODES.find(c => savedPhone.startsWith(c.code))?.code || '+977' : '+977';
  const savedPhoneNum = savedPhone ? savedPhone.replace(savedCountryCode, '').trim() : '';
  const [countryCode, setCountryCode] = useState(savedCountryCode);
  const [phoneNum, setPhoneNum] = useState(savedPhoneNum);
  const [email, setEmail] = useState(() => getCustomerDetails().email);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const API = process.env.NEXT_PUBLIC_API_URL;

  // Check if user is logged in and pre-fill from profile
  useEffect(() => {
    // Check for auth token
    const accessToken = localStorage.getItem('access_token');
    if (accessToken) {
      // Fetch user profile to pre-fill details
      fetch(`${API}/api/v1/user/me/`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (!data) return;
          const user = data.data ?? data;
          if (user) {
            setIsLoggedIn(true);
            const userName = [user.first_name, user.last_name].filter(Boolean).join(' ');
            if (userName) setName(userName);
            if (user.email) {
              setEmail(user.email);
              setUserEmail(user.email);
            }
            if (user.contact_no) {
              const phone = String(user.contact_no);
              const cc = COUNTRY_CODES.find(c => phone.startsWith(c.code));
              if (cc) {
                setCountryCode(cc.code);
                setPhoneNum(phone.replace(cc.code, '').trim());
              } else {
                setPhoneNum(phone);
              }
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  const totals = cartTotals(cart);
  const totalPrice = totals.total;

  const phone = phoneNum.trim() ? `${countryCode} ${phoneNum.trim()}` : '';

  const handleSubmit = async () => {
    if (cart.length === 0) return;

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!tableNumber) {
      setError(`Please select your ${locationLabel.toLowerCase()} number before placing the order.`);
      return;
    }
    // Always require a way to reach the customer. The QR order endpoint runs
    // anonymously (no auth classes), so the backend rejects an order with
    // neither phone nor email — even for a logged-in customer. A logged-in
    // profile normally pre-fills the email, so this is seamless for them.
    if (!phone.trim() && !email.trim()) {
      setError('Please provide at least a phone number or email so we can confirm your order.');
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      if (!token) throw new Error('Invalid QR token. Please scan again.');
      if (!restaurant?.id) throw new Error('Restaurant not found.');

      // Run captcha and geolocation in parallel for maximum speed.
      const [captchaToken, customerCoords] = await Promise.all([
        getCaptchaToken('order'),
        (async () => {
          if (restaurant.qr_geo_enabled === false) return null;
          // Reuse cached coords from the early pre-check if available.
          if (cachedCoords && cachedCoords.latitude != null && cachedCoords.longitude != null) {
            return cachedCoords;
          }
          const coords = await getCustomerCoords();
          if (onCoordsCached) onCoordsCached(coords);
          return coords;
        })(),
      ]);

      const payload = {
        restaurant: restaurant.id,
        [isHotel ? 'room_number' : 'table_number']: tableNumber,
        customer_name: name.trim() || 'Guest',
        customer_phone: phone.trim() || null,
        customer_email: email.trim() || null,
        notes: notes.trim() || null,
        items: cart.map((c) => ({
          menu_id: c.menuItem.id,
          quantity: c.quantity,
          ...(c.options && c.options.length > 0 ? { options: c.options } : {}),
        })),
        ...(customerCoords && customerCoords.latitude != null && customerCoords.longitude != null
          ? {
              customer_latitude: customerCoords.latitude,
              customer_longitude: customerCoords.longitude,
              location_source: customerCoords.source,
            }
          : {}),
      };

      const accessToken = localStorage.getItem('access_token');
      const doSubmit = (capToken: string) =>
        fetch(`${API}/api/v1/orders/?token=${encodeURIComponent(token)}`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Captcha-Token': capToken,
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(payload),
        });

      let res = await doSubmit(captchaToken);

      if (res.status === 403) {
        clearCaptchaSession('order');
        const freshToken = await getCaptchaToken('order');
        res = await doSubmit(freshToken);
      }

      const responseText = await res.text();
      if (!res.ok) {
        let errorMsg = `Error ${res.status}`;
        try {
          const errJson = JSON.parse(responseText);
          if (errJson.code === 'outside_geo_fence') {
            errorMsg = 'QR orders can only be placed from inside the restaurant. If you are at the venue, please ask staff for help.';
          } else if (errJson.code === 'location_required') {
            errorMsg = 'We need your location to place this order. Please allow location access in your browser and try again.';
          } else if (errJson.detail) errorMsg = errJson.detail;
          else if (errJson.error) errorMsg = errJson.error;
          else if (errJson.non_field_errors) errorMsg = errJson.non_field_errors[0];
          else {
            const firstKey = Object.keys(errJson)[0];
            const firstVal = errJson[firstKey];
            if (Array.isArray(firstVal)) {
              errorMsg = `${firstKey}: ${firstVal[0]}`;
            } else if (typeof firstVal === 'object' && firstVal !== null) {
              // Nested validation error like { items: { menu_id: [...] } }
              const nestedKey = Object.keys(firstVal)[0];
              const nestedVal = firstVal[nestedKey];
              errorMsg = `${firstKey}.${nestedKey}: ${Array.isArray(nestedVal) ? nestedVal[0] : String(nestedVal)}`;
            } else {
              errorMsg = `${firstKey}: ${firstVal}`;
            }
          }
        } catch { errorMsg = responseText.slice(0, 200); }
        throw new Error(errorMsg);
      }

      let createdOrderId: number | null = null;
      let createdTrackingToken: string | null = null;
      try {
        const created = JSON.parse(responseText);
        createdOrderId = typeof created?.id === 'number' ? created.id : null;
        createdTrackingToken = created?.tracking_token ?? null;
        if (createdOrderId) {
          saveOrder(restaurant.id, {
            id: createdOrderId,
            status: created?.status,
            total_price: created?.total_price,
            created_on: created?.created_on,
            tracking_token: createdTrackingToken ?? undefined,
          });
        }
      } catch {
        // response wasn't JSON — order still placed, just no tracking link
      }

      saveCustomerDetails({
        name: name.trim() || 'Guest',
        phone: phone.trim() || '',
        email: email.trim() || '',
      });

      onSuccess(tableNumber, createdOrderId, createdTrackingToken);
    } catch (err: unknown) {
      setError(getCleanErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: '#fdf6ec',
    border: '1px solid rgba(184,147,106,0.35)',
    color: '#513012',
    fontFamily: 'Lato, sans-serif',
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6"      style={{ background: 'rgba(20,10,2,0.92)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
        {/* Card */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full overflow-y-auto rounded-2xl sm:rounded-3xl shadow-2xl"
          style={{
            background: '#fffdf8',
            maxWidth: 980,
            maxHeight: '95vh',
          }}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex items-center justify-center"
            style={{
              width: 34, height: 34,
              borderRadius: '50%', color: '#513012',
              fontSize: 18,
              background: 'rgba(184,147,106,0.12)', border: 'none', cursor: 'pointer',
            }}
          >
            ✕
          </button>

          <div
            className="order-modal-grid"
            style={{ 
              display: 'flex', 
              flexDirection: 'column',
              maxHeight: '95vh', 
              overflowY: 'auto',
            }}
          >
            {/* ---------------- LEFT: Order Summary ---------------- */}
            <div
              className="order-modal-left"
              style={{
                padding: '24px 16px 16px',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
              }}
            >
              <h2
                className="font-bold text-xl sm:text-2xl"
                style={{ color: '#513012', fontFamily: 'Playfair Display, serif', letterSpacing: '0.02em' }}
              >
                YOUR ORDER
              </h2>
              <OrnamentDivider />
              <p className="text-xs sm:text-sm mb-3 sm:mb-5" style={{ color: '#9a7458' }}>Complete your order details</p>

              <div
                className="rounded-xl sm:rounded-2xl"
                style={{ border: '1px solid rgba(184,147,106,0.25)', background: '#fffdf8', padding: '12px 12px 4px' }}
              >
                <p
                  className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest mb-2 sm:mb-3 flex items-center gap-1.5"
                  style={{ color: '#b8936a' }}
                >
                  🛍️ Order Summary
                </p>

                {cart.map((c) => {
                  const rawImage = c.menuItem.image || c.menuItem.photo_url || (c.menuItem as any).photos?.[0]?.photo_url || null;
                  const imageUrl = resolveImage(rawImage);
                  const optsLabel = optionsLabel(c.menuItem, c.options || []);
                  return (
                    <div
                      key={cartKeyOf(c)}
                      className="flex items-center gap-2 sm:gap-3 py-2 sm:py-3"
                      style={{ borderBottom: '1px dashed rgba(184,147,106,0.28)' }}
                    >
                      <div
                        className="relative flex-shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          width: 40, height: 40,
                          borderRadius: 10,
                          background: 'linear-gradient(135deg, #fdf6ec 0%, #f0e6d3 100%)',
                          border: '1px solid rgba(184,147,106,0.2)',
                        }}
                      >
                        {imageUrl ? (
                          <Image src={imageUrl} alt={c.menuItem.name} fill sizes="40px" className="object-cover" />
                        ) : (
                          <span style={{ fontSize: 18 }}>{getCategoryEmoji(c.categoryName)}</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-xs sm:text-sm capitalize truncate" style={{ color: '#513012', fontFamily: 'Playfair Display, serif' }}>
                          {c.menuItem.name}
                        </p>
                        {optsLabel && (
                          <p className="text-[10px] sm:text-[11px] truncate" style={{ color: '#8a6040' }}>
                            {optsLabel}
                          </p>
                        )}
                        <p className="text-[10px] sm:text-xs" style={{ color: '#9a7458' }}>{c.categoryName}</p>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => onUpdateQty(cartKeyOf(c), -1)}
                          className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center font-bold text-xs sm:text-sm"
                          style={{ background: 'transparent', color: '#513012', border: '1px solid rgba(184,147,106,0.4)', cursor: 'pointer' }}
                        >−</button>
                        <span className="w-4 text-center font-bold text-xs sm:text-sm" style={{ color: '#513012' }}>{c.quantity}</span>
                        <button
                          onClick={() => onUpdateQty(cartKeyOf(c), 1)}
                          className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center font-bold text-xs sm:text-sm"
                          style={{ background: 'transparent', color: '#513012', border: '1px solid rgba(184,147,106,0.4)', cursor: 'pointer' }}
                        >+</button>
                      </div>

                      <span className="font-bold text-xs sm:text-sm flex-shrink-0" style={{ color: '#513012', width: 48, textAlign: 'right' }}>
                        Rs. {lineTotalExVat(c.menuItem, c.options || [], c.quantity).toFixed(2)}
                      </span>
                    </div>
                  );
                })}

                <div className="py-3 sm:py-4 mt-1 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm" style={{ color: '#8a6040' }}>Subtotal (excl. VAT)</span>
                    <span className="font-semibold text-xs sm:text-sm" style={{ color: '#513012' }}>Rs. {totals.subtotal.toFixed(2)}</span>
                  </div>
                  {totals.vatPercent > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-xs sm:text-sm" style={{ color: '#8a6040' }}>VAT {totals.vatPercent}%</span>
                      <span className="font-semibold text-xs sm:text-sm" style={{ color: '#513012' }}>Rs. {totals.vat.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1.5" style={{ borderTop: '1px dashed rgba(184,147,106,0.3)' }}>
                    <span className="font-bold uppercase tracking-widest text-xs sm:text-sm" style={{ color: '#513012' }}>Total</span>
                    <span className="font-bold text-base sm:text-xl" style={{ color: '#513012' }}>Rs. {totalPrice.toFixed(0)}</span>
                  </div>
                </div>
              </div>

              <div
                className="flex items-start gap-2 rounded-xl mt-3 sm:mt-4"
                style={{ background: 'rgba(184,147,106,0.12)', padding: '10px 12px' }}
              >
                <span style={{ fontSize: 13, color: '#8a6040', lineHeight: '18px' }}>🛡️</span>
                <p className="text-[10px] sm:text-xs leading-snug" style={{ color: '#8a6040' }}>
                  Your information is secure and used only to process your order.
                </p>
              </div>

              {/* Mountain illustration footer - hidden on very small screens */}
              <div
                className="hidden sm:block mt-auto -mx-7"
                style={{
                  minHeight: 100,
                  backgroundImage: 'url(/himal1.png)',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'bottom center',
                  backgroundSize: 'contain',
                  opacity: 0.9,
                }}
              />
            </div>

            {/* ---------------- RIGHT: Details form ---------------- */}
            <div className="order-modal-right" style={{ padding: '16px 16px 20px' }}>
              <p
                className="text-[11px] sm:text-[13px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"
                style={{ color: '#513012' }}
              >
                🏨 {locationLabel.toUpperCase()} DETAILS
              </p>
              <p className="text-[10px] sm:text-xs mb-3 sm:mb-4" style={{ color: '#9a7458' }}>
                Where should we deliver your order?
              </p>

              <label htmlFor="order-table-number" className="text-xs sm:text-sm font-semibold mb-1.5 block" style={{ color: '#513012' }}>
                {locationLabel} number <span style={{ color: '#c0392b' }}>*</span>
              </label>

              {presetTableNumber ? (
                <div
                  className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm"
                  style={{ ...inputStyle, background: '#f5ead9' }}
                >
                  <span>🏨</span>
                  <span>
                    Ordering from <strong>{locationLabel} {presetTableNumber}</strong>
                  </span>
                </div>
              ) : isHotel ? (
                <div className="relative">
                  <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" style={{ color: '#b8936a' }}>🏨</span>
                  <input
                    id="order-table-number"
                    name="table_number"
                    type="text"
                    maxLength={30}
                    value={tableNumber ?? ''}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="e.g. 100A, 1001"
                    className="w-full pl-9 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
              ) : dineLocations.length > 0 ? (
                <LocationPicker
                  labels={dineLocations}
                  selected={tableNumber}
                  onSelect={setTableNumber}
                />
              ) : (
                <p className="text-xs sm:text-sm text-center py-2 sm:py-3" style={{ color: '#9a7458' }}>
                  No {locationLabel.toLowerCase()}s configured. Please ask staff for help.
                </p>
              )}

              <div className="my-3 sm:my-5" style={{ borderTop: '1px solid rgba(184,147,106,0.2)' }} />

              {isLoggedIn && (email.trim() || phone.trim()) ? (
                /* ── Logged-in with contact on file: skip the form ── */
                <div>
                  <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: '#f0faf4', border: '1px solid rgba(34,197,94,0.3)' }}>
                    <span style={{ fontSize: 14 }}>✅</span>
                    <div>
                      <p className="text-xs font-semibold" style={{ color: '#065f46' }}>Logged in as</p>
                      <p className="text-xs" style={{ color: '#065f46' }}>{userEmail}</p>
                    </div>
                  </div>
                </div>
              ) : (
                /* ── Not logged in: show guest details form ── */
                <>
                  <p
                    className="text-[11px] sm:text-[13px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5"
                    style={{ color: '#513012' }}
                  >
                    🙍 GUEST DETAILS
                  </p>
                  <p className="text-[10px] sm:text-xs mb-3 sm:mb-4" style={{ color: '#9a7458' }}>Your name is required. Phone or email is needed to track your order.</p>

                  <div className="mb-3 sm:mb-4">
                    <label htmlFor="order-name" className="text-xs sm:text-sm font-semibold mb-1.5 block" style={{ color: '#513012' }}>Name <span style={{ color: '#c0392b' }}>*</span></label>
                    <div className="relative">
                      <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" style={{ color: '#b8936a' }}>👤</span>
                      <input
                        id="order-name"
                        name="name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        required
                        className="w-full pl-8 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm outline-none"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div className="mb-3 sm:mb-4">
                    <label htmlFor="order-phone" className="text-xs sm:text-sm font-semibold mb-1.5 block" style={{ color: '#513012' }}>Phone Number</label>
                    <div className="flex gap-2">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="shrink-0 rounded-xl text-xs sm:text-sm outline-none px-2 sm:px-3 py-2 sm:py-3"
                        style={{ ...inputStyle, minWidth: 90 }}
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>{c.label} {c.code}</option>
                        ))}
                      </select>
                      <div className="relative flex-1">
                        <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" style={{ color: '#b8936a' }}>📞</span>
                        <input
                          id="order-phone"
                          name="phone"
                          type="tel"
                          value={phoneNum}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9\s-]/g, '');
                            if (val.length <= 15) setPhoneNum(val);
                          }}
                          placeholder="98XXXXXXXX"
                          className="w-full pl-8 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm outline-none"
                          style={inputStyle}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {(!isLoggedIn || (!email.trim() && !phone.trim())) && (
                <div className="mb-3 sm:mb-4">
                  <label htmlFor="order-email" className="text-xs sm:text-sm font-semibold mb-1.5 block" style={{ color: '#513012' }}>Email</label>
                  <div className="relative">
                    <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" style={{ color: '#b8936a' }}>✉️</span>
                    <input
                      id="order-email"
                      name="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@email.com"
                      className="w-full pl-8 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm outline-none"
                      style={inputStyle}
                    />
                  </div>
                </div>
              )}

              <div className="mb-2">
                <label htmlFor="order-notes" className="text-xs sm:text-sm font-semibold mb-1.5 block" style={{ color: '#513012' }}>Special requests</label>
                <div className="relative">
                  <span className="absolute left-3 sm:left-4 top-2.5 sm:top-3.5" style={{ color: '#b8936a' }}>💬</span>
                  <textarea
                    id="order-notes"
                    name="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any special requests..."
                    rows={2}
                    className="w-full pl-8 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm outline-none resize-none"
                    style={inputStyle}
                  />
                </div>
              </div>

            {error && (
  <div className="mt-3 sm:mt-4 animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button 
          onClick={() => setError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}

              {/* Visible Turnstile widget for the order submit (action "order"). */}
              <div className="mt-3 sm:mt-4 flex justify-center">
                <CaptchaField action="order" />
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting || cart.length === 0 || !tableNumber}
                className="mt-3 sm:mt-4 w-full py-3 sm:py-4 rounded-2xl font-bold tracking-wide"
                style={{
                  background: submitting || !tableNumber ? '#b8936a' : '#513012',
                  color: '#fdf6ec',
                  fontFamily: 'Lato, sans-serif',
                  border: 'none',
                  cursor: submitting || !tableNumber ? 'not-allowed' : 'pointer',
                  opacity: !tableNumber ? 0.75 : 1,
                }}
              >
                {submitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Placing Order...
                  </span>
                ) : !tableNumber ? (
                  <span className="flex items-center justify-center gap-2">
                    🪑 Select a {locationLabel.toLowerCase()} to continue
                  </span>
                ) : (
                  <div className="flex items-center justify-center">
                    <span className="text-base sm:text-lg">🛎️</span>
                    <span className="ml-2" style={{ letterSpacing: '0.05em' }}>PLACE ORDER</span>
                    <span className="ml-3 text-sm sm:text-base opacity-80">·</span>
                    <span className="ml-3 text-sm sm:text-base">Rs. {totalPrice.toFixed(0)}</span>
                  </div>
                )}
              </button>

              <p className="mt-3 sm:mt-4 text-[10px] sm:text-[11px] leading-relaxed text-center" style={{ color: '#b09080' }}>
                🔒 This site is protected by reCAPTCHA/Turnstile —{' '}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#9a7458', textDecoration: 'underline' }}>
                  Privacy Policy
                </a>{' '}
                &amp;{' '}
                <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" style={{ color: '#9a7458', textDecoration: 'underline' }}>
                  Terms
                </a>{' '}
                apply.
              </p>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @media (min-width: 640px) {
          .order-modal-grid {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
          }
        }
        @media (max-width: 639px) {
          .order-modal-grid {
            display: flex !important;
            flex-direction: column !important;
          }
        }
      `}</style>
    </>
  );
}

function OrderSuccess({
  restaurantName, tableNumber, isHotel, orderId, trackingToken, onBack,
}: {
  restaurantName: string;
  tableNumber: string | number;
  isHotel: boolean;
  orderId: number | null;
  trackingToken: string | null;
  onBack: () => void;
}) {
  const locationLabel = isHotel ? 'Room' : 'Table';
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center px-4 sm:px-6"
      style={{ background: '#fdf6ec', fontFamily: 'Lato, sans-serif' }}
    >
      <div className="text-5xl sm:text-7xl mb-4 sm:mb-6">🎉</div>
      <h2 className="font-bold text-2xl sm:text-3xl mb-1" style={{ color: '#513012', fontFamily: 'Playfair Display, serif' }}>
        Order Placed!
      </h2>
      <p className="text-sm sm:text-base font-bold mb-1" style={{ color: '#b8936a' }}>{locationLabel} {tableNumber}</p>
      {orderId && (
        <p className="text-xs sm:text-sm" style={{ color: '#9a7458' }}>Order #{orderId}</p>
      )}
      <OrnamentDivider />
      <p className="text-xs sm:text-sm mt-3 sm:mt-4 mb-6 sm:mb-8 max-w-sm" style={{ color: '#9a7458' }}>
        Your order has been sent to {restaurantName}. Staff will serve you at {locationLabel} {tableNumber} shortly.
      </p>
      {orderId && (
        <a
          href={`/track-order/${orderId}${trackingToken ? `?token=${trackingToken}` : ''}`}
          className="px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl font-bold text-sm sm:text-base mb-3"
          style={{ background: '#b8936a', color: '#fdf6ec', textDecoration: 'none', display: 'inline-block' }}
        >
          Track Your Order
        </a>
      )}
      <button
        onClick={onBack}
        className="px-6 sm:px-8 py-2.5 sm:py-3 rounded-2xl font-bold text-xs sm:text-sm"
        style={{ background: '#513012', color: '#fdf6ec', border: 'none', cursor: 'pointer' }}
      >
        Back to Menu
      </button>
    </div>
  );
}

function OptionPickerModal({ item, categoryName, selection, onSelectSingle, onToggleMulti, onConfirm, onClose, error }: {
  item: MenuItem;
  categoryName: string;
  selection: Record<number, number[]>;
  onSelectSingle: (groupId: number, optionId: number) => void;
  onToggleMulti: (groupId: number, optionId: number) => void;
  onConfirm: () => void;
  onClose: () => void;
  error: string;
}) {
  const selectedOptions: Option[] = [];
  for (const g of item.option_groups || []) {
    for (const oid of selection[g.id] || []) {
      const opt = (g.options || []).find((o) => o.id === oid);
      if (opt) selectedOptions.push(opt);
    }
  }
  // Unit price is quoted VAT-excluded, matching the cards and the bill.
  const unit = selectedOptions.length > 0
    ? selectedOptions.reduce((s, o) => s + parseFloat(o.price), 0)
    : parseFloat(item.price);

  return (
    <div
      className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(20,10,2,0.92)', backdropFilter: 'blur(4px)', zIndex: 60 }}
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
              <h3 className="font-bold menu-serif truncate" style={{ color: '#513012', fontSize: 16 }}>{item.name}</h3>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: '#9a7458' }}>{categoryName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center"
            style={{ width: 30, height: 30, borderRadius: '50%', color: '#513012', fontSize: 16, background: 'rgba(184,147,106,0.12)', border: 'none', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {(item.option_groups || []).map((g) => (
            <div key={g.id}>
              <p className="font-bold text-xs uppercase tracking-widest mb-2" style={{ color: '#8a6040' }}>
                {g.name}{g.is_required ? ' *' : ''}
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
                        color: '#513012', cursor: 'pointer', fontWeight: selected ? 700 : 500,
                      }}
                    >
                      <span className="flex items-center gap-2">
                        {g.allow_multiple ? (
                          <span
                            style={{
                              width: 16, height: 16, borderRadius: 4,
                              border: '1.5px solid #b8936a',
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              background: selected ? '#513012' : 'transparent',
                            }}
                          >
                            {selected && <span style={{ color: '#fff', fontSize: 10 }}>✓</span>}
                          </span>
                        ) : (
                          <span
                            style={{
                              width: 16, height: 16, borderRadius: '50%',
                              border: '1.5px solid #b8936a',
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            }}
                          >
                            {selected && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#513012' }} />}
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

        {error && (
          <p className="px-5 pb-1 text-xs font-medium" style={{ color: '#c0392b' }}>{error}</p>
        )}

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
            sizes="56px"
            className="object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span style={{ fontSize: 22, lineHeight: 1 }}>{getCategoryEmoji(categoryName)}</span>
        )}
        <VegBadge isVeg={item.is_veg} overlay />
      </div>

      <div className="menu-row-body">
        <h4 className="menu-serif font-semibold leading-snug" style={{ fontSize: 13.5, color: '#513012' }}>
          {item.name}
        </h4>
        {item.description && (
          <p
            className="leading-snug"
            style={{
              fontSize: 11, color: '#9a7458', marginTop: 1,
              display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}
          >
            {item.description}
          </p>
        )}
        <span className="font-bold menu-serif" style={{ fontSize: 13, color: '#513012', marginTop: 3, display: 'block' }}>
          Rs. {basePrice(item).toFixed(0)}
        </span>
        {item.vat_percentage && item.vat_percentage > 0 && (
          <span style={{ fontSize: 10, color: '#9a7458', fontWeight: 500 }}>
            + {item.vat_percentage}% VAT
          </span>
        )}
      </div>

      <div className="menu-row-action">
        {qty === 0 ? (
          <button onClick={onAdd} className="qty-btn add-btn">+</button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <button onClick={() => onUpdate(1)} className="qty-btn add-btn">+</button>
            <span style={{ fontWeight: 700, fontSize: 12, color: '#513012' }}>{qty}</span>
            <button onClick={() => onUpdate(-1)} className="qty-btn sub-btn">−</button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Centered loading state shared by the Suspense fallback and the in-component
 * `loading` state. The old fallback was a bare `min-h-screen` div, so the page
 * flashed blank before the spinner/menu appeared.
 */
function PublicMenuSkeleton() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Lato:wght@300;400;700&display=swap"
        media="print"
        onLoad={(e) => { (e.currentTarget as HTMLLinkElement).media = 'all'; }}
      />
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: '#fdf6ec' }}>
        <div className="w-12 h-12 rounded-full border-4 animate-spin" style={{ borderColor: '#b8936a', borderTopColor: 'transparent' }} />
        <p style={{ color: '#8a6040', fontSize: 15, fontFamily: 'Lato, sans-serif' }}>Loading menu...</p>
      </div>
    </>
  );
}

export default function PublicMenuPage() {
  return (
    <Suspense fallback={<PublicMenuSkeleton />}>
      <PublicMenuPageContent />
    </Suspense>
  );
}

function PublicMenuPageContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const isHotel = restaurant?.venue_type === 'hotel';

  const tableFromUrl = searchParams.get('table_number');
  const roomFromUrl = searchParams.get('room_number');
  const locationFromQR: string | null = tableFromUrl ?? roomFromUrl ?? null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Option-group picker state (items with variants like Half/Full, 1pc/2pc).
  const [pickerItem, setPickerItem] = useState<MenuItem | null>(null);
  const [pickerCategory, setPickerCategory] = useState('');
  const [pickerSelection, setPickerSelection] = useState<Record<number, number[]>>({});
  const [pickerError, setPickerError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderedTable, setOrderedTable] = useState<string | number>(1);
  const [successOrderId, setSuccessOrderId] = useState<number | null>(null);
  const [successTrackingToken, setSuccessTrackingToken] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<TrackedOrder[]>([]);
  const [visibleCount, setVisibleCount] = useState(50);
  const [searchQuery, setSearchQuery] = useState('');

  // Table-level "Call a Waiter" — available even before the guest orders.
  const [waiterCalling, setWaiterCalling] = useState(false);
  const [waiterNotice, setWaiterNotice] = useState('');
  const [waiterError, setWaiterError] = useState('');
  // The guest's own waiter call, followed until the team answers it. This is
  // what turns "A waiter is on the way." from a one-off sentence into the real
  // answer — the boards claim the call, and the name shows up here.
  const [waiterCall, setWaiterCall] = useState<PublicWaiterCall | null>(null);
  const waiterCallStatus = waiterCall?.status ?? '';

  useEffect(() => {
    if (!waiterCall?.id || waiterCallStatus !== 'open') return;
    let disposed = false;
    // Poll only while nobody has taken the call. Once it is answered there is
    // nothing left to change, so the timer stops instead of running forever.
    const poll = window.setInterval(async () => {
      try {
        const fresh = await fetchPublicWaiterCall(waiterCall.id);
        if (!disposed) setWaiterCall(fresh);
      } catch {
        // Keep the last known state; the next tick retries.
      }
    }, 5000);
    return () => {
      disposed = true;
      window.clearInterval(poll);
    };
  }, [waiterCall?.id, waiterCallStatus]);

  // The table/room this device ordered from last time. When the QR is
  // whole-restaurant (no table param) the order drawer pre-selects it so a
  // refresh — or a new scan — does not start with a blank location. Read from
  // localStorage in an effect (not the initializer) to keep server and client
  // renders identical.
  const [rememberedLocation, setRememberedLocation] = useState<string | number | null>(null);

  useEffect(() => {
    if (locationFromQR) return;
    const cached = slug ? getLastLocation(slug) : null;
    if (cached) setRememberedLocation(cached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Cache customer coordinates to avoid fetching GPS/IP twice (pre-check + submit).
  const cachedCoordsRef = useRef<CustomerCoords | null>(null);
  const API = process.env.NEXT_PUBLIC_API_URL;

  // Where the waiter should come to. Prefer the QR's table/room, then the one
  // this device last used.
  const waiterLocation: string | null = locationFromQR
    ?? (rememberedLocation !== null && rememberedLocation !== '' ? String(rememberedLocation) : null);
  const waiterIsRoom = Boolean(roomFromUrl) && !tableFromUrl;

  const handleCallWaiter = async () => {
    if (!token) return;
    if (!waiterLocation) {
      setWaiterError('Pick your table first so the waiter knows where to come.');
      return;
    }
    setWaiterCalling(true);
    setWaiterError('');
    setWaiterNotice('');
    try {
      // Reuse coordinates already fetched for the geo pre-check when possible.
      let coords = cachedCoordsRef.current;
      if (!coords || coords.latitude == null || coords.longitude == null) {
        coords = await getCustomerCoords();
        cachedCoordsRef.current = coords;
      }
      const res = await callWaiterForTable({
        token,
        tableNumber: waiterLocation,
        isRoom: waiterIsRoom,
        latitude: coords?.latitude ?? null,
        longitude: coords?.longitude ?? null,
      });
      setWaiterNotice(res.detail || 'A waiter is on the way.');
      setWaiterCall(res.call ?? null);
      window.setTimeout(() => setWaiterNotice(''), 8000);
    } catch (e) {
      setWaiterError(e instanceof Error ? e.message : 'Could not call a waiter.');
    } finally {
      setWaiterCalling(false);
    }
  };

  // QR location binding: pre-check on load for the "outside" banner.
  // The hard check still happens server-side at order placement.
  const [geoStatus, setGeoStatus] = useState<{
    checking: boolean; enabled: boolean; inside: boolean;
  }>({ checking: true, enabled: false, inside: true });

  const isBadSlug = !slug || slug === '_enterprise' || slug.startsWith('_');

  useEffect(() => {
    if (restaurant?.id) setRecentOrders(getRecentOrders(restaurant.id));
  }, [restaurant?.id]);

  // Remember the menu URL (token included) so the track-order page's
  // "Order More Items" button can return to this exact menu on this device.
  useEffect(() => {
    if (!restaurant?.id || !token) return;
    saveMenuUrl(restaurant.id, `/menu/${restaurant.id}?token=${encodeURIComponent(token)}`);
  }, [restaurant?.id, token]);

  // Remember the chosen table/room so the next scan (or a page refresh)
  // auto-selects it.
  useEffect(() => {
    if (!restaurant?.id || rememberedLocation === null || rememberedLocation === '') return;
    saveLastLocation(restaurant.id, rememberedLocation);
  }, [restaurant?.id, rememberedLocation]);

  useEffect(() => {
    const fetchMenu = async () => {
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

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || errData.error || `Invalid QR Code (${res.status})`);
        }

        const data = await res.json();

        const restaurantData: Restaurant = data.restaurant ?? data;
        // Attach dine_locations from the top-level response so the order
        // drawer can render the correct table/room selection grid.
        (restaurantData as any).dine_locations = data.dine_locations ?? [];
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

  // Start geolocation early (don't wait for restaurant to load) so coords
  // are cached by the time the user taps "Place Order".
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getCustomerCoords().then((coords) => {
      if (!cancelled) cachedCoordsRef.current = coords;
    });
    return () => { cancelled = true; };
  }, [token]);

  // Pre-warm captcha token as soon as we have the token param.
  useEffect(() => {
    if (token) prefetchCaptchaToken('order');
  }, [token]);

  // Geo pre-check for the outside-the-restaurant banner (QR orders only).
  useEffect(() => {
    let cancelled = false;
    if (!token || !restaurant?.id) return;
    if (restaurant.qr_geo_enabled === false) {
      setGeoStatus({ checking: false, enabled: false, inside: true });
      return;
    }
    (async () => {
      // Use cached coords if available from the early fetch; otherwise fetch now.
      let coords = cachedCoordsRef.current;
      if (!coords || coords.latitude == null) {
        coords = await getCustomerCoords();
        if (!cancelled) cachedCoordsRef.current = coords;
      }
      if (cancelled) return;
      if (coords.latitude == null || coords.longitude == null) {
        setGeoStatus({ checking: false, enabled: true, inside: true });
        return;
      }
      const check = await checkQrLocation(token, coords.latitude, coords.longitude);
      if (cancelled) return;
      setGeoStatus({
        checking: false,
        enabled: check ? check.enabled : true,
        inside: check ? check.inside : true,
      });
    })();
    return () => { cancelled = true; };
  }, [token, restaurant?.id, restaurant?.qr_geo_enabled]);

  const addToCart = (item: MenuItem, categoryName: string, options: SelectedOption[]) => {
    const key = `${item.id}|${options.map((o) => `${o.group_id}:${o.option_id}`).sort().join(',')}`;
    setCart((prev) => {
      const existing = prev.find((c) => cartKeyOf(c) === key);
      if (existing) {
        return prev.map((c) => (cartKeyOf(c) === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { menuItem: item, quantity: 1, categoryName, options }];
    });
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.map((c) => (cartKeyOf(c) === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const getQty = (itemId: number) =>
    cart.filter((c) => c.menuItem.id === itemId).reduce((s, c) => s + c.quantity, 0);

  const openOptionPicker = (item: MenuItem, categoryName: string) => {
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
    addToCart(pickerItem, pickerCategory, options);
    setPickerItem(null);
  };

  const getItemsForCategory = (category: Category): MenuItem[] => {
    if (category.menus && category.menus.length > 0) return category.menus.filter((i) => i.status !== false);
    if (restaurant?.menus && restaurant.menus.length > 0) return restaurant.menus.filter((i) => i.category === category.id && i.status !== false);
    return [];
  };

  if (isBadSlug) {
    return null;
  }

  if (loading) return <PublicMenuSkeleton />;

  if (error || !restaurant) return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Lato:wght@300;400;700&display=swap"
        media="print"
        onLoad={(e) => { (e.currentTarget as HTMLLinkElement).media = 'all'; }}
      />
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
      <meta name="robots" content="noindex, nofollow" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Lato:wght@300;400;700&display=swap"
        media="print"
        onLoad={(e) => { (e.currentTarget as HTMLLinkElement).media = 'all'; }}
      />
      <OrderSuccess
        restaurantName={restaurant.name}
        tableNumber={orderedTable}
        isHotel={restaurant.venue_type === 'hotel'}
        orderId={successOrderId}
        trackingToken={successTrackingToken}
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
      <meta name="robots" content="noindex, nofollow" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Lato:wght@300;400;700&display=swap"
        media="print"
        onLoad={(e) => { (e.currentTarget as HTMLLinkElement).media = 'all'; }}
      />
      <style>{`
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
          border-radius: 999px; padding: 6px 14px; border: 1px solid #d4b896; color: #8a6040;
          background: transparent; transition: all 0.2s; white-space: nowrap; cursor: pointer;
        }
        .cat-pill.active { background: #513012; color: #fdf6ec; border-color: #513012; }

        .search-wrap { position: relative; }
        .search-input {
          width: 100%; padding: 10px 36px 10px 36px; border-radius: 999px;
          border: 1.5px solid rgba(184,147,106,0.4); background: #fffdf8;
          color: #513012; font-size: 13px; font-family: 'Lato', sans-serif; outline: none;
          transition: border-color 0.15s;
        }
        .search-input:focus { border-color: #513012; }
        .search-input::placeholder { color: #b8a082; }
        .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); pointer-events: none; }
        .search-clear {
          position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
          width: 22px; height: 22px; border-radius: 50%; border: none; cursor: pointer;
          background: #f0e6d3; color: #7a4820; font-size: 12px; display: flex;
          align-items: center; justify-content: center;
        }

        .menu-row {
          display: flex; align-items: center; gap: 10px; padding: 8px 2px;
          border-bottom: 1px dashed rgba(184,147,106,0.25);
        }
        .menu-row:last-child { border-bottom: none; }
        .menu-row-thumb {
          position: relative; width: 56px; height: 56px; border-radius: 12px;
          overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #fdf6ec 0%, #f0e6d3 100%);
          border: 1px solid rgba(184,147,106,0.2);
        }
        .menu-row-body { flex: 1; min-width: 0; }
        .menu-row-action { flex-shrink: 0; }

        .qty-btn {
          width: 24px; height: 24px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 14px; transition: all 0.15s;
          cursor: pointer; border: none; flex-shrink: 0;
        }
        .add-btn { background: #513012; color: #fdf6ec; }
        .add-btn:hover { background: #7a4820; }
        .sub-btn { background: #f0e6d3; color: #513012; }
        .sub-btn:hover { background: #e8d5be; }

        @media (min-width: 640px) {
          .menu-row { gap: 12px; padding: 10px 4px; }
          .menu-row-thumb { width: 72px; height: 72px; border-radius: 14px; }
          .qty-btn { width: 26px; height: 26px; font-size: 15px; }
        }
      `}</style>

      <div className="paper-bg menu-sans" style={{ paddingBottom: 90 }}>

        {/* HERO */}
        <div className="relative">
          {coverPhoto && (
            <div className="relative w-full overflow-hidden" style={{ height: 120 }}>
              <Image src={coverPhoto} alt={restaurant.name} fill loading="eager" sizes="120vw" className="object-cover" />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.25), rgba(0,0,0,0.05) 50%, #fdf6ec 100%)' }} />
            </div>
          )}
          <div className={`text-center px-4 sm:px-5 ${coverPhoto ? '-mt-8 sm:-mt-10 relative z-10' : 'pt-6 sm:pt-8'} pb-3 sm:pb-4`}>
            <div
              className="mx-auto mb-2 sm:mb-3 w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center ring-4 ring-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, #2d1600, #7a3f1a)' }}
            >
              <span className="text-xl sm:text-2xl font-bold text-white menu-serif">{restaurant.name?.[0] || '?'}</span>
            </div>
            <h1 className="menu-serif font-bold leading-tight" style={{ fontSize: 'clamp(20px, 5vw, 32px)', color: '#513012' }}>
              {restaurant.name}
            </h1>
            {(restaurant.address || restaurant.city) && (
              <p className="text-[10px] sm:text-xs mt-0.5" style={{ color: '#9a7458' }}>
                📍 {[restaurant.address, restaurant.city].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        </div>

        {/* NOTICES: peak hours + QR location binding */}
        <div className="max-w-2xl mx-auto px-3 sm:px-4 mt-3 sm:mt-4" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {restaurant.is_peak_hour && (
            <div
              className="flex items-start gap-2.5 rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-xs font-medium"
              style={{ background: '#fdf3e0', border: '1.5px solid #e8cfa0', color: '#8a5a1f' }}
            >
              <span aria-hidden>🔥</span>
              <span>
                Peak hours{restaurant.peak_hours_summary ? ` (${restaurant.peak_hours_summary})` : ''} — orders may take a little longer.
              </span>
            </div>
          )}
          {!geoStatus.checking && geoStatus.enabled && !geoStatus.inside && (
            <div
              className="flex items-start gap-2.5 rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-xs font-medium"
              style={{ background: '#fdeee8', border: '1.5px solid #e8b7a3', color: '#9a3f1f' }}
            >
              <span aria-hidden>📍</span>
              <span>
                You appear to be outside the restaurant. QR orders can only be placed from inside the venue — please scan the QR code at your table.
              </span>
            </div>
          )}
        </div>

        {/* SEARCH + CATEGORY NAV */}
        <div
          className="sticky top-0 z-20 border-b"
          style={{ background: 'rgba(253,246,236,0.97)', backdropFilter: 'blur(8px)', borderColor: 'rgba(184,147,106,0.25)' }}
        >
          <div className="px-3 sm:px-4 pt-2 sm:pt-3 pb-2 max-w-2xl mx-auto">
            <div className="search-wrap">
              <svg className="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="7" stroke="#b8936a" strokeWidth="2" />
                <path d="M20 20L16.65 16.65" stroke="#b8936a" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for a dish..."
                className="search-input"
              />
              {isSearching && (
                <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Clear search">✕</button>
              )}
            </div>
          </div>

          {!isSearching && categories.length > 0 && (
            <div className="flex gap-1.5 sm:gap-2 px-3 sm:px-4 pb-2 sm:pb-3 overflow-x-auto max-w-2xl mx-auto" style={{ scrollbarWidth: 'none' }}>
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
            <p className="px-3 sm:px-4 pb-2 sm:pb-3 text-[10px] sm:text-xs max-w-2xl mx-auto" style={{ color: '#9a7458' }}>
              {totalSearchResults > 0
                ? `${totalSearchResults} dish${totalSearchResults > 1 ? 'es' : ''} found for "${searchQuery}"`
                : `No dishes found for "${searchQuery}"`}
            </p>
          )}
        </div>

        {recentOrders.length > 0 && (
          <div className="max-w-2xl mx-auto px-3 sm:px-4 pt-4 sm:pt-5">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1.5 sm:mb-2" style={{ color: '#b8936a' }}>
              Track Your Order
            </p>
            <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              {recentOrders.map((o) => (
                <a
                  key={o.id}
                  href={`/track-order/${o.id}${o.tracking_token ? `?token=${o.tracking_token}` : ''}`}
                  className="shrink-0 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-sm"
                  style={{
                    background: '#fffdf8',
                    color: '#513012',
                    border: '1.5px solid rgba(184,147,106,0.35)',
                    textDecoration: 'none',
                  }}
                >
                  <span aria-hidden>📦</span> Order #{o.id}
                  {o.status && (
                    <span
                      className="text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full"
                      style={{ background: '#f0e6d3', color: '#7a4820' }}
                    >
                      {o.status}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="px-3 sm:px-4 md:px-5 py-4 sm:py-5 max-w-2xl mx-auto" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {categories.length === 0 && (
            <div className="text-center py-16 sm:py-20">
              <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">🥗</div>
              <p className="menu-serif italic text-lg sm:text-xl" style={{ color: '#b8936a' }}>No menu items available yet.</p>
            </div>
          )}

          {isSearching && totalSearchResults === 0 && (
            <div className="text-center py-12 sm:py-16">
              <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">🔍</div>
              <p className="menu-serif italic text-base sm:text-lg" style={{ color: '#b8936a' }}>
                Couldn&apos;t find &quot;{searchQuery}&quot; on the menu.
              </p>
              <p className="text-xs sm:text-sm mt-1 sm:mt-2" style={{ color: '#9a7458' }}>Try a different word, or browse by category.</p>
            </div>
          )}

          {visibleCategories.map(({ category, items }) => (
            <div key={category.id} id={`cat-${category.id}`} style={{ scrollMarginTop: 90 }}>
              <div className="text-center mb-2">
                <OrnamentDivider />
                <h2 className="menu-serif font-bold mt-2 mb-1" style={{ fontSize: 17, color: '#513012' }}>
                  {category.name}
                </h2>
                <OrnamentDivider />
              </div>
              <div>
                {items.map((item) => {
                  const existing = cart.find((c) => c.menuItem.id === item.id);
                  return (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      categoryName={category.name}
                      qty={getQty(item.id)}
                      onAdd={() => {
                        if (item.option_groups && item.option_groups.length > 0) {
                          openOptionPicker(item, category.name);
                        } else {
                          addToCart(item, category.name, []);
                        }
                      }}
                      onUpdate={(delta) => {
                        if (existing) updateQty(cartKeyOf(existing), delta);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {hasMoreItems && (
            <div className="text-center py-2">
              <button
                onClick={() => setVisibleCount((c) => c + 50)}
                className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm"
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
            <div className="text-center pt-2 pb-4 sm:pb-6">
              <OrnamentDivider />
              <p className="uppercase tracking-widest font-bold mt-2 sm:mt-3" style={{ color: '#c9a87a', fontSize: 10 }}>
                {restaurant.name} • {restaurant.city}
              </p>
              <OrnamentDivider />
            </div>
          )}
        </div>
      </div>

      <CartBar cart={cart} onOpen={() => setDrawerOpen(true)} />

      {restaurant && token && !drawerOpen && !pickerItem && (
        <WaiterCallFab
          tableLabel={waiterLocation}
          onCall={handleCallWaiter}
          calling={waiterCalling}
          notice={waiterNotice}
          error={waiterError}
          lifted={cart.some((c) => c.quantity > 0)}
          call={waiterCall}
        />
      )}

      {drawerOpen && (
        <OrderDrawer
          cart={cart}
          restaurant={restaurant}
          token={token}
          onClose={() => setDrawerOpen(false)}
          onUpdateQty={updateQty}
          presetTableNumber={locationFromQR}
          initialTableNumber={rememberedLocation}
          onLocationChange={setRememberedLocation}
          isHotel={restaurant.venue_type === 'hotel'}
          cachedCoords={cachedCoordsRef.current}
          onCoordsCached={(coords) => { cachedCoordsRef.current = coords; }}
          onSuccess={(tableNum, orderId, token) => {
            setOrderedTable(tableNum);
            setDrawerOpen(false);
            setOrderSuccess(true);
            setSuccessOrderId(orderId ?? null);
            setSuccessTrackingToken(token ?? null);
            // trackingToken is passed through onSuccess below
            if (restaurant?.id) setRecentOrders(getRecentOrders(restaurant.id));
          }}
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