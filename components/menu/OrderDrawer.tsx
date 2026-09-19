'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  X, Plus, Minus, Trash2, Truck, CheckCircle2, LogIn,
  ArrowRight, ArrowLeft, UtensilsCrossed, CreditCard, MapPin,
  User, Phone, FileText, Loader2,
} from 'lucide-react';
import { getCaptchaToken } from '@/lib/captcha'; // Adjust path as needed
import CaptchaField from '@/components/captcha/CaptchaField';
import { getDeviceId } from '@/lib/device';
import { SelectedOption, lineTotalExVat, orderTotals, lineKeyOf, optionsLabel } from '@/components/menu/menuOptions';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface MenuItem {
  id: string | number;
  name: string;
  description: string;
  price: number;
  price_with_vat?: number;
  vat_percentage?: number;
  image: string | null;
  photo_url?: string | null;
  photos?: { photo_url?: string | null }[];
  category?: string;
  is_veg?: boolean | null;
  option_groups?: { id: number; name: string; is_required?: boolean; allow_multiple?: boolean; options?: { id: number; name: string; price: string; is_default?: boolean }[] }[];
}

interface CartItem { item: MenuItem; quantity: number; options?: SelectedOption[]; }

interface AuthData { access: string; refresh: string; email: string; }

interface OrderDrawerProps {
  cart: CartItem[];
  restaurantId: number;
  auth: AuthData | null;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onSuccess: () => void;
  onAuthChange: (a: AuthData | null) => void;
}

// ── Delivery details persistence ──
const DELIVERY_KEY = 'qr_menu_delivery';
interface DeliveryData { name: string; phone: string; address: string; }
function getDelivery(): DeliveryData | null {
  try { const s = localStorage.getItem(DELIVERY_KEY); return s ? JSON.parse(s) : null; }
  catch { return null; }
}
function saveDelivery(d: DeliveryData) { localStorage.setItem(DELIVERY_KEY, JSON.stringify(d)); }

function getItemImage(item: MenuItem): string | null {
  return item.image || item.photo_url || item.photos?.[0]?.photo_url || null;
}
// Add this helper function after getItemImage
function getErrorMessage(err: any): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  if (err.error) return err.error;
  if (err.non_field_errors) {
    return Array.isArray(err.non_field_errors) 
      ? err.non_field_errors.join('. ') 
      : err.non_field_errors;
  }
  // Field errors
  for (const [key, value] of Object.entries(err)) {
    if (['detail', 'message', 'error', 'non_field_errors'].includes(key)) continue;
    if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
    if (typeof value === 'string') return `${key}: ${value}`;
    if (typeof value === 'object' && value !== null) {
      const nested = getErrorMessage(value);
      if (nested) return nested;
    }
  }
  return 'Something went wrong. Please try again.';
}
export default function OrderDrawer({
  cart, restaurantId, auth, onClose, onUpdateQty, onSuccess, onAuthChange,
}: OrderDrawerProps) {
  const [step, setStep] = useState<'review' | 'delivery'>('review');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+977');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitStep, setSubmitStep] = useState<'idle' | 'registering' | 'logging_in' | 'placing'>('idle');
  const [captchaLoading, setCaptchaLoading] = useState(false);

  const isLoggedIn = !!auth;
  // Prices are VAT-excluded; the total is rounded up once, matching the bill.
  const totals = orderTotals(cart);
  const totalPrice = totals.total;
  const totalItems = cart.reduce((s, c) => s + c.quantity, 0);
  const deliveryReady = name.trim().length > 0 && phone.trim().length > 5 && address.trim().length > 0;
  const loginReady = email.trim().length > 0 && password.length >= 1;
  const registrationReady = email.trim().length > 0 && password.length >= 8 && password === confirmPassword;
  const authReady = authMode === 'login' ? loginReady : registrationReady;
  const canSubmit = cart.length > 0 && deliveryReady && (isLoggedIn || authReady);

  // Load saved delivery + last order details
  useEffect(() => {
    const saved = getDelivery();
    if (saved) {
      if (saved.name) setName(saved.name);
      if (saved.phone && saved.phone !== '+977') setPhone(saved.phone);
      if (saved.address) setAddress(saved.address);
    }
    // Fetch last order for logged-in users
    if (isLoggedIn && auth?.access) {
      fetch(`${BASE_URL}/api/v1/my-orders/?page_size=1`, {
        headers: { Authorization: `Bearer ${auth.access}` },
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (!data) return;
          const orders = data.data ?? data.results ?? [];
          if (orders.length > 0) {
            const last = orders[0];
            if (last.customer_name) setName(last.customer_name);
            if (last.customer_phone) setPhone(last.customer_phone);
            const addrLine = (last.notes || '').split('\n').find((l: string) => l.toLowerCase().startsWith('delivery address:'));
            if (addrLine) setAddress(addrLine.replace(/delivery address:\s*/i, '').trim());
          }
        })
        .catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true); setError('');
    setCaptchaLoading(true); 
    try {
      let currentAuth = auth;

      if (!currentAuth) {
        if (authMode === 'register') {
          setSubmitStep('registering');
          let captchaToken = '';
          try {
            captchaToken = await getCaptchaToken('register');
            console.log('✅ CAPTCHA token obtained for registration');
          } catch (captchaErr) {
            console.error('CAPTCHA error:', captchaErr);
            throw new Error('CAPTCHA verification failed. Please try again.');
          }
          
         const regRes = await fetch(`${BASE_URL}/api/v1/user/register/`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: email.trim(),
    password1: password,
    first_name: name.trim() || email.trim().split('@')[0],
    contact_no: phone.trim() || null,
    captcha_token: captchaToken,
  }),
});
      if (!regRes.ok) {
  const err = await regRes.json().catch(() => ({}));
  // Parse errors more carefully
  let errorMessage = 'Registration failed';
  if (err) {
    // Handle different error formats
    if (err.detail) {
      errorMessage = err.detail;
    } else if (err.non_field_errors) {
      errorMessage = err.non_field_errors.join(', ');
    } else {
      // Extract first error from any field
      const firstKey = Object.keys(err)[0];
      if (firstKey && err[firstKey]) {
        const errorValue = err[firstKey];
        if (Array.isArray(errorValue)) {
          errorMessage = `${firstKey}: ${errorValue.join(', ')}`;
        } else if (typeof errorValue === 'string') {
          errorMessage = errorValue;
        } else {
          errorMessage = JSON.stringify(err);
        }
      }
    }
  }
  throw new Error(errorMessage);
}
 } 
        setSubmitStep('logging_in');
        const loginRes = await fetch(`${BASE_URL}/api/v1/login/`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password, device_id: getDeviceId() }),
        });
        if (!loginRes.ok) { const err = await loginRes.json().catch(() => ({})); throw new Error(err.detail || 'Login failed'); }
        const loginData = await loginRes.json();
        currentAuth = { access: loginData.access, refresh: loginData.refresh, email: email.trim() };
        onAuthChange(currentAuth);
      }
            // ✅ STEP 3: Get CAPTCHA token for order placement
      setSubmitStep('placing');

      // The order endpoint is captcha-protected for anonymous callers. The
      // visible widget in the delivery step owns the "order" action; by the time
      // we get here the caller has signed in (so the server would skip it), but
      // we exchange the token anyway so a lapsed guest session is never refused.
      let orderCaptchaToken = '';
      try {
        orderCaptchaToken = await getCaptchaToken('order');
      } catch (captchaErr) {
        // Authenticated callers do not need it, and a no-provider install must
        // still be able to place the order — never block on this.
        console.warn('Order CAPTCHA unavailable:', captchaErr);
      }

      const orderRes = await fetch(`${BASE_URL}/api/v1/orders/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentAuth!.access}` },
        body: JSON.stringify({
          restaurant: restaurantId,
          customer_name: name.trim() || auth?.email?.split('@')[0] || 'Customer',
          customer_phone: phone.trim() || null,
          customer_email: currentAuth!.email || null,
          notes: [address.trim() ? `Delivery address: ${address.trim()}` : '', notes.trim()].filter(Boolean).join('\n') || null,
          items: cart.map(c => ({
            menu_id: c.item.id,
            quantity: c.quantity,
            ...(c.options && c.options.length > 0 ? { options: c.options } : {}),
          })),
          captcha_token: orderCaptchaToken,
        }),
      });
   if (!orderRes.ok) { 
  const err = await orderRes.json().catch(() => ({})); 
  if (err?.code === 'order_limit_reached') {
    const used = err.used ?? '';
    const limit = err.limit ?? '';
    const reset = err.reset_date ? new Date(err.reset_date).toLocaleDateString('en-NP', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    throw new Error(
      `This restaurant has reached its monthly order limit (${used}/${limit}). Ordering is paused${reset ? ` until ${reset}` : ''} — please try again later.`
    );
  }
  throw new Error(getErrorMessage(err) || `Order failed (${orderRes.status})`); 
}

      saveDelivery({ name: name.trim(), phone: phone.trim(), address: address.trim() });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
      setSubmitStep('idle');
    }
  };

  const handleLogout = () => { onAuthChange(null); };
  const stepLabel = submitStep === 'registering' ? 'Creating account…' : submitStep === 'logging_in' ? 'Logging in…' : submitStep === 'placing' ? 'Placing order…' : '';

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl overflow-hidden flex flex-col"
        style={{ maxHeight: '92vh' }}>
        {/* Drag handle */}
        <div className="flex justify-center pt-3 shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-200" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            {step === 'delivery' && (
              <button onClick={() => setStep('review')} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                <ArrowLeft size={16} className="text-gray-600" />
              </button>
            )}
            <div>
              <h2 className="font-bold text-lg text-gray-900">
                {step === 'review' ? 'Your Order' : 'Delivery Details'}
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {step === 'review' ? `${totalItems} item${totalItems !== 1 ? 's' : ''}` : 'Where should we deliver?'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
            <X size={16} className="text-gray-600" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 px-5 py-3 shrink-0">
          <div className="flex-1 h-1 rounded-full" style={{ background: step === 'review' ? '#513012' : '#22c55e' }} />
          <div className="flex-1 h-1 rounded-full" style={{ background: step === 'delivery' ? '#513012' : '#e5e7eb' }} />
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {step === 'review' ? (
            /* ═══ STEP 1: Review Order ═══ */
            <div className="space-y-4">
              {/* Logged in badge */}
              {isLoggedIn && (
                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-green-50 border border-green-100">
                  <span className="text-xs font-semibold text-green-700 flex items-center gap-1.5">
                    <CheckCircle2 size={13} /> {auth!.email}
                  </span>
                  <button onClick={handleLogout} className="text-xs text-gray-500 underline">Switch</button>
                </div>
              )}

              {/* Cart items */}
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                    <UtensilsCrossed size={24} className="text-gray-300" />
                  </div>
                  <p className="font-semibold text-gray-600">Your cart is empty</p>
                  <p className="text-sm text-gray-400 mt-1">Add some items to get started</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(c => {
                    const img = getItemImage(c.item);
                    const optsLabel = optionsLabel(c.item, c.options || []);
                    return (
                      <div key={lineKeyOf(c.item.id, c.options || [])} className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 border border-gray-100">
                        {/* Image */}
                        {img ? (
                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-200 shrink-0">
                            <Image src={img} alt={c.item.name} width={56} height={56} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center shrink-0">
                            <UtensilsCrossed size={18} className="text-amber-600" />
                          </div>
                        )}

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-gray-900 truncate">{c.item.name}</p>
                          {optsLabel && <p className="text-xs text-gray-500 truncate">{optsLabel}</p>}
                          {c.item.category && <p className="text-xs text-gray-400">{c.item.category}</p>}
                          <p className="text-sm font-bold mt-1" style={{ color: '#513012' }}>
                            Rs. {lineTotalExVat(c.item, c.options || [], c.quantity).toFixed(2)}
                          </p>
                        </div>

                        {/* Quantity controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              const key = lineKeyOf(c.item.id, c.options || []);
                              c.quantity <= 1 ? onUpdateQty(key, -c.quantity) : onUpdateQty(key, -1);
                            }}
                            className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-red-50 hover:border-red-200 hover:text-red-500 transition-colors"
                          >
                            {c.quantity <= 1 ? <Trash2 size={13} /> : <Minus size={13} />}
                          </button>
                          <span className="w-6 text-center text-sm font-bold text-gray-900">{c.quantity}</span>
                          <button
                            onClick={() => onUpdateQty(lineKeyOf(c.item.id, c.options || []), 1)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white transition-colors"
                            style={{ background: '#513012' }}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Totals — VAT-excluded lines, VAT added once, total rounded once */}
              {cart.length > 0 && (
                <div className="py-3 px-1 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">Subtotal (excl. VAT) · {totalItems} items</span>
                    <span className="text-sm font-semibold text-gray-700">Rs. {totals.subtotal.toFixed(2)}</span>
                  </div>
                  {totals.vatPercent > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">VAT {totals.vatPercent}%</span>
                      <span className="text-sm font-semibold text-gray-700">Rs. {totals.vat.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1.5 border-t border-gray-100">
                    <span className="text-sm font-semibold text-gray-500">Total</span>
                    <span className="text-lg font-bold" style={{ color: '#513012' }}>Rs. {totalPrice.toFixed(0)}</span>
                  </div>
                </div>
              )}

              {/* Auth for non-logged-in users */}
              {!isLoggedIn && (
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-3">
                  <p className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <LogIn size={15} className="text-secondary" /> Sign in to continue
                  </p>
                  <div className="flex gap-2">
                    {(['login', 'register'] as const).map(m => (
                      <button key={m} onClick={() => { setAuthMode(m); setError(''); }}
                        className="flex-1 px-3 py-2 rounded-xl text-xs font-semibold transition-all border"
                        style={{
                          background: authMode === m ? '#513012' : 'transparent',
                          color: authMode === m ? '#fff' : '#513012',
                          borderColor: '#513012',
                        }}>
                        {m === 'login' ? 'I have an account' : 'New account'}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {authMode === 'register' && (
                      <input type="text" value={name} onChange={e => setName(e.target.value)}
                        placeholder="Your name (optional)"
                        className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300" />
                    )}
                    <input type="email" value={email} onChange={e => { setEmail(e.target.value); setError(''); }}
                      placeholder="Email *"
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300" />
                    <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError(''); }}
                      placeholder={authMode === 'register' ? 'Password (min 8 chars) *' : 'Password *'}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300" />
                    {authMode === 'register' && (
                      <>
                        <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                          placeholder="Confirm password *"
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 ${
                            confirmPassword && password !== confirmPassword ? 'border-red-400' : 'border-gray-200'
                          }`} />
                        {confirmPassword && password !== confirmPassword && (
                          <p className="text-xs text-red-500">Passwords don&apos;t match</p>
                        )}
                        {/* Registration is the step that needs a CAPTCHA token
                            (`getCaptchaToken('register')` in handleSubmit), so
                            the visible widget sits with the fields it guards. */}
                        <CaptchaField action="register" />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ═══ STEP 2: Delivery Details ═══ */
            <div className="space-y-5">
              {/* Delivery info banner */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-green-50 border border-green-100">
                <CreditCard size={16} className="text-green-600 shrink-0" />
                <p className="text-xs text-green-700 font-medium">Payment on delivery · No advance required</p>
              </div>

              {/* Name + Phone row */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                  <User size={12} className="inline mr-1" /> Full Name
                </label>
                <input type="text" value={name} onChange={e => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                  <Phone size={12} className="inline mr-1" /> Phone Number *
                </label>
                <input type="tel" value={phone} onChange={e => {
                  const v = e.target.value;
                  if (!v.startsWith('+977')) { setPhone('+977'); return; }
                  setPhone(v);
                }} placeholder="+977 98XXXXXXXX"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all" />
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                  <MapPin size={12} className="inline mr-1" /> Delivery Address *
                </label>
                <textarea value={address} onChange={e => { setAddress(e.target.value); setError(''); }}
                  placeholder="Street address, landmark, city"
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all resize-none" />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                  <FileText size={12} className="inline mr-1" /> Special Notes
                </label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  placeholder="Any special instructions? (optional)"
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all resize-none" />
              </div>

              {/* Visible Turnstile widget for the order submit (action "order") —
                  matches `getCaptchaToken('order')` in handleSubmit. */}
              <div className="flex justify-center">
                <CaptchaField action="order" />
              </div>
            </div>
          )}
        </div>

        {/* Sticky bottom bar */}
        {cart.length > 0 && (
          <div className="shrink-0 border-t border-gray-100 px-5 py-4 bg-white">
{error && (
  <div className="mb-4 animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3.5 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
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
            {step === 'review' ? (
              <button
                onClick={() => {
                  if (!isLoggedIn && !authReady) return; // must sign in first
                  setStep('delivery');
                }}
                disabled={!isLoggedIn && !authReady}
                className="w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
                style={{
                  background: (!isLoggedIn && !authReady) ? '#e5e7eb' : '#513012',
                  color: (!isLoggedIn && !authReady) ? '#9ca3af' : '#fff',
                  cursor: (!isLoggedIn && !authReady) ? 'not-allowed' : 'pointer',
                }}
              >
                Continue to Delivery
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting || !canSubmit}
                className="w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
                style={{
                  background: submitting || !canSubmit ? '#e5e7eb' : 'linear-gradient(135deg, #f59e0b, #f97316)',
                  color: submitting || !canSubmit ? '#9ca3af' : '#fff',
                  cursor: !canSubmit ? 'not-allowed' : 'pointer',
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {stepLabel}
                  </>
                ) : (
                  <>
                    Place Order · Rs. {totalPrice.toFixed(0)}
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
