'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, QrCode, Settings, Menu, Eye, Building2 } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import MenuModal from '@/components/restaurant-admin/MenuModal';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import SubscriptionBanner from '@/components/restaurant-admin/SubscriptionBanner';
const RestaurantAnalytics = dynamic(
  () => import('@/components/restaurant-admin/RestaurantAnalytics'),
  {
    ssr: false,
    loading: () => (
      <Card className="mb-4">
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

  // Redirect staff to orders page - they shouldn't access the dashboard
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [branches, setBranches] = useState<{id: number; name: string}[]>([]);

  const [locationUpdated, setLocationUpdated] = useState(false);

  useEffect(() => {
    if (profile?.restaurant) {
      fetchDashboardData(profile.restaurant);
    }
  }, [profile, locationUpdated]); // ✅ Refresh when location updates

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyOrders = orders.filter(o => {
    const d = new Date(o.created_on);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });
  const monthlyRevenue = monthlyOrders.reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);

  const fetchDashboardData = async (restaurantId: number) => {
    try {
      setLoading(true);

      const [restRes, menuRes, catRes, ordersRes] = await Promise.all([
        apiFetch(`/api/v1/restaurant/${restaurantId}/`),
        apiFetch(`/api/v1/menu/?restaurant=${restaurantId}&limit=6`),
        apiFetch(`/api/v1/category/?restaurant=${restaurantId}`),
        // Orders run in parallel and are optional (analytics fall back to empty).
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

      // Fetch branches for brand owners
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
    <div className="px-2 sm:px-6 lg:px-8 py-5 sm:py-8 max-w-7xl mx-auto">
     
      <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 mb-10">
        <div>
          <Skeleton className="h-10 w-64 mb-2" />
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>

      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-6 mb-8 sm:mb-10">
        {[...Array(5)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions Skeleton */}
      <div className="mb-10">
        <Skeleton className="h-7 w-40 mb-4" />
        <div className="flex flex-wrap gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-40" />
          ))}
        </div>
      </div>

      {/* Analytics Skeleton */}
      <div className="mb-10">
        <Skeleton className="h-7 w-32 mb-4" />
        <Card>
          <CardContent className="pt-6">
            <div className="h-64 flex items-center justify-center">
              <Skeleton className="h-48 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardHeader className="flex flex-row justify-between items-center">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-8 w-20" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex justify-between items-center">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-5 w-16" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40" />
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <Skeleton className="w-16 h-16 rounded-full mb-4" />
            <Skeleton className="h-4 w-48 mb-4" />
            <Skeleton className="h-4 w-64 mb-6" />
            <Skeleton className="h-10 w-full max-w-xs" />
          </CardContent>
        </Card>
      </div>
    </div>
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-5 sm:py-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 mb-10">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-secondary">
            Welcome back, {profile?.first_name || "Admin"}!
          </h1>
          <p className="text-gray-600 text-sm sm:text-lg mt-1">
            {restaurant?.name || "Manage your restaurant efficiently"}
          </p>
        </div>

        {/* ✅ Permission check */}
        <div className="flex flex-wrap gap-3">
          {canManageMenu && (
            <Button asChild>
              <Link href="/restaurant-admin/menu">
                <Menu className="mr-2 h-4 w-4" /> Manage Full Menu
              </Link>
            </Button>
          )}
          {canManageMenu && (
            <Button asChild className="bg-secondary">
              <Link href="/restaurant-admin/menu/qr">
                <QrCode className="mr-2 h-4 w-4" /> QR Generator
              </Link>
            </Button>
          )}
        </div>
      </div>

      {error && <p className="text-red-500 mb-6">{error}</p>}
      <SubscriptionBanner />

     

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-6 mb-8 sm:mb-10">
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-secondary">Total Menu Items</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl sm:text-3xl font-bold">{menuItems.length}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-secondary">Active Items</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl sm:text-3xl font-bold text-green-600">{activeMenuItems}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-secondary">Categories</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl sm:text-3xl font-bold">{categories.length}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-secondary">Restaurant</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm sm:text-xl font-semibold truncate">{restaurant?.name || '-'}</p>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-secondary">Monthly Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl sm:text-3xl font-bold text-purple-600">Rs. {monthlyRevenue.toFixed(0)}</p>
            <p className="text-xs text-secondary mt-1">{monthlyOrders.length} orders</p>
          </CardContent>
        </Card>
      </div>

      <div className="mb-10">
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 sm:gap-4">
          {canManageMenu && (
            <Button onClick={handleAddNew} className="h-20 sm:w-40 flex-col bg-secondary hover:bg-secondary/90">
              <Plus className="h-6 w-6 mb-1" />
              Add New Item
            </Button>
          )}
          {canViewSettings && (
            <Button asChild variant="outline" className="h-20 sm:w-40 flex-col">
              <Link href="/restaurant-admin/settings">
                <Settings className="h-6 w-6 mb-1" />
                Settings
              </Link>
            </Button>
          )}
          {canManageMenu && (
            <Button asChild variant="outline" className="h-20 sm:w-40 flex-col">
              <Link href="/restaurant-admin/menu">
                <Menu className="h-6 w-6 mb-1" />
                Manage Menu
              </Link>
            </Button>
          )}
          {canManageMenu && (
            <Button asChild variant="outline" className="h-20 sm:w-40 flex-col">
              <Link href="/restaurant-admin/menu/qr">
                <QrCode className="h-6 w-6 mb-1" />
                QR Code
              </Link>
            </Button>
          )}
          {canViewOrders && (
            <Button asChild variant="outline" className="h-20 sm:w-40 flex-col">
              <Link href="/restaurant-admin/orders">
                <Eye className="h-6 w-6 mb-1" />
                View Orders
              </Link>
            </Button>
          )}
        </div>

        {!canManageMenu && !canViewSettings && !canViewOrders && (
          <p className="text-secondary text-sm py-4">No quick actions available for your role.</p>
        )}
      </div>

      {/* Branch Overview for Brand Owners */}
      {isBrandOwner && branches.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="h-5 w-5 text-secondary" />
            <h2 className="text-xl font-semibold">Branch Overview</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {branches.map(branch => {
              const branchOrders = orders.filter(o => {
                const name = (o as any).restaurant_name || '';
                return name.toLowerCase().includes(branch.name.toLowerCase());
              });
              const branchRevenue = branchOrders.reduce((s: number, o: any) => s + parseFloat(o.total_price || '0'), 0);
              return (
                <Card key={branch.id} className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-4">
                    <p className="text-xs font-semibold text-secondary truncate">{branch.name}</p>
                    <p className="text-2xl font-bold text-secondary mt-1">{branchOrders.length}</p>
                    <p className="text-xs text-gray-400">Rs. {branchRevenue.toFixed(0)}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-10">
        <h2 className="text-xl font-semibold mb-4">Analytics</h2>
        <RestaurantAnalytics orders={orders} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardHeader className="flex flex-row justify-between items-center">
            <CardTitle>Recent Menu Items</CardTitle>
            {canManageMenu && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/restaurant-admin/menu">View All</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {menuItems.length > 0 ? (
              <div className="overflow-x-auto">
              <Table className="min-w-[420px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {menuItems.slice(0, 5).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>Rs. {item.price}</TableCell>
                      <TableCell>
                        <Badge variant={item.status ? "default" : "secondary"}>
                          {item.status ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            ) : (
              <p className="text-secondary py-8 text-center">No menu items yet.</p>
            )}
          </CardContent>
        </Card>

        {canManageMenu && (
          <Card>
            <CardHeader>
              <CardTitle>{restaurant?.venue_type === 'hotel' ? 'Room QR Code' : 'Table QR Code'}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <QrCode className="w-16 h-16 text-secondary mb-4" />
              <p className="text-gray-600 mb-6">
                Generate QR code for your {restaurant?.venue_type === 'hotel' ? 'rooms' : 'tables'} so customers can easily view the menu.
              </p>
              <Button asChild className="w-full max-w-xs">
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