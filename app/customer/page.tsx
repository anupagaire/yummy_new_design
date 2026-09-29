'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/context/UserContext';   
import { apiFetch } from '@/lib/api';
import { ShoppingBag, User, ChevronRight, Truck, Clock, UtensilsCrossed, Compass, Star } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface Order {
  id: number;
  restaurant_name: string;
  status: string;
  total_price: string;
  created_on: string;
  table_number?: string | number | null;
  room_number?: string | null;
  items?: { menu_name: string; quantity: number }[];
}

interface RestaurantVisit {
  name: string;
  orderCount: number;
  lastOrder: string;
  totalSpent: number;
}

const STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  pending:   { bg: '#fef3e2', color: '#b45309', label: 'Pending' },
  confirmed: { bg: '#eff6ff', color: '#1d4ed8', label: 'Confirmed' },
  preparing: { bg: '#fdf4ff', color: '#7e22ce', label: 'Preparing' },
  ready:     { bg: '#f0fdf4', color: '#15803d', label: 'Ready' },
  delivered: { bg: '#f0faf4', color: '#16a34a', label: 'Delivered' },
  cancelled: { bg: '#fef2f2', color: '#dc2626', label: 'Cancelled' },
};

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function CustomerDashboard() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();

  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const res  = await apiFetch('/api/v1/my-orders/?page_size=50');
        const raw  = await res.json();
        const data = raw.data ?? raw;
        const list: Order[] = Array.isArray(data) ? data : (data.results ?? []);
        const sorted = [...list].sort(
          (a, b) => new Date(b.created_on).getTime() - new Date(a.created_on).getTime()
        );
        setAllOrders(sorted);
      } catch (e) {
        console.error(e);
      } finally {
        setOrdersLoading(false);
      }
    };
    loadOrders();
  }, []);

  const totalOrders  = allOrders.length;
  const totalSpent   = allOrders.reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);
  const recentOrders = allOrders.slice(0, 4);

  const restaurantMap: Record<string, RestaurantVisit> = {};
  allOrders.forEach(o => {
    const name = o.restaurant_name || 'Unknown';
    if (!restaurantMap[name]) {
      restaurantMap[name] = { name, orderCount: 0, lastOrder: o.created_on, totalSpent: 0 };
    }
    restaurantMap[name].orderCount++;
    restaurantMap[name].totalSpent += parseFloat(o.total_price || '0');
    if (new Date(o.created_on) > new Date(restaurantMap[name].lastOrder)) {
      restaurantMap[name].lastOrder = o.created_on;
    }
  });
  const restaurants = Object.values(restaurantMap)
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, 4);

  const firstName = user?.first_name || user?.email?.split('@')[0] || 'there';
  const loading   = userLoading || ordersLoading;

  if (loading) {
    return (
      <div className="space-y-4 pb-6">
        <Skeleton className="rounded-2xl h-28 w-full bg-gray-200" />
        <div className="grid grid-cols-3 gap-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="space-y-2">
          <Skeleton className="h-5 w-40 bg-gray-200" />
          {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-16 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="space-y-2">
          <Skeleton className="h-5 w-32 bg-gray-200" />
          {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-16 bg-gray-200 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Hero Banner - Compact */}
      <div
        className="rounded-2xl px-5 py-6 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #E63946 0%, #513012 60%, #7a4a20 100%)' }}
      >
        <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full opacity-10" style={{ background: '#0D1B2A' }} />
        <div className="absolute -bottom-6 right-4 w-20 h-20 rounded-full opacity-10" style={{ background: '#E63946' }} />
        {/* Reads the browser clock (server clock/timezone differs), so the
            greeting may legitimately differ on the two renders. */}
        <p className="text-xs font-medium mb-0.5 text-white/70" suppressHydrationWarning>{greeting()},</p>
        <h1 className="text-2xl font-bold mb-0.5 capitalize text-white">
          {firstName} 👋
        </h1>
        <p className="text-xs text-white/60">
          {totalOrders > 0
            ? `You've placed ${totalOrders} order${totalOrders !== 1 ? 's' : ''} so far`
            : 'Welcome! Start exploring restaurants'}
        </p>
      </div>

      {/* Stats - Compact */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Orders', value: totalOrders, color: '#E63946' },
          { label: 'Spent',  value: `Rs.${totalSpent.toFixed(0)}`, color: '#16a34a' },
          { label: 'Places',  value: restaurants.length, color: '#1d4ed8' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-black/40 font-medium uppercase tracking-wider">{stat.label}</p>
            <p className="text-lg font-bold mt-0.5" style={{ color: stat.color }}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Quick links - Compact */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { href: '/customer/explore',  icon: Compass, label: 'Explore', bg: '#fef3e2', color: '#b45309' },
          { href: '/customer/orders',   icon: ShoppingBag, label: 'Orders', bg: '#f0faf4', color: '#16a34a' },
          { href: '/customer/profile',  icon: User, label: 'Profile', bg: '#eff6ff', color: '#1d4ed8' },
        ].map(({ href, icon: Icon, label, bg, color }) => (
          <button key={href} onClick={() => router.push(href)}
            className="flex items-center gap-3 p-3 rounded-xl bg-white border border-gray-100 hover:shadow-md transition-all group"
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: bg }}>
              <Icon size={14} color={color} />
            </div>
            <div className="flex-1 text-left">
              <p className="font-bold text-xs text-black">{label}</p>
            </div>
            <ChevronRight size={12} className="transition-transform group-hover:translate-x-1 text-black/30" />
          </button>
        ))}
      </div>

      {/* Restaurants visited */}
      {restaurants.length > 0 && (
        <div>
          <h2 className="font-bold text-sm mb-2 text-black">Your Places</h2>
          <div className="grid grid-cols-1 gap-2">
            {restaurants.map(r => (
              <div key={r.name}
                onClick={() => router.push(`/restaurants/${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)}
                className="bg-white rounded-xl px-3 py-3 border border-gray-100 flex items-center gap-3 cursor-pointer hover:shadow-md transition-all group"
              >
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#fdf6ec' }}>
                  <UtensilsCrossed size={14} color="#b8936a" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate text-black">{r.name}</p>
                  <p className="text-[10px] text-black/40">
                    {r.orderCount} order{r.orderCount !== 1 ? 's' : ''} · Rs.{r.totalSpent.toFixed(0)}
                  </p>
                </div>
                <ChevronRight size={14} className="shrink-0 transition-transform group-hover:translate-x-1 text-black/30" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent orders */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-bold text-sm text-black">Recent Orders</h2>
          {allOrders.length > 4 && (
            <button onClick={() => router.push('/customer/orders')}
              className="text-xs font-semibold flex items-center gap-1 text-black/60 hover:text-black">
              View all <ChevronRight size={12} />
            </button>
          )}
        </div>
        {recentOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 rounded-xl border border-dashed"
            style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
            <ShoppingBag size={28} className="mb-2 opacity-30 text-black" />
            <p className="text-sm font-medium text-black">No orders yet</p>
            <p className="text-xs mt-0.5 text-black/40 mb-3">Your orders will appear here</p>
            <button
              onClick={() => router.push('/customer/explore')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #f97316)' }}
            >
              <Compass size={14} />
              Explore
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {recentOrders.map(order => {
              const s = STATUS_STYLES[order.status?.toLowerCase()] ?? { bg: '#f3f4f6', color: '#6b7280', label: order.status };
              return (
                <div key={order.id}
                  onClick={() => router.push('/customer/orders')}
                  className="flex items-center gap-3 bg-white rounded-xl px-3 py-3 border border-gray-100 cursor-pointer hover:shadow-sm transition-all"
                >
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#fdf6ec' }}>
                    <Truck size={14} color="#b8936a" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate text-black">
                      {order.restaurant_name || `Order #${order.id}`}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] mt-0.5 text-black/40">
                      <Clock size={10} />
                      {formatTime(order.created_on)}
                      {(order.table_number || order.room_number) && (
                        <span className="ml-1">
                          · {order.room_number ? `Rm ${order.room_number}` : `Tbl ${order.table_number}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: s.bg, color: s.color }}>
                      {s.label}
                    </span>
                    <span className="text-sm font-bold text-black">
                      Rs.{parseFloat(order.total_price || '0').toFixed(0)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}