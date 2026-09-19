'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import HelpCard from '@/components/HelpCard'

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, QrCode,X, Settings, Menu,CreditCard, Eye, Building2, TrendingUp, UtensilsCrossed, Tag, DollarSign, Calendar, Clock, CheckCircle2 } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import MenuModal from '@/components/restaurant-admin/MenuModal';
import { apiFetch } from '@/lib/api';
import { fetchCreditSummary } from '@/lib/billing';
import WaiterCallsPanel from '@/components/workspace/WaiterCallsPanel';
import { useAuth } from '@/context/AuthContext';
import SubscriptionBanner from '@/components/restaurant-admin/SubscriptionBanner';
import AttendanceSummaryCard from '@/components/attendance/AttendanceSummaryCard';
const RestaurantAnalytics = dynamic(
  () => import('@/components/restaurant-admin/RestaurantAnalytics'),
  {
    ssr: false,
    loading: () => (
      <Card className="mb-4 shadow-sm">
        <CardHeader>
          <CardTitle className="text-sm">Analytics</CardTitle>
        </CardHeader>
        <CardContent>
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            Loading analytics…
          </div>
        </CardContent>
      </Card>
    ),
  }
);
import { Skeleton } from '@/components/ui/skeleton';

import type { MenuItem, Category } from '@/types/menu';

export default function RestaurantAdminDashboard() {
  const { currentUser, profile, isBrandOwner } = useAuth();
  const isAdmin = currentUser?.role?.toLowerCase() === 'admin';
  const isStaff = currentUser?.role === 'staff';
  const canViewOrders = isAdmin || currentUser?.permissions?.viewOrders;
  const canManageMenu = isAdmin || currentUser?.permissions?.menuSettings;
  const canViewSettings = isAdmin || currentUser?.permissions?.globalSettings;

  useEffect(() => {
    if (isStaff) {
      window.location.href = '/restaurant-admin/orders';
    }
  }, [isStaff]);

  const [restaurant, setRestaurant] = useState<any>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);


  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [branches, setBranches] = useState<{id: number; name: string}[]>([]);
  /** Outstanding credit (pay later) across the outlet — links to the ledger. */
  const [creditOwed, setCreditOwed] = useState<number | null>(null);

  const [locationUpdated, setLocationUpdated] = useState(false);

  useEffect(() => {
    if (profile?.restaurant) {
      fetchDashboardData(profile.restaurant);
    }
  }, [profile, locationUpdated]);
useEffect(() => {
  const fetchPending = async () => {
    try {
      const res = await apiFetch('/api/v1/subscription/payments/status/');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.results || [];
        const pending = list.filter((p: any) => p.status === 'pending');
        setPendingRequests(pending);
      }
    } catch (e) {
      console.error('Failed to fetch pending:', e);
    }
  };
  fetchPending();
}, []);
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyOrders = orders.filter(o => {
    const d = new Date(o.created_on);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });
  // Cancelled orders are not revenue — show them separately instead of summing them in.
  const monthlyPaidOrders = monthlyOrders.filter(o => o.status !== 'cancelled');
  const clientMonthlyRevenue = monthlyPaidOrders.reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);
  const clientMonthlyCancelled = monthlyOrders.length - monthlyPaidOrders.length;

  // Server-side month totals (accurate beyond the 100 fetched orders). Falls
  // back to the client-side numbers if the request fails.
  const [monthlySummary, setMonthlySummary] = useState<{
    total_revenue: string;
    revenue_orders: number;
    cancelled_orders: number;
  } | null>(null);

  useEffect(() => {
    if (!profile?.restaurant) return;
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const start = `${ym}-01`;
    const end = `${ym}-${String(now.getDate()).padStart(2, '0')}`;
    (async () => {
      try {
        const res = await apiFetch(`/api/v1/admin/orders/summary/?start=${start}&end=${end}`);
        if (res.ok) setMonthlySummary(await res.json());
      } catch {
        // keep the client-side fallback
      }
    })();
  }, [profile?.restaurant, orders.length]);

  useEffect(() => {
    if (!profile?.restaurant) return;
    (async () => {
      try {
        const summary = await fetchCreditSummary();
        setCreditOwed(Number(summary.outstanding_total) || 0);
      } catch {
        // Credit reporting is management-only; a role without it just sees no card.
      }
    })();
  }, [profile?.restaurant]);

  const monthlyRevenue = monthlySummary ? Number(monthlySummary.total_revenue) : clientMonthlyRevenue;
  const monthlyPaidCount = monthlySummary ? monthlySummary.revenue_orders : monthlyPaidOrders.length;
  const monthlyCancelled = monthlySummary ? monthlySummary.cancelled_orders : clientMonthlyCancelled;

  const fetchDashboardData = async (restaurantId: number) => {
    try {
      setLoading(true);

      const [restRes, menuRes, catRes, ordersRes] = await Promise.all([
        apiFetch(`/api/v1/restaurant/${restaurantId}/`),
        apiFetch(`/api/v1/menu/?restaurant=${restaurantId}&limit=6`),
        apiFetch(`/api/v1/category/?restaurant=${restaurantId}`),
        apiFetch(`/api/v1/admin/orders/?page_size=100`).catch(() => null),
      ]);

      const restData = await restRes.json();
      const menuData = await menuRes.json();
      const catData = await catRes.json();

      setRestaurant(restData);
      setMenuItems(Array.isArray(menuData) ? menuData : menuData.results || []);
      setCategories(Array.isArray(catData) ? catData : catData.results || []);

      if (ordersRes) {
        const ordersData = await ordersRes.json();
        setOrders(Array.isArray(ordersData) ? ordersData : ordersData.results || []);
      } else {
        setOrders([]);
      }

      if (isBrandOwner) {
        try {
          const branchRes = await apiFetch('/api/v1/restaurant/branches/');
          if (branchRes.ok) {
            const branchData = await branchRes.json();
            const branchList = Array.isArray(branchData) ? branchData : branchData.results ?? [];
            setBranches(branchList.map((b: any) => ({ id: b.id, name: b.name })));
          }
        } catch {
          // Silent fail
        }
      }

    } catch (err) {
      console.error("Dashboard data fetch error:", err);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const activeMenuItems = menuItems.filter(item => item.status).length;

  const handleAddNew = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleEdit = (item: MenuItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleMenuSubmit = async (payload: any, selectedFile: File | null) => {
    if (profile?.restaurant) {
      await fetchDashboardData(profile.restaurant);
    }
    setIsModalOpen(false);
    setEditingItem(null);
  };

  // Skeleton Loading Component
  const DashboardSkeleton = () => (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 mb-6 sm:mb-8">
        <div className="space-y-2">
          <Skeleton className="h-8 sm:h-10 w-48 sm:w-64" />
          <Skeleton className="h-4 sm:h-6 w-36 sm:w-48" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 sm:h-10 w-32 sm:w-44" />
          <Skeleton className="h-9 sm:h-10 w-28 sm:w-40" />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-6 mb-6 sm:mb-8">
        {[...Array(5)].map((_, i) => (
          <Card key={i} className="shadow-sm">
            <CardHeader className="pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
              <Skeleton className="h-3 sm:h-4 w-16 sm:w-24" />
            </CardHeader>
            <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
              <Skeleton className="h-6 sm:h-8 w-12 sm:w-16" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-6 sm:mb-8">
        <Skeleton className="h-5 sm:h-7 w-28 sm:w-40 mb-3 sm:mb-4" />
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 sm:h-20 w-full sm:w-36" />
          ))}
        </div>
      </div>

      <div className="mb-6 sm:mb-8">
        <Skeleton className="h-5 sm:h-7 w-24 sm:w-32 mb-3 sm:mb-4" />
        <Card className="shadow-sm">
          <CardContent className="pt-6">
            <Skeleton className="h-40 sm:h-48 w-full" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <div className="flex justify-between items-center">
              <Skeleton className="h-4 sm:h-6 w-28 sm:w-40" />
              <Skeleton className="h-7 sm:h-8 w-16 sm:w-20" />
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
            <div className="space-y-2 sm:space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex justify-between items-center">
                  <Skeleton className="h-3 sm:h-4 w-24 sm:w-32" />
                  <Skeleton className="h-3 sm:h-4 w-16 sm:w-20" />
                  <Skeleton className="h-4 sm:h-5 w-12 sm:w-16" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <Skeleton className="h-4 sm:h-6 w-28 sm:w-40" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col items-center justify-center py-6 sm:py-10 text-center">
            <Skeleton className="w-12 h-12 sm:w-16 sm:h-16 rounded-full mb-3 sm:mb-4" />
            <Skeleton className="h-3 sm:h-4 w-32 sm:w-48 mb-2 sm:mb-4" />
            <Skeleton className="h-3 sm:h-4 w-40 sm:w-64 mb-4 sm:mb-6" />
            <Skeleton className="h-9 sm:h-10 w-full max-w-xs" />
          </CardContent>
        </Card>
      </div>
    </div>
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 max-w-7xl mx-auto">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-[#513012] dark:text-white flex items-center gap-2">
            👋 Welcome back, {profile?.first_name || "Admin"}!
          </h1>
          <p className="text-gray-500 text-sm sm:text-base mt-0.5">
            {restaurant?.name || "Manage your restaurant efficiently"}
          </p>
        </div>
<div className="flex flex-wrap gap-2">
  {canManageMenu && (
    <Button asChild variant="outline" size="sm" className="text-xs sm:text-sm">
      <Link href="/restaurant-admin/menu">
        <Menu className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" /> Manage Menu
      </Link>
    </Button>
  )}

 {canManageMenu && (
  <Button asChild className="bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white text-xs sm:text-sm" size="sm">
    <Link href="/restaurant-admin/menu/qr">
      <QrCode className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" /> QR Generator
    </Link>
  </Button>
)}
  {canManageMenu && (
    <Button asChild variant="outline" size="sm" className="text-xs sm:text-sm">
      <Link href="/restaurant-admin/subscription">
        <CreditCard className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" /> Manage Subscriptions
      </Link>
    </Button>
  )}
</div>
      </div>

      {error && <p className="text-red-500 mb-4 sm:mb-6 text-sm">{error}</p>}
      <SubscriptionBanner />

      <AttendanceSummaryCard />

      {pendingRequests.length > 0 && (
  <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
    style={{ background: '#fef3e2', border: '2px solid rgba(180,83,9,0.25)' }}>
    <Clock size={18} style={{ color: '#b45309', flexShrink: 0, marginTop: 1 }} />
    <div className="flex-1">
      <div className="flex items-center justify-between">
        <p className="font-bold text-sm" style={{ color: '#92400e' }}>
          ⏳ {pendingRequests.length} Pending Request{pendingRequests.length > 1 ? 's' : ''}
        </p>
        <button 
          onClick={() => setPendingRequests([])} 
          className="p-1 rounded hover:bg-accent-100"
        >
          <X size={14} style={{ color: '#b45309' }} />
        </button>
      </div>
      <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
        {pendingRequests.length > 1 
          ? `You have ${pendingRequests.length} pending requests waiting for admin approval.`
          : `Your request for ${pendingRequests[0]?.plan_detail?.name ?? 'a plan'} is pending admin approval.`}
      </p>
      <div className="mt-2 space-y-1.5">
        {pendingRequests.map((req) => (
          <div key={req.id} className="text-xs flex items-center gap-2" style={{ color: '#b45309' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#b45309' }}></span>
            <span>#{req.id} — {req.plan_detail?.name || 'Plan Request'}</span>
            <span className="opacity-60">({new Date(req.created_on).toLocaleDateString()})</span>
          </div>
        ))}
      </div>
      <Link href="/restaurant-admin/subscription"
        className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
        style={{ color: '#b45309' }}>
        View All Requests →
      </Link>
    </div>
  </div>
)}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-6 mb-6 sm:mb-8">
        <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-[#513012]">
          <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
            <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <UtensilsCrossed className="h-3 w-3 sm:h-4 sm:w-4 text-[#513012]" /> Total Items
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
            <p className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012]">{menuItems.length}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-green-500">
          <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
            <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4 text-green-500" /> Active Items
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
            <p className="text-xl sm:text-2xl md:text-3xl font-bold text-green-600">{activeMenuItems}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-blue-500">
          <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
            <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <Tag className="h-3 w-3 sm:h-4 sm:w-4 text-blue-500" /> Categories
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
            <p className="text-xl sm:text-2xl md:text-3xl font-bold text-blue-600">{categories.length}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-purple-500">
          <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
            <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <DollarSign className="h-3 w-3 sm:h-4 sm:w-4 text-purple-500" /> Monthly Revenue
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
            <p className="text-xl sm:text-2xl md:text-3xl font-bold text-purple-600">Rs. {monthlyRevenue.toFixed(0)}</p>
            <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5">
              {monthlyPaidCount} orders this month
              {monthlyCancelled > 0 ? ` · ${monthlyCancelled} cancelled` : ''}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-orange-500 hidden sm:flex lg:flex">
          <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
            <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <Building2 className="h-3 w-3 sm:h-4 sm:w-4 text-orange-500" /> Restaurant
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
            <p className="text-sm sm:text-base font-semibold text-gray-800 truncate max-w-[100px] sm:max-w-none">
              {restaurant?.name || '-'}
            </p>
          </CardContent>
        </Card>

        {/* Credit (pay later) — money owed must not look like takings. Links to
            the ledger where a repayment is recorded. */}
        <Link href="/restaurant-admin/credit" className="block">
          <Card className="shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-amber-500 h-full">
            <CardHeader className="pb-1 sm:pb-2 px-3 sm:px-4 pt-3 sm:pt-4">
              <CardTitle className="text-[10px] sm:text-xs font-medium text-gray-500 flex items-center gap-1.5">
                <CreditCard className="h-3 w-3 sm:h-4 sm:w-4 text-amber-500" /> Credit Owed
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 sm:px-4 pb-3 sm:pb-4">
              <p className="text-xl sm:text-2xl md:text-3xl font-bold text-amber-600">
                Rs. {(creditOwed ?? 0).toFixed(0)}
              </p>
              <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5">pay later · collect →</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Guest "call a waiter" requests. The owner sees the same queue the floor
          does, so they can take one when nobody is on it — and can see that a
          call has already been taken by somebody. */}
      <div className="mb-6 sm:mb-8">
        <WaiterCallsPanel />
      </div>

      {/* Quick Actions */}
      <div className="mb-6 sm:mb-8">
        <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" /> Quick Actions
        </h2>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
          {canManageMenu && (
            <Button onClick={handleAddNew} className="h-16 sm:h-20 flex-col bg-[#513012] hover:bg-[#3f250e] text-white rounded-xl flex-1 sm:flex-none min-w-[80px] sm:min-w-[120px]">
              <Plus className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5 sm:mb-1" />
              <span className="text-[10px] sm:text-xs">Add Item</span>
            </Button>
          )}
          {canViewSettings && (
            <Button asChild variant="outline" className="h-16 sm:h-20 flex-col border-gray-200 hover:bg-gray-50 rounded-xl flex-1 sm:flex-none min-w-[80px] sm:min-w-[120px]">
              <Link href="/restaurant-admin/settings">
                <Settings className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-xs">Settings</span>
              </Link>
            </Button>
          )}
          {canManageMenu && (
            <Button asChild variant="outline" className="h-16 sm:h-20 flex-col border-gray-200 hover:bg-gray-50 rounded-xl flex-1 sm:flex-none min-w-[80px] sm:min-w-[120px]">
              <Link href="/restaurant-admin/menu">
                <Menu className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-xs">Menu</span>
              </Link>
            </Button>
          )}
          {canManageMenu && (
            <Button asChild variant="outline" className="h-16 sm:h-20 flex-col border-gray-200 hover:bg-gray-50 rounded-xl flex-1 sm:flex-none min-w-[80px] sm:min-w-[120px]">
              <Link href="/restaurant-admin/menu/qr">
                <QrCode className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-xs">QR Code</span>
              </Link>
            </Button>
          )}
          {canViewOrders && (
            <Button asChild variant="outline" className="h-16 sm:h-20 flex-col border-gray-200 hover:bg-gray-50 rounded-xl flex-1 sm:flex-none min-w-[80px] sm:min-w-[120px]">
              <Link href="/restaurant-admin/orders">
                <Eye className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-xs">Orders</span>
              </Link>
            </Button>
          )}
        </div>

        {!canManageMenu && !canViewSettings && !canViewOrders && (
          <p className="text-gray-500 text-xs sm:text-sm py-3 sm:py-4">No quick actions available for your role.</p>
        )}
      </div>
{isBrandOwner || !profile?.onboarding_completed ? (
  <div className="mb-6 sm:mb-8">
    <HelpCard
      variant="compact"
      videoId="x9RMbKLDQfM"
      title="New to the dashboard?"
      subtitle="Watch how to manage menu, QR codes, and orders"
      href="/help"
      helpLabel="Read Guide"
    />
  </div>
) : null}
      {/* Branch Overview for Brand Owners */}
      {isBrandOwner && branches.length > 0 && (
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" />
            <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-800">Branch Overview</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">              {branches.map(branch => {
                const branchOrders = orders.filter(o => {
                  const rid = (o as any).restaurant;
                  if (typeof rid === 'number') return rid === branch.id;
                  const name = (o as any).restaurant_name || '';
                  return name.toLowerCase() === branch.name.toLowerCase();
                });
              // Cancelled orders never count towards earnings.
              const branchPaidOrders = branchOrders.filter((o: any) => o.status !== 'cancelled');
              const branchRevenue = branchPaidOrders.reduce((s: number, o: any) => s + parseFloat(o.total_price || '0'), 0);
              return (
                <Card key={branch.id} className="hover:shadow-md transition-shadow cursor-pointer border-l-4 border-l-[#513012]/30">
                  <CardContent className="p-3 sm:p-4">
                    <p className="text-[10px] sm:text-xs font-semibold text-[#513012] truncate">{branch.name}</p>
                    <p className="text-lg sm:text-xl font-bold text-gray-800 mt-0.5">{branchPaidOrders.length}</p>
                    <p className="text-[10px] sm:text-xs text-gray-400">Rs. {branchRevenue.toFixed(0)}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

    {/* Analytics preview */}
<div className="mb-6 sm:mb-8">
  <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2">
    <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" /> Analytics
  </h2>
  <Card className="shadow-sm hover:shadow-md transition-shadow">
    <CardContent className="px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center justify-center text-center">
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#513012]/10 flex items-center justify-center mb-3 sm:mb-4">
        <TrendingUp className="w-8 h-8 sm:w-10 sm:h-10 text-[#513012]" />
      </div>
      <p className="text-gray-600 text-xs sm:text-sm mb-4 sm:mb-6">
        Rs. {monthlyRevenue.toFixed(0)} revenue this month · {monthlyPaidCount} orders
      </p>
      <Button asChild className="w-full max-w-xs bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white">
        <Link href="/restaurant-admin/analytics">View Full Analytics</Link>
      </Button>
    </CardContent>
  </Card>
</div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <div className="flex flex-row justify-between items-center">
              <CardTitle className="text-sm sm:text-base">Recent Menu Items</CardTitle>
              {canManageMenu && (
                <Button variant="ghost" size="sm" className="text-xs" asChild>
                  <Link href="/restaurant-admin/menu">View All</Link>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
            {menuItems.length > 0 ? (
              <div className="overflow-x-auto">
                <Table className="min-w-[280px] sm:min-w-[420px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">Price</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {menuItems.slice(0, 5).map((item) => (
                      <TableRow key={item.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium text-sm">{item.name}</TableCell>
                        <TableCell className="text-sm">Rs. {item.price}</TableCell>
                        <TableCell>
                          <Badge variant={item.status ? "default" : "secondary"} 
                            className={item.status ? "bg-green-100 text-green-700 hover:bg-green-100" : "bg-gray-100 text-gray-500 hover:bg-gray-100"}>
                            {item.status ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-gray-400 py-6 sm:py-8 text-center text-sm">No menu items yet.</p>
            )}
          </CardContent>
        </Card>

        {canManageMenu && (
          <Card className="shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
              <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                <QrCode className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" />
                {restaurant?.venue_type === 'hotel' ? 'Room QR Code' : 'Table QR Code'}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col items-center justify-center py-6 sm:py-10 text-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#513012]/10 flex items-center justify-center mb-3 sm:mb-4">
                <QrCode className="w-8 h-8 sm:w-10 sm:h-10 text-[#513012]" />
              </div>
              <p className="text-gray-600 text-xs sm:text-sm mb-4 sm:mb-6">
                Generate QR code for your {restaurant?.venue_type === 'hotel' ? 'rooms' : 'tables'} so customers can easily view the menu.
              </p>
              <Button asChild className="w-full max-w-xs bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white">
  <Link href="/restaurant-admin/menu/qr">Open QR Generator</Link>
</Button>
            </CardContent>
          </Card>
        )}
      </div>

      {canManageMenu && (
        <MenuModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          editingItem={editingItem}
          onSubmit={handleMenuSubmit}
          categories={categories}
          restaurantId={profile?.restaurant || 0}
          onCategoryCreated={async () => {
            if (profile?.restaurant) {
              await fetchDashboardData(profile.restaurant);
            }
          }}
        />
      )}
    </div>
  );
}