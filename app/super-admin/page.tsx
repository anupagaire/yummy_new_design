'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Users, Building2, RefreshCw, AlertTriangle, Clock } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Restaurant {
  id: number;
  name: string;
  city?: string;
  address?: string;
  created_at?: string;
  users?: any[];
}

interface AdminSummary {
  id: number;
  fullName: string;
  email: string;
  restaurantName: string;
  role: string;
}

interface SubscriptionInfo {
  id?: number;
  plan?: { name: string };
  status?: string;
  start_date?: string;
  end_date?: string;
  is_currently_active?: boolean;
}

interface RestaurantSubscriptionDetail {
  id: number;
  name: string;
  city: string;
  status: boolean;
  table_count: number;
  current_subscription: SubscriptionInfo | string | null;
  latest_subscription: SubscriptionInfo | string | null;
  subscription_state: string | { is_active?: boolean; message?: string | null } | null;
}

function isSubInfo(v: SubscriptionInfo | string | null): v is SubscriptionInfo {
  return !!v && typeof v === 'object';
}

function getPlanName(sub: SubscriptionInfo | string | null): string {
  if (isSubInfo(sub)) return sub.plan?.name ?? '—';
  if (typeof sub === 'string' && sub) return sub;
  return '—';
}

function getEndDate(detail: RestaurantSubscriptionDetail): string | null {
  const cur = detail.current_subscription;
  if (isSubInfo(cur) && cur.end_date) return cur.end_date;
  const latest = detail.latest_subscription;
  if (isSubInfo(latest) && latest.end_date) return latest.end_date;
  return null;
}

function getIsActive(detail: RestaurantSubscriptionDetail): boolean {
  const cur = detail.current_subscription;
  if (isSubInfo(cur) && typeof cur.is_currently_active === 'boolean') return cur.is_currently_active;
  const state = detail.subscription_state;
  if (typeof state === 'string') return state.toLowerCase().includes('active');
  if (state && typeof state === 'object' && 'is_active' in (state as any)) return !!(state as any).is_active;
  return false;
}

function daysLeft(end: string | null) {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });
}

async function fetchWithConcurrency<T>(
  items: number[],
  worker: (id: number) => Promise<T | null>,
  concurrency = 6
): Promise<(T | null)[]> {
  const results: (T | null)[] = new Array(items.length).fill(null);
  let idx = 0;
  async function next(): Promise<void> {
    const current = idx++;
    if (current >= items.length) return;
    results[current] = await worker(items[current]).catch(() => null);
    return next();
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

export default function SuperAdminDashboard() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [recentAdmins, setRecentAdmins] = useState<AdminSummary[]>([]);
  const [subscriptions, setSubscriptions] = useState<RestaurantSubscriptionDetail[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/v1/restaurant/');
      const data = await res.json();
      
      const allRestaurants: Restaurant[] = Array.isArray(data) 
        ? data 
        : data.results || [];

      setRestaurants(allRestaurants);

      // Fetch subscription details for each restaurant
      const fetchedSubs = await fetchWithConcurrency(
        allRestaurants.map(r => r.id),
        async (id) => {
          try {
            const subRes = await apiFetch(`/api/v1/subscription/admin/restaurant-subscriptions/${id}/`);
            if (subRes.ok) {
              return await subRes.json();
            }
            return null;
          } catch {
            return null;
          }
        }
      );

      const mergedSubs = allRestaurants.map((r, i) => fetchedSubs[i] ?? {
        id: r.id,
        name: r.name,
        city: r.city ?? '',
        status: true,
        table_count: 0,
        current_subscription: null,
        latest_subscription: null,
        subscription_state: 'unknown',
      });
      setSubscriptions(mergedSubs);

      // Process admins
      const admins: AdminSummary[] = [];
      allRestaurants.forEach((r: any) => {
        if (r.users && Array.isArray(r.users)) {
          r.users.forEach((u: any) => {
            admins.push({
              id: u.id,
              fullName: `${u.first_name || ''} ${u.last_name || ''}`.trim() || 'N/A',
              email: u.email,
              restaurantName: r.name,
              role: u.role || 'admin',
            });
          });
        }
      });

      setRecentAdmins(admins.slice(0, 5));

    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const totalRestaurants = restaurants.length;

  // Calculate subscription stats
  const WINDOW_DAYS = 7;
  const activeCount = subscriptions.filter(d => getIsActive(d)).length;
  const expiringCount = subscriptions.filter(d => {
    const days = daysLeft(getEndDate(d));
    return getIsActive(d) && days !== null && days >= 0 && days <= WINDOW_DAYS;
  }).length;
  const expiredCount = subscriptions.filter(d => {
    const days = daysLeft(getEndDate(d));
    return !getIsActive(d) || (days !== null && days < 0);
  }).length;

  // Get expiring restaurants (sorted by soonest expiry)
  const expiringRestaurants = subscriptions
    .filter(d => {
      const days = daysLeft(getEndDate(d));
      return getIsActive(d) && days !== null && days >= 0 && days <= WINDOW_DAYS;
    })
    .sort((a, b) => {
      const da = getEndDate(a), db = getEndDate(b);
      if (!da) return 1;
      if (!db) return -1;
      return new Date(da).getTime() - new Date(db).getTime();
    })
    .slice(0, 5);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-secondary cinzel">
          Welcome back, Super Admin
        </h2>
        <p className="text-gray-600 mt-2">
          Here&apos;s what&apos;s happening across all venues you manage. Keep an eye on the latest stats and updates.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Restaurants</CardTitle>
            <Building2 className="h-5 w-5 text-secondary" />
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-secondary">{totalRestaurants}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active Subscriptions</CardTitle>
            <Clock className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-green-600">{activeCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Expiring in 7 days</CardTitle>
            <AlertTriangle className="h-5 w-5 text-orange-600" />
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-orange-600">{expiringCount}</p>
          </CardContent>
        </Card>

        
      </div>

      <div className="flex gap-4 flex-wrap">
        <Button asChild variant="outline">
          <Link href="/super-admin/users">
            <Users className="mr-2 h-5 w-5" />
            Manage Admins
          </Link>
        </Button>

        <Button asChild variant="outline">
          <Link href="/super-admin/subscription-info">
            <AlertTriangle className="mr-2 h-5 w-5" />
            View All Subscriptions
          </Link>
        </Button>

        <Button 
          onClick={fetchDashboardData} 
          variant="outline"
          disabled={loading}
        >
          <RefreshCw className={`mr-2 h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Restaurants */}
        <Card>
          <CardHeader className="flex flex-row justify-between items-center">
            <CardTitle>Recent Restaurants</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/super-admin/restaurants">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-8 text-secondary">Loading...</p>
            ) : restaurants.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Restaurant Name</TableHead>
                    <TableHead>City</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {restaurants.slice(0, 6).map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell>{r.city || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-secondary py-8 text-center">No restaurants found.</p>
            )}
          </CardContent>
        </Card>

        {/* Expiring Soon */}
        <Card className="border-orange-200">
          <CardHeader className="flex flex-row justify-between items-center">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
              <CardTitle className="text-orange-900">Expiring Soon (Next 7 days)</CardTitle>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/super-admin/subscription-info">View All</Link>



            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-8 text-secondary">Loading...</p>
            ) : expiringRestaurants.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Restaurant</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Days Left</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expiringRestaurants.map((sub) => {
                    const end = getEndDate(sub);
                    const days = daysLeft(end);
                    return (
                      <TableRow key={sub.id}>
                        <TableCell className="font-medium">{sub.name}</TableCell>
                        <TableCell>{getPlanName(sub.current_subscription)}</TableCell>
                        <TableCell>{fmtDate(end)}</TableCell>
                        <TableCell>
                          <span 
                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ${
                              days !== null && days <= 3 
                                ? 'bg-red-100 text-red-700' 
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {days !== null ? `${days}d` : '—'}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8">
                <Clock className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                <p className="text-secondary">No subscriptions expiring in the next 7 days</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Additional stats can go here */}
      </div>
    </div>
  );
}