'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { apiFetch } from '@/lib/api';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import {
  Clock, ChevronDown, ChevronUp,
  Phone, Mail, FileText, User, RefreshCw, UtensilsCrossed, Truck, ShoppingBag, Star,
  Search, Filter, ArrowUpDown
} from 'lucide-react';
import OrderReviewModal from '@/components/restaurant-admin/OrderReviewModal';
import OrderCountdown from '@/components/workspace/OrderCountdown';
import { callWaiterAsCustomer, cancelMyOrder } from '@/lib/orderWorkflow';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';
import Swal from 'sweetalert2';
interface MenuPhoto {
  id: number;
  photo_url: string;
}

interface MenuItem {
  id: number;
  name: string;
  description?: string;
  price: string;
  photos?: MenuPhoto[];
  seo?: { title?: string; description?: string };
}

interface OrderItem {
  id: number;
  menu: MenuItem | null;
  menu_name?: string;
  quantity: number;
  price_at_order: string;
  subtotal: string;
  notes?: string;
  custom_name?: string;
  display_name?: string;
  name?: string;
}

interface Order {
  id: number;
  restaurant?: number;
  restaurant_name?: string;
  table_number: string | number | null;
  room_number: string | null;
  venue_type: 'restaurant' | 'hotel';
  location_type: 'table' | 'room';
  status: string;
  status_display: string;
  total_price: string;
  items: OrderItem[];
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  notes: string;
  created_on: string;
  updated_on: string;
  // Prep-time countdown + customer cancellation
  prep_time_minutes?: number | null;
  estimated_ready_at?: string | null;
  ready_at?: string | null;
  seconds_remaining?: number | null;
  server_now?: string | null;
  can_cancel?: boolean;
  can_cancel_reason?: string;
  can_call_waiter?: boolean;
  can_call_waiter_reason?: string;
}

const STATUS_CONFIG: Record<string, { bg: string; color: string; icon: string; label: string }> = {
  pending:   { bg: '#fef3e2', color: '#b45309', icon: '⏳', label: 'Pending' },
  confirmed: { bg: '#eff6ff', color: '#1d4ed8', icon: '✅', label: 'Confirmed' },
  preparing: { bg: '#fdf4ff', color: '#7e22ce', icon: '👨‍🍳', label: 'Preparing' },
  ready:     { bg: '#f0fdf4', color: '#15803d', icon: '🎉', label: 'Ready' },
  delivered: { bg: '#f0faf4', color: '#16a34a', icon: '📦', label: 'Delivered' },
  cancelled: { bg: '#fef2f2', color: '#dc2626', icon: '❌', label: 'Cancelled' },
  abandoned: { bg: '#f3f4f6', color: '#6b7280', icon: '🕒', label: 'Closed' },
};

const STATUS_FILTERS = [
  { value: '',          label: 'All Orders', count: null },
  { value: 'pending',   label: 'Pending', count: null },
  { value: 'confirmed', label: 'Confirmed', count: null },
  { value: 'preparing', label: 'Preparing', count: null },
  { value: 'ready',     label: 'Ready', count: null },
  { value: 'delivered', label: 'Delivered', count: null },
  { value: 'cancelled', label: 'Cancelled', count: null },
];

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function getItemName(item: OrderItem): string {
  if (item.display_name) return item.display_name;
  if (item.custom_name) return item.custom_name;
  if (item.menu?.name) return item.menu.name;
  if (item.menu_name) return item.menu_name;
  if (item.name) return item.name;
  return `Item #${item.id}`;
}

// Helper: get status emoji
function getStatusEmoji(status: string): string {
  const s = status?.toLowerCase();
  if (s === 'pending') return '⏳';
  if (s === 'confirmed') return '✅';
  if (s === 'preparing') return '👨‍🍳';
  if (s === 'ready') return '🎉';
  if (s === 'delivered') return '📦';
  if (s === 'cancelled') return '❌';
  return '📋';
}

function OrderCard({ order, onCancelled }: { order: Order; onCancelled?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [menuUrl, setMenuUrl] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [callingWaiter, setCallingWaiter] = useState(false);
  const [waiterNotice, setWaiterNotice] = useState('');

  const handleCallWaiter = async () => {
    setCallingWaiter(true);
    setCancelError('');
    setWaiterNotice('');
    try {
      const res = await callWaiterAsCustomer(order.id);
      setWaiterNotice(res?.detail || 'A waiter is on the way.');
      window.setTimeout(() => setWaiterNotice(''), 8000);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Could not call a waiter.');
    } finally {
      setCallingWaiter(false);
    }
  };

 

const handleCancel = async () => {
  const result = await Swal.fire({
    title: 'Cancel this order?',
    text: 'This action cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'Yes, Cancel Order',
    cancelButtonText: 'No, Keep It',
    reverseButtons: true,
    customClass: {
      popup: 'rounded-2xl',
      confirmButton: 'rounded-lg px-5 py-2.5 font-semibold',
      cancelButton: 'rounded-lg px-5 py-2.5 font-semibold',
    },
  });

  if (!result.isConfirmed) return;

  setCancelling(true);
  setCancelError('');

  try {
    await cancelMyOrder(order.id, 'Cancelled by customer');
    
    // Success toast
    Swal.fire({
      icon: 'success',
      title: 'Order Cancelled',
      text: 'Your order has been cancelled successfully.',
      timer: 2000,
      showConfirmButton: false,
      customClass: {
        popup: 'rounded-2xl',
      },
    });

    onCancelled?.();
  } catch (err) {
    setCancelError(err instanceof Error ? err.message : 'Could not cancel this order.');
    
    // Error alert
    Swal.fire({
      icon: 'error',
      title: 'Oops...',
      text: err instanceof Error ? err.message : 'Could not cancel this order.',
      confirmButtonColor: '#513012',
      customClass: {
        popup: 'rounded-2xl',
        confirmButton: 'rounded-lg px-5 py-2.5 font-semibold',
      },
    });
  } finally {
    setCancelling(false);
  }
};

  // Fetch active menu token for active orders
  useEffect(() => {
    if (!order.restaurant) return;
    const isActive = !['delivered', 'cancelled'].includes(order.status?.toLowerCase());
    if (!isActive) return;
    const API = process.env.NEXT_PUBLIC_API_URL;
    fetch(`${API}/api/v1/qr-menu/active_token/?restaurant_id=${order.restaurant}&order_id=${order.id}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.menu_url) {
          setMenuUrl(data.menu_url);
        }
        // NOTE: data.token is the hashed token and cannot be used in URLs.
        // Only menu_url (stored on the model) produces a working link.
      })
      .catch(() => {});
  }, [order.restaurant, order.status]);

  const s = STATUS_CONFIG[order.status?.toLowerCase()] ?? { bg: '#f3f4f6', color: '#6b7280', icon: '📋', label: order.status };
  const isDelivered = order.status?.toLowerCase() === 'delivered';
  const isTerminal = ['delivered', 'cancelled', 'abandoned'].includes(order.status?.toLowerCase());
  const isTableOrder = !!order.table_number && order.venue_type !== 'hotel';
  const isRoomOrder = order.venue_type === 'hotel' && !!order.room_number;
  const isDelivery = !isTableOrder && !isRoomOrder;
  const isDineIn = !!(order.table_number || order.room_number);

  const lines = (order.notes || '').split('\n');
  const addressLine = lines.find(l => l.toLowerCase().startsWith('delivery address:'));
  const deliveryAddress = addressLine?.replace(/delivery address:\s*/i, '').trim();
  const otherNotes = lines.filter(l => l !== addressLine).join('\n').trim();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Status bar */}
      <div className="h-1 w-full" style={{ background: s.color, opacity: 0.7 }} />

      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-4 cursor-pointer hover:bg-gray-50/50 transition-colors"
        onClick={() => setExpanded(p => !p)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-xl"
            style={{ background: s.bg }}>
            {s.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-black truncate">
                {order.restaurant_name || `Order #${order.id}`}
              </span>
              <span className="text-xs text-black/40 font-mono shrink-0">#{order.id}</span>
            </div>
            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
              <div className="flex items-center gap-1 text-xs text-black/50">
                <Clock size={10} />
                {formatTime(order.created_on)}
              </div>
              {isTableOrder && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-700">
                  🍽️ Table {order.table_number}
                </span>
              )}
              {isRoomOrder && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-50 text-purple-700">
                  🏨 Room {order.room_number}
                </span>
              )}
              {isDelivery && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-50 text-green-700">
                  🚚 Delivery
                </span>
              )}
            </div>
            {(order.estimated_ready_at || order.status?.toLowerCase() === 'preparing') && (
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-widest text-black/40">Ready in</span>
                <OrderCountdown
                  status={order.status}
                  estimatedReadyAt={order.estimated_ready_at}
                  secondsRemaining={order.seconds_remaining}
                  serverNow={order.server_now}
                  readyAt={order.ready_at}
                />
              </div>
            )}
            {cancelError && (
              <p className="mt-1 text-[11px] font-medium text-red-600">{cancelError}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold"
              style={{ background: s.bg, color: s.color }}>
              {s.label}
            </span>
            <p className="text-sm font-bold mt-1 text-black">
              Rs. {parseFloat(order.total_price || '0').toFixed(0)}
            </p>
          </div>
          <span className="text-black/30 ml-1">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </div>
      </div>

      {/* Expanded */}
      {expanded && (
        <div className="border-t border-gray-100 px-4 py-5 bg-gray-50/50">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Items */}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3 text-black/40">
                Order Items ({order.items.length})
              </p>
              <div className="space-y-2">
                {order.items.map(item => (
                  <div key={item.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 bg-black text-white">
                        {item.quantity}x
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-black truncate">{getItemName(item)}</p>
                        {item.notes && (
                          <p className="text-xs text-black/40 italic truncate">{item.notes}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-semibold shrink-0 text-black">
                      Rs. {parseFloat(item.subtotal || '0').toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center mt-4 pt-3 border-t border-dashed border-black/10">
                <span className="text-sm font-bold text-black">Total</span>
                <span className="font-bold text-base text-black">
                  Rs. {parseFloat(order.total_price || '0').toFixed(0)}
                </span>
              </div>

              {/* Order More button */}
              {order.status?.toLowerCase() !== 'cancelled' && order.status?.toLowerCase() !== 'abandoned' && menuUrl && (
                <a
                  href={menuUrl}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all bg-black text-white hover:bg-black/80"
                >
                  🛒 Order More
                </a>
              )}

              {/* Call a waiter — dine-in only, and still available after delivery
                  until the table is billed (server decides via can_call_waiter). */}
              {isDineIn && (order.can_call_waiter ?? false) && (
                <>
                  <button
                    onClick={handleCallWaiter}
                    disabled={callingWaiter}
                    className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-amber-200 text-amber-700 hover:bg-amber-50 transition-all disabled:opacity-50"
                  >
                    {callingWaiter ? 'Calling…' : '🔔 Call a Waiter'}
                  </button>
                  {waiterNotice && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-600">{waiterNotice}</p>
                  )}
                </>
              )}

              {/* Cancel order — only while the kitchen has not accepted it */}
              {order.can_cancel && (
                <button
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-red-200 text-red-600 hover:bg-red-50 transition-all disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling…' : '✕ Cancel Order'}
                </button>
              )}
              {!order.can_cancel && order.can_cancel_reason && !isTerminal &&
                order.status?.toLowerCase() !== 'cancelled' && (
                <p className="mt-3 text-[11px] text-black/40">{order.can_cancel_reason}</p>
              )}

              {/* Review button */}
              {isDelivered && (
                <button
                  onClick={() => setShowReview(true)}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:shadow-lg"
                >
                  <Star size={16} className="fill-white" />
                  Rate This Order
                </button>
              )}
            </div>

            {/* Info */}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3 text-black/40">
                {isTableOrder ? 'Table Info' : isRoomOrder ? 'Room Info' : 'Delivery Info'}
              </p>
              <div className="space-y-2.5">
                {order.customer_name && (
                  <div className="flex items-center gap-2 text-sm text-black/70">
                    <User size={13} className="text-black/40 shrink-0" />
                    {order.customer_name}
                  </div>
                )}
                {order.customer_phone && (
                  <div className="flex items-center gap-2 text-sm text-black/70">
                    <Phone size={13} className="text-black/40 shrink-0" />
                    {order.customer_phone}
                  </div>
                )}
                {order.customer_email && (
                  <div className="flex items-center gap-2 text-sm text-black/70">
                    <Mail size={13} className="text-black/40 shrink-0" />
                    {order.customer_email}
                  </div>
                )}
                {isTableOrder && (
                  <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-xl font-medium bg-amber-50 text-amber-700">
                    <UtensilsCrossed size={13} />
                    Dine-in · Table {order.table_number}
                  </div>
                )}
                {isRoomOrder && (
                  <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-xl font-medium bg-purple-50 text-purple-700">
                    🏨 Room {order.room_number}
                  </div>
                )}
                {isDelivery && deliveryAddress && (
                  <div className="flex items-start gap-2 text-sm px-3 py-2 rounded-xl bg-green-50 text-green-700">
                    <Truck size={13} className="shrink-0 mt-0.5" />
                    {deliveryAddress}
                  </div>
                )}
                {otherNotes && (
                  <div className="flex items-start gap-2 text-sm text-black/50">
                    <FileText size={13} className="text-black/40 shrink-0 mt-0.5" />
                    <span className="italic">{otherNotes}</span>
                  </div>
                )}
              </div>

              {/* Status timeline */}
              <div className="mt-4 pt-3 border-t border-black/5">
                <p className="text-xs font-bold uppercase tracking-widest mb-2 text-black/40">
                  Status
                </p>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: s.bg }}>
                  <span className="text-base">{s.icon}</span>
                  <span className="text-sm font-semibold" style={{ color: s.color }}>{s.label}</span>
                </div>
                <p className="text-xs text-black/40 mt-1.5">
                  Last updated: {formatTime(order.updated_on)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review modal */}
      {showReview && (
        <OrderReviewModal
          isOpen={showReview}
          onClose={() => setShowReview(false)}
          orderId={order.id}
          items={order.items.map(item => ({
            id: item.id,
            menu_name: getItemName(item),
            quantity: item.quantity,
            menu: item.menu ? (typeof item.menu === 'object' ? { id: item.menu.id, name: item.menu.name, photos: item.menu.photos } : item.menu) : undefined,
          }))}
          onSuccess={() => setShowReview(false)}
        />
      )}
    </div>
  );
}

export default function CustomerOrdersPage() {
  // Order status bells deep-link here (see notificationRoutes). Viewing the
  // orders list is the customer "reading" them, so clear them like the admin
  // orders page does — otherwise the bell stays lit after checking an order.
  useMarkNotificationsRead(['order_status_changed']);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'price_high' | 'price_low'>('latest');

  useEffect(() => {
    document.title = 'My Orders | Order History';
  }, []);

  const fetchMyOrders = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const params = new URLSearchParams({ page_size: '100' });
      if (statusFilter) params.set('status', statusFilter);

      const res = await apiFetch(`/api/v1/my-orders/?${params}`);

      if (res.status === 401) {
        setError('Session expired. Please log in again.');
        return;
      }
      if (!res.ok) throw new Error(`Failed to fetch orders (${res.status})`);

      const data = await res.json();
      const raw = data.data ?? data;
      const list: Order[] = Array.isArray(raw) ? raw : (raw.results ?? []);

      const sorted = [...list].sort(
        (a, b) => new Date(b.created_on).getTime() - new Date(a.created_on).getTime()
      );
      setOrders(sorted);
      setError('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => { fetchMyOrders(); }, [fetchMyOrders]);

  // Update page title
  useEffect(() => {
    const filterLabel = STATUS_FILTERS.find(f => f.value === statusFilter)?.label || 'My Orders';
    document.title = statusFilter ? `${filterLabel} | Yummy Nepal` : 'My Orders | Yummy Nepal';
  }, [statusFilter]);

  // Real-time updates
  const realtime = useRealtimeStream();
  useEffect(() => {
    if (!realtime) return;
    const unUpdated = realtime.subscribe('order_updated', (updated: Order) => {
      setOrders(prev => prev.map(o => o.id === updated.id ? { ...o, ...updated } : o));
    });
    const unCancelled = realtime.subscribe('order_cancelled', (updated: Order) => {
      setOrders(prev => prev.map(o => o.id === updated.id ? { ...o, ...updated } : o));
    });
    return () => { unUpdated(); unCancelled(); };
  }, [realtime]);

  // Filter and sort
  const filteredOrders = useMemo(() => {
    let list = [...orders];

    // Search by restaurant name or order ID
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(o =>
        o.restaurant_name?.toLowerCase().includes(q) ||
        o.id.toString().includes(q)
      );
    }

    // Sort
    switch (sortBy) {
      case 'latest':
        list.sort((a, b) => new Date(b.created_on).getTime() - new Date(a.created_on).getTime());
        break;
      case 'oldest':
        list.sort((a, b) => new Date(a.created_on).getTime() - new Date(b.created_on).getTime());
        break;
      case 'price_high':
        list.sort((a, b) => parseFloat(b.total_price) - parseFloat(a.total_price));
        break;
      case 'price_low':
        list.sort((a, b) => parseFloat(a.total_price) - parseFloat(b.total_price));
        break;
    }

    return list;
  }, [orders, searchQuery, sortBy]);

  const totalSpent = orders.reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);
  const activeOrders = orders.filter(o =>
    !['delivered', 'cancelled'].includes(o.status.toLowerCase())
  ).length;

  // Get counts per status
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach(o => {
      const s = o.status?.toLowerCase() || '';
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [orders]);

  // --- Loading State ---
  if (loading) return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48 bg-gray-200" />
          <Skeleton className="h-4 w-64 bg-gray-200" />
        </div>
        <Skeleton className="h-10 w-24 bg-gray-200 rounded-xl" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 bg-gray-200 rounded-2xl" />)}
      </div>
      <div className="flex gap-2">
        {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-10 w-24 bg-gray-200 rounded-xl" />)}
      </div>
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 bg-gray-200 rounded-2xl" />)}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">My Orders</h1>
          <p className="text-sm text-black/50 mt-0.5">Your complete order history</p>
        </div>
        <button
          onClick={() => fetchMyOrders(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm border border-black/10 text-black hover:bg-black/5 transition-colors"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
          <button onClick={() => fetchMyOrders(true)} className="ml-auto underline font-medium">Retry</button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Orders', value: orders.length, color: 'black' },
          { label: 'Active', value: activeOrders, color: '#16a34a' },
          { label: 'Total Spent', value: `Rs. ${totalSpent.toFixed(0)}`, color: '#7e22ce' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm text-center">
            <p className="text-[10px] text-black/40 uppercase tracking-widest">{label}</p>
            <p className="text-lg font-bold mt-0.5" style={{ color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Search + Sort */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-black/30" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by restaurant or order ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-black/10 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/20 bg-white"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="px-3 py-2 rounded-xl border border-black/10 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-black/20"
        >
          <option value="latest">Latest First</option>
          <option value="oldest">Oldest First</option>
          <option value="price_high">Price: High to Low</option>
          <option value="price_low">Price: Low to High</option>
        </select>
      </div>

      {/* Status filter tabs with counts */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {STATUS_FILTERS.map(f => {
          const count = statusCounts[f.value] || 0;
          const isActive = statusFilter === f.value;
          return (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all"
              style={
                isActive
                  ? { background: 'black', color: 'white' }
                  : { background: '#f3f4f6', color: '#6b7280' }
              }
            >
              {f.value && getStatusEmoji(f.value)} {f.label}
              {count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  isActive ? 'bg-white/20 text-white' : 'bg-black/10 text-black/50'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Orders list */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl border-2 border-dashed bg-white/50"
          style={{ borderColor: 'rgba(0,0,0,0.08)' }}>
          <ShoppingBag size={40} className="mb-3 opacity-30 text-black" />
          <p className="font-medium text-black">
            {searchQuery ? 'No orders match your search' :
             statusFilter ? `No ${statusFilter} orders` : 'No orders yet'}
          </p>
          <p className="text-sm mt-1 text-black/50">
            {searchQuery ? 'Try a different search term' :
             statusFilter ? 'Try a different filter' : 'Your orders will appear here'}
          </p>
          {(statusFilter || searchQuery) && (
            <button
              onClick={() => { setStatusFilter(''); setSearchQuery(''); }}
              className="mt-3 text-xs font-medium underline text-black/50 hover:text-black"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map(order => (
            <OrderCard key={order.id} order={order} onCancelled={() => fetchMyOrders(true)} />
          ))}
        </div>
      )}
    </div>
  );
}