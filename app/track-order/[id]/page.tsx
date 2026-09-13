'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { getCaptchaToken, clearCaptchaSession } from '@/lib/captcha';
import { getCustomerDetails, getMenuUrl } from '@/lib/orderTracking';
import { resolveGoSSEBase } from '@/lib/sse';
import OrderCountdown from '@/components/workspace/OrderCountdown';

const API = process.env.NEXT_PUBLIC_API_URL;
const BASE_URL = API || '';

interface TrackOrderItem {
  id: number;
  menu_name?: string;
  name?: string;
  quantity: number;
  subtotal: string;
  batch_id?: number;
  batch_status?: string;
}

interface TrackBatch {
  batch_id: number;
  batch_status: string;
  batch_status_display?: string;
  items: { id: number; name: string; quantity: number; subtotal: string }[];
}

interface TrackOrder {
  id: number;
  status: string;
  status_display?: string;
  total_price?: string;
  items?: TrackOrderItem[];
  batches?: TrackBatch[];
  table_number?: string | number | null;
  room_number?: string | null;
  venue_type?: string;
  restaurant?: number | { id?: number };
  restaurant_name?: string;
  session_id?: string;
  user_id?: number;
  created_on?: string;
  customer_name?: string;
  // Prep-time countdown + customer cancellation
  prep_time_minutes?: number | null;
  estimated_ready_at?: string | null;
  ready_at?: string | null;
  seconds_remaining?: number | null;
  server_now?: string | null;
  can_cancel?: boolean;
  can_cancel_reason?: string;
}

const STATUS_STEPS: { key: string; label: string; emoji: string }[] = [
  { key: 'pending', label: 'Pending', emoji: '📝' },
  { key: 'confirmed', label: 'Confirmed', emoji: '✅' },
  { key: 'preparing', label: 'Preparing', emoji: '👨‍🍳' },
  { key: 'ready', label: 'Ready', emoji: '🍽️' },
  { key: 'delivered', label: 'Delivered', emoji: '🎉' },
];

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function getItemName(item: TrackOrderItem): string {
  return item.menu_name || item.name || `Item #${item.id}`;
}

export default function TrackOrderPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const orderId = Number(id);
  const trackingToken = searchParams.get('token') || '';

  const [order, setOrder] = useState<TrackOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewName, setReviewName] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [menuUrl, setMenuUrl] = useState('');
  const [elapsed, setElapsed] = useState('');
  const [pulseBatch, setPulseBatch] = useState<number | null>(null);
  const [pulseMain, setPulseMain] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [callingWaiter, setCallingWaiter] = useState(false);
  const [waiterNotice, setWaiterNotice] = useState('');
  const prevStatusRef = useRef<string>('');

  const esRef = useRef<EventSource | null>(null);
  // True while the SSE stream is actually open. When BOTH the Go and Django
  // streams are down, EventSource keeps retrying silently and the page would
  // freeze — this flag drives a slow REST polling fallback instead.
  const connectedRef = useRef(false);

  const fetchStatus = useCallback(async (trackingToken?: string) => {
    if (!orderId) return;
    try {
      const url = new URL(`${API}/api/v1/orders/${orderId}/`);
      if (trackingToken) url.searchParams.set('token', trackingToken);
      const res = await fetch(url.toString(), { cache: 'no-store' });
      if (res.ok) {
        const data: TrackOrder = await res.json();
        setOrder(data);
        setError('');
      } else if (res.status === 404) {
        setError('Order not found. It may have been placed from a different device.');
      } else {
        setError(`Could not load order (${res.status}). Retrying…`);
      }
    } catch {
      // transient network error — next poll tick retries
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  // Customer cancellation for anonymous QR orders — the signed tracking token
  // in the URL proves ownership.
  const handleCancel = useCallback(async () => {
    if (!trackingToken) {
      setCancelError('Please use the tracking link from your order confirmation to cancel.');
      return;
    }
    if (typeof window !== 'undefined' && !window.confirm('Cancel this order? This cannot be undone.')) {
      return;
    }
    setCancelling(true);
    setCancelError('');
    try {
      const res = await fetch(`${API}/api/v1/orders/${orderId}/cancel/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: trackingToken, reason: 'Cancelled by customer' }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || data?.detail || 'Could not cancel this order.');
      }
      await fetchStatus(trackingToken);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Could not cancel this order.');
    } finally {
      setCancelling(false);
    }
  }, [API, fetchStatus, orderId, trackingToken]);

  // "Call a waiter" — dine-in guests can summon staff to their table/room.
  const handleCallWaiter = useCallback(async () => {
    if (!trackingToken) {
      setWaiterNotice('Please use the tracking link from your order confirmation.');
      return;
    }
    setCallingWaiter(true);
    setWaiterNotice('');
    try {
      const res = await fetch(`${API}/api/v1/orders/${orderId}/call-waiter/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: trackingToken }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || data?.detail || 'Could not call a waiter.');
      }
      setWaiterNotice(data?.detail || 'A waiter is on the way.');
      window.setTimeout(() => setWaiterNotice(''), 10000);
    } catch (err) {
      setWaiterNotice(err instanceof Error ? err.message : 'Could not call a waiter.');
    } finally {
      setCallingWaiter(false);
    }
  }, [API, orderId, trackingToken]);

  // Initial fetch on mount — SSE handles real-time updates after that.
  useEffect(() => {
    fetchStatus(trackingToken);
  }, [fetchStatus, trackingToken]);

  // Slow polling fallback: if the SSE stream is down (both Go and Django
  // failed), keep the order page fresh instead of freezing silently.
  useEffect(() => {
    const id = window.setInterval(() => {
      // Only poll when the SSE stream is down AND the tab is visible.
      if (document.visibilityState === 'visible' && !connectedRef.current) {
        fetchStatus(trackingToken);
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [fetchStatus, trackingToken]);

  // Connect to Go SSE server for real-time order status updates.
  // Anonymous orders use session_id, logged-in orders use a JWT token.
  useEffect(() => {
    if (!orderId) return;
    const sessionId = order?.session_id;
    const accessToken = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!sessionId && !accessToken) {
      // No way to identify the client for SSE — skip
      return;
    }

    const goSSEBase = resolveGoSSEBase(BASE_URL || '');
    let goSSEUrl: string;
    let djangoSSEUrl: string;
    if (sessionId) {
      goSSEUrl = `${goSSEBase}/sse?session_id=${encodeURIComponent(sessionId)}`;
      djangoSSEUrl = `${BASE_URL}/api/v1/notifications/notifications/stream/?session_id=${encodeURIComponent(sessionId)}`;
    } else if (accessToken) {
      goSSEUrl = `${goSSEBase}/sse?token=${encodeURIComponent(accessToken)}`;
      djangoSSEUrl = `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${encodeURIComponent(accessToken)}`;
    } else {
      return;
    }

    let disposed = false;
    let failCount = 0;
    let activeUrl = goSSEUrl;
    let es: EventSource | null = null;

    const closeEs = () => {
      if (es) {
        es.close();
        es = null;
      }
    };

    const connectSSE = (url: string) => {
      if (disposed) return;
      closeEs();
      activeUrl = url;

      const source = new EventSource(url);
      es = source;
      esRef.current = source;

      source.onopen = () => {
        // Reset fail counter on successful connection
        failCount = 0;
        connectedRef.current = true;
      };

      source.onmessage = (e) => {
        try {
          const payload = JSON.parse(e.data);
          setOrder((prev) => {
            if (!prev) return prev;
            // Detect status change for pulse animation
            if (payload.status && payload.status !== prev.status) {
              setPulseMain(true);
              setTimeout(() => setPulseMain(false), 1500);
            }
            if (payload.batches) {
              const prevMap = new Map((prev.batches ?? []).map(b => [b.batch_id, b.batch_status]));
              for (const b of payload.batches) {
                if (prevMap.get(b.batch_id) && prevMap.get(b.batch_id) !== b.batch_status) {
                  setPulseBatch(b.batch_id);
                  setTimeout(() => setPulseBatch(null), 1500);
                }
              }
            }
            return { ...prev, ...payload };
          });
        } catch {
          // ignore malformed data
        }
      };

      source.addEventListener('order_updated', () => {
        // Re-fetch full order data to get complete batches from the serializer.
        // The SSE payload may not include all fields the UI needs.
        if (!disposed) fetchStatus(trackingToken);
      });

      // NOTE: EventSource auto-reconnects on its own. We only intercept
      // to switch from Go → Django after multiple consecutive failures.
      source.onerror = () => {
        if (disposed) return;
        connectedRef.current = false;
        // EventSource is already attempting to reconnect — do NOT close it.
        // Track consecutive failures to decide when to switch servers.
        failCount++;
        if (failCount >= 3 && activeUrl === goSSEUrl) {
          // Go SSE failed 3+ times — switch to Django SSE
          closeEs();
          connectSSE(djangoSSEUrl);
        }
        // Otherwise let EventSource auto-reconnect naturally.
      };
    };

    connectSSE(goSSEUrl);

    return () => {
      disposed = true;
      closeEs();
    };
  }, [orderId, order?.session_id]);

  useEffect(() => {
    setReviewName(getCustomerDetails().name);
  }, []);

  // Fetch active menu token when order loads so "Order More" can link to the menu
  useEffect(() => {
    if (!order?.restaurant) return;
    const restaurantId = typeof order.restaurant === 'number' ? order.restaurant : order.restaurant?.id;
    if (!restaurantId) return;
    // The QR menu URL this device used to place the order is the most reliable
    // fallback — the backend only stores menu_url for QR codes generated after
    // the field was added, so older tokens return no URL at all.
    const cached = getMenuUrl(restaurantId);
    fetch(`${API}/api/v1/qr-menu/active_token/?restaurant_id=${restaurantId}&order_id=${orderId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        // Prefer the backend URL (authoritative, includes the order's table);
        // fall back to the URL this device used to open the menu.
        setMenuUrl(data?.menu_url || cached || '');
        // NOTE: data.token is the hashed token and cannot be used in URLs.
      })
      .catch(() => { if (cached) setMenuUrl(cached); });
  }, [order?.restaurant, API, orderId]);

  const isHotel = order?.venue_type === 'hotel';
  const locationLabel = isHotel ? 'Room' : 'Table';
  const locationValue = isHotel ? order?.room_number : order?.table_number;
  const status = order?.status ?? '';
  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.key === status);
  const isCancelled = status === 'cancelled';

  // Elapsed time counter
  useEffect(() => {
    const createdAt = order?.created_on;
    if (!createdAt) return;
    const update = () => {
      const diff = Date.now() - new Date(createdAt).getTime();
      const mins = Math.floor(diff / 60000);
      if (mins < 1) setElapsed('just now');
      else if (mins < 60) setElapsed(`${mins} min ago`);
      else {
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        setElapsed(`${hrs}h ${rem}m ago`);
      }
    };
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, [order?.created_on]);
  const restaurantId =
    typeof order?.restaurant === 'number'
      ? order.restaurant
      : (order?.restaurant as { id?: number } | undefined)?.id;

  const submitReview = async () => {
    if (!order || !restaurantId) {
      setReviewError('Restaurant not available for review.');
      return;
    }
    if (rating === 0) {
      setReviewError('Please select a star rating.');
      return;
    }
    if (!reviewText.trim()) {
      setReviewError('Please write a short review.');
      return;
    }
    setSubmittingReview(true);
    setReviewError('');
    try {
      const doPost = (cap: string) =>
        fetch(`${API}/api/v1/restaurant-reviews/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Captcha-Token': cap },
          body: JSON.stringify({
            restaurant: restaurantId,
            rating,
            review: `${reviewName.trim() ? `[${reviewName.trim()}] ` : '[Anonymous] '}${reviewText.trim()}`,
            is_published: true,
          }),
        });

      let res = await doPost(await getCaptchaToken('review_submit'));
      if (res.status === 403) {
        clearCaptchaSession();
        res = await doPost(await getCaptchaToken('review_submit'));
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.detail ?? 'Failed to submit review. Please try again.');
      }
      setReviewSubmitted(true);
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <>
    <style>{`
      @keyframes statusPulse {
        0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(81,48,18,0.4); }
        50% { transform: scale(1.05); box-shadow: 0 0 0 8px rgba(81,48,18,0); }
        100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(81,48,18,0); }
      }
      .pulse-badge { animation: statusPulse 0.6s ease-in-out 2; }
      .batch-active-glow { box-shadow: 0 0 0 2px rgba(81,48,18,0.25), 0 2px 12px rgba(81,48,18,0.10); }
      .batch-chip-scroll { scrollbar-width: none; -ms-overflow-style: none; }
      .batch-chip-scroll::-webkit-scrollbar { display: none; }
    `}</style>
    <div
      className="min-h-screen flex flex-col items-center px-3 sm:px-4 py-16 sm:py-18 md:py-20"
      style={{ background: '#fdf6ec', fontFamily: 'Lato, sans-serif' }}
    >
      <div className="w-full max-w-5xl">
        <Link
          href="/"
          className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-4 sm:mb-6 inline-block hover:opacity-70 transition"
          style={{ color: '#b8936a', textDecoration: 'none' }}
        >
          ← Back to Yummy Nepal
        </Link>

        <h1
          className="font-bold text-2xl sm:text-3xl mb-1"
          style={{ color: '#513012', fontFamily: 'Playfair Display, serif' }}
        >
          Track Your Order
        </h1>
        {order && (
          <p className="text-xs sm:text-sm mb-4 sm:mb-6" style={{ color: '#9a7458' }}>
            Order #{order.id}
            {order.restaurant_name ? ` · ${order.restaurant_name}` : ''}
            {elapsed && <span className="ml-2 opacity-70">· Placed {elapsed}</span>}
          </p>
        )}

        {loading && !order && (
          <div className="py-12 sm:py-16 text-center text-xs sm:text-sm" style={{ color: '#9a7458' }}>
            <div className="inline-block animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-2 border-[#513012] border-t-transparent mb-3"></div>
            <p>Loading your order…</p>
          </div>
        )}

        {error && !order && (
          <div
            className="py-8 sm:py-10 px-4 sm:px-6 rounded-2xl text-center text-xs sm:text-sm"
            style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)' }}
          >
            <div className="text-3xl sm:text-4xl mb-2 sm:mb-3">😕</div>
            <p style={{ color: '#513012' }}>{error}</p>
          </div>
        )}

        {order && (
          <div className="space-y-4 sm:space-y-6">
            {/* Two Column Layout on Desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Status Card - Left Column */}
              <div
                className="rounded-2xl p-4 sm:p-6"
                style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}
              >
                <div className="flex items-center justify-between mb-4 sm:mb-5">
                  <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest" style={{ color: '#b8936a' }}>
                    {order.batches && order.batches.length > 1 ? 'Order Batches' : 'Status'}
                  </p>
                  <span
                    className={`text-[10px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full ${pulseMain ? 'pulse-badge' : ''}`}
                    style={{
                      background: isCancelled ? '#fee2e2' : '#d1fae5',
                      color: isCancelled ? '#991b1b' : '#065f46',
                    }}
                  >
                    {STATUS_LABEL[status] ?? status}
                  </span>
                </div>

                {!isCancelled && (order.estimated_ready_at || status === 'preparing') && (
                  <div
                    className="mb-4 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3"
                    style={{ background: '#f0e6d3', border: '1px solid rgba(184,147,106,0.35)' }}
                  >
                    <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest" style={{ color: '#b8936a' }}>
                      Kitchen ETA
                    </span>
                    <OrderCountdown
                      status={order.status}
                      estimatedReadyAt={order.estimated_ready_at}
                      secondsRemaining={order.seconds_remaining}
                      serverNow={order.server_now}
                      readyAt={order.ready_at}
                    />
                  </div>
                )}

                {isCancelled ? (
                  <p className="text-xs sm:text-sm" style={{ color: '#991b1b' }}>
                    This order was cancelled.
                  </p>
                ) : order.batches && order.batches.length > 1 ? (
                  /* ── Per-batch status display ── */
                  <>
                    {/* Mobile: compact horizontal batch chips */}
                    <div className="sm:hidden">
                      <div className="flex gap-2 overflow-x-auto batch-chip-scroll pb-2">
                        {order.batches.map((batch) => {
                          const isActive = batch.batch_status !== 'delivered' && batch.batch_status !== 'cancelled';
                          return (
                            <button
                              key={batch.batch_id}
                              className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-left ${isActive ? 'batch-active-glow' : ''} ${pulseBatch === batch.batch_id ? 'pulse-badge' : ''}`}
                              style={{ background: isActive ? '#f0e6d3' : '#f9f5ef', border: `1.5px solid ${isActive ? '#b8936a' : 'rgba(184,147,106,0.2)'}` }}
                            >
                              <span className="text-[10px] font-bold" style={{ color: '#513012' }}>
                                B{batch.batch_id}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                                style={{
                                  background: batch.batch_status === 'delivered' ? '#d1fae5' : batch.batch_status === 'cancelled' ? '#fee2e2' : '#fef3c7',
                                  color: batch.batch_status === 'delivered' ? '#065f46' : batch.batch_status === 'cancelled' ? '#991b1b' : '#92400e',
                                }}
                              >
                                {STATUS_LABEL[batch.batch_status] ?? batch.batch_status}
                              </span>
                              <span className="text-[9px]" style={{ color: '#9a7458' }}>
                                {batch.items.length} item{batch.items.length !== 1 ? 's' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {/* Expanded details for the active batch */}
                      {order.batches.map((batch) => {
                        const isActive = batch.batch_status !== 'delivered' && batch.batch_status !== 'cancelled';
                        if (!isActive) return null;
                        const batchStepIdx = STATUS_STEPS.findIndex((s) => s.key === batch.batch_status);
                        return (
                          <div key={`detail-${batch.batch_id}`} className="mt-2 rounded-xl p-3" style={{ background: '#f9f5ef', border: '1px solid rgba(184,147,106,0.2)' }}>
                            <div className="flex gap-1.5 mb-2 flex-wrap">
                              {batch.items.map((bi) => (
                                <span key={bi.id} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: '#e8d5be', color: '#513012' }}>
                                  {bi.name} ×{bi.quantity}
                                </span>
                              ))}
                            </div>
                            <div className="flex items-center gap-1">
                              {STATUS_STEPS.map((step, i) => {
                                const reached = batchStepIdx >= i;
                                return (
                                  <div key={step.key} className="flex items-center gap-0.5">
                                    <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px]" style={{ background: reached ? '#513012' : '#e8d5be', color: reached ? '#fdf6ec' : '#b8a082' }}>
                                      {step.emoji}
                                    </div>
                                    {i < STATUS_STEPS.length - 1 && (
                                      <div className="w-3 h-0.5" style={{ background: batchStepIdx > i ? '#513012' : '#e8d5be' }} />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop: full batch cards */}
                    <div className="hidden sm:block space-y-4">
                      {order.batches.map((batch) => {
                        const batchStepIdx = STATUS_STEPS.findIndex((s) => s.key === batch.batch_status);
                        return (
                          <div key={batch.batch_id} className={`rounded-xl p-3 sm:p-4 ${batch.batch_status !== 'delivered' && batch.batch_status !== 'cancelled' ? 'batch-active-glow' : ''} ${pulseBatch === batch.batch_id ? 'pulse-badge' : ''}`} style={{ background: '#f9f5ef', border: '1px solid rgba(184,147,106,0.2)' }}>
                            <div className="flex items-center justify-between mb-2 sm:mb-3">
                              <p className="text-[10px] sm:text-xs font-bold" style={{ color: '#513012' }}>
                                Batch {batch.batch_id} — {batch.items.length} item{batch.items.length !== 1 ? 's' : ''}
                              </p>
                              <span
                                className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                  background: batch.batch_status === 'delivered' ? '#d1fae5' : batch.batch_status === 'cancelled' ? '#fee2e2' : '#fef3c7',
                                  color: batch.batch_status === 'delivered' ? '#065f46' : batch.batch_status === 'cancelled' ? '#991b1b' : '#92400e',
                                }}
                              >
                                {STATUS_LABEL[batch.batch_status] ?? batch.batch_status}
                              </span>
                            </div>
                            <div className="flex gap-1.5 sm:gap-2 mb-2">
                              {batch.items.map((bi) => (
                                <span key={bi.id} className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: '#e8d5be', color: '#513012' }}>
                                  {bi.name} ×{bi.quantity}
                                </span>
                              ))}
                            </div>
                            <div className="flex items-center gap-1">
                              {STATUS_STEPS.map((step, i) => {
                                const reached = batchStepIdx >= i;
                                return (
                                  <div key={step.key} className="flex items-center gap-0.5">
                                    <div
                                      className="w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[8px] sm:text-[10px]"
                                      style={{ background: reached ? '#513012' : '#e8d5be', color: reached ? '#fdf6ec' : '#b8a082' }}
                                    >
                                      {step.emoji}
                                    </div>
                                    {i < STATUS_STEPS.length - 1 && (
                                      <div className="w-3 sm:w-4 h-0.5" style={{ background: batchStepIdx > i ? '#513012' : '#e8d5be' }} />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  /* ── Single status stepper (original) ── */
                  <div className="space-y-0">
                    {STATUS_STEPS.map((step, i) => {
                      const reached = currentStepIndex >= i;
                      const isLast = i === STATUS_STEPS.length - 1;
                      return (
                        <div key={step.key} className="flex gap-2 sm:gap-3">
                          <div className="flex flex-col items-center">
                            <div
                              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm shrink-0"
                              style={{
                                background: reached ? '#513012' : '#f0e6d3',
                                color: reached ? '#fdf6ec' : '#b8a082',
                              }}
                            >
                              {step.emoji}
                            </div>
                            {!isLast && (
                              <div
                                className="w-0.5 flex-1 min-h-5 sm:min-h-6"
                                style={{ background: currentStepIndex > i ? '#513012' : '#e8d5be' }}
                              />
                            )}
                          </div>
                          <div className="pb-4 sm:pb-5 pt-1">
                            <p
                              className="text-xs sm:text-sm font-semibold"
                              style={{ color: reached ? '#513012' : '#b8a082' }}
                            >
                              {step.label}
                            </p>
                            {currentStepIndex === i && (
                              <p className="text-[10px] sm:text-xs mt-0.5" style={{ color: '#b8936a' }}>
                                {status === 'pending'
                                  ? 'Order received — waiting for confirmation'
                                  : status === 'confirmed'
                                    ? 'Kitchen is on it! Usually ready in ~10 min 👨\u200d🍳'
                                    : status === 'preparing'
                                      ? 'Hang tight, your food is being prepared! 🍳'
                                      : status === 'ready'
                                        ? 'Your order is ready — enjoy! 🎉'
                                        : status === 'delivered'
                                          ? 'Order delivered. Thank you!'
                                          : 'Current status'}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}


              </div>

              {/* Items Card - Right Column */}
              <div
                className="rounded-2xl p-4 sm:p-6"
                style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)' }}
              >
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-3 sm:mb-4" style={{ color: '#b8936a' }}>
                  {order.items?.length ?? 0} Item{(order.items?.length ?? 0) !== 1 ? 's' : ''}
                </p>
                <div className="space-y-2 sm:space-y-2.5">
                  {(order.items ?? []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 sm:gap-3">
                      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        <span
                          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0"
                          style={{ background: '#f0e6d3', color: '#513012' }}
                        >
                          {item.quantity}
                        </span>
                        <span className="text-xs sm:text-sm text-gray-700 truncate">{getItemName(item)}</span>
                      </div>
                      <span className="text-xs sm:text-sm font-semibold shrink-0" style={{ color: '#513012' }}>
                        Rs. {parseFloat(item.subtotal || '0').toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
                <div
                  className="flex justify-between items-center mt-3 sm:mt-4 pt-2.5 sm:pt-3"
                  style={{ borderTop: '1px dashed rgba(184,147,106,0.35)' }}
                >
                  <span className="text-xs sm:text-sm font-bold text-gray-800">Total</span>
                  <span className="text-sm sm:text-base font-bold" style={{ color: '#513012' }}>
                    Rs. {parseFloat(order.total_price || '0').toFixed(0)}
                  </span>
                </div>
                {locationValue != null && (
                  <div
                    className="mt-3 sm:mt-4 inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[10px] sm:text-sm font-bold"
                    style={{ background: '#f0e6d3', color: '#7a4820' }}
                  >
                    {isHotel ? '🏨' : '🍽️'} {locationLabel} {locationValue}
                  </div>
                )}
              </div>
            </div>

            {/* Call a waiter (dine-in only) */}
            {!isCancelled && status !== 'delivered' && (order.table_number || order.room_number) && (
              <div
                className="rounded-2xl p-4 sm:p-5"
                style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)' }}
              >
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1" style={{ color: '#b8936a' }}>
                  Need something?
                </p>
                <p className="text-xs sm:text-sm mb-3" style={{ color: '#513012' }}>
                  Call a waiter to your {order.room_number && !order.table_number ? 'room' : 'table'} for anything you need.
                </p>
                {waiterNotice && (
                  <p className="text-xs sm:text-sm mb-2" style={{ color: '#15803d' }}>{waiterNotice}</p>
                )}
                <button
                  type="button"
                  onClick={handleCallWaiter}
                  disabled={callingWaiter}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-50"
                  style={{ background: '#513012', color: '#fff' }}
                >
                  {callingWaiter ? 'Calling…' : '🔔 Call a Waiter'}
                </button>
              </div>
            )}

            {/* Customer cancellation */}
            {order.can_cancel && (
              <div
                className="rounded-2xl p-4 sm:p-5"
                style={{ background: '#fff5f5', border: '1px solid rgba(220,38,38,0.25)' }}
              >
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1" style={{ color: '#b91c1c' }}>
                  Changed your mind?
                </p>
                <p className="text-xs sm:text-sm mb-3" style={{ color: '#7f1d1d' }}>
                  You can cancel until the kitchen starts preparing your order.
                </p>
                {cancelError && (
                  <p className="text-xs mb-2" style={{ color: '#b91c1c' }}>{cancelError}</p>
                )}
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-50"
                  style={{ background: '#b91c1c', color: '#fff' }}
                >
                  {cancelling ? 'Cancelling…' : '✕ Cancel Order'}
                </button>
              </div>
            )}
            {!order.can_cancel && order.can_cancel_reason && status !== 'delivered' && !isCancelled && (
              <p className="text-[11px] px-1" style={{ color: '#9a7458' }}>{order.can_cancel_reason}</p>
            )}

            {/* Review Section - Full Width */}
            {status === 'delivered' && !reviewSubmitted && (
              <div
                className="rounded-2xl p-4 sm:p-6"
                style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)' }}
              >
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1" style={{ color: '#b8936a' }}>
                  Enjoyed your meal?
                </p>
                <p className="text-xs sm:text-sm mb-3 sm:mb-4" style={{ color: '#513012' }}>
                  Rate your experience at {order.restaurant_name || 'this restaurant'}.
                </p>

                <div className="flex gap-1 mb-3 sm:mb-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="text-xl sm:text-2xl leading-none transition-transform hover:scale-110"
                      style={{ color: star <= rating ? '#FFB703' : '#e5e7eb', background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <input
                    id="review-name"
                    name="review_name"
                    type="text"
                    value={reviewName}
                    onChange={(e) => setReviewName(e.target.value)}
                    placeholder="Your name (optional)"
                    className="w-full px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none"
                    style={inputStyle}
                  />
                  <div className="sm:col-span-2">
                    <textarea
                      id="review-text"
                      name="review_text"
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="Tell others about your experience…"
                      rows={3}
                      className="w-full px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none resize-none"
                      style={inputStyle}
                    />
                  </div>
                </div>

                {reviewError && (
                  <p className="text-[10px] sm:text-xs mt-2" style={{ color: '#c0392b' }}>{reviewError}</p>
                )}

                <button
                  onClick={submitReview}
                  disabled={submittingReview}
                  className="mt-3 sm:mt-4 w-full py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm"
                  style={{
                    background: '#513012',
                    color: '#fdf6ec',
                    border: 'none',
                    cursor: submittingReview ? 'not-allowed' : 'pointer',
                    opacity: submittingReview ? 0.7 : 1,
                  }}
                >
                  {submittingReview ? 'Submitting…' : 'Submit Review'}
                </button>
              </div>
            )}

            {reviewSubmitted && (
              <div
                className="rounded-2xl p-4 sm:p-6 text-center"
                style={{ background: '#f0faf4', border: '1px solid rgba(34,197,94,0.3)' }}
              >
                <div className="text-3xl sm:text-4xl mb-2">✅</div>
                <p className="text-xs sm:text-sm font-bold" style={{ color: '#065f46' }}>
                  Thank you for your review!
                </p>
              </div>
            )}

            {/* Order More + Back */}
            {order.restaurant_name && order.status !== 'cancelled' && (
              <div className="flex gap-2">
                {menuUrl ? (
                  <a
                    href={menuUrl}
                    className="flex-1 text-center py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold hover:opacity-80 transition"
                    style={{ background: '#513012', color: '#fdf6ec', textDecoration: 'none' }}
                  >
                    🛒 Order More Items
                  </a>
                ) : (
                  <Link
                    href="/"
                    className="flex-1 text-center py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold hover:opacity-80 transition"
                    style={{ background: '#513012', color: '#fdf6ec', textDecoration: 'none' }}
                  >
                    🛒 Order More Items
                  </Link>
                )}
                <Link
                  href="/"
                  className="flex-1 text-center py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold hover:opacity-80 transition"
                  style={{ background: '#f0e6d3', color: '#7a4820', textDecoration: 'none' }}
                >
                  Back to Home
                </Link>
              </div>
            )}
            {order.restaurant_name && order.status === 'cancelled' && (
              <Link
                href="/"
                className="block text-center py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold hover:opacity-80 transition"
                style={{ background: '#f0e6d3', color: '#7a4820', textDecoration: 'none' }}
              >
                Back to Yummy Nepal
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
    </>
  );
}

const inputStyle: React.CSSProperties = {
  background: '#fdf6ec',
  border: '1px solid rgba(184,147,106,0.35)',
  color: '#513012',
  fontFamily: 'Lato, sans-serif',
  fontSize: 'inherit',
};