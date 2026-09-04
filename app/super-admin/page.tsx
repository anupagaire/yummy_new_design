'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '@/components/ui/table';
import { Users, Building2, RefreshCw, AlertTriangle, Clock, ChevronRight, CheckCircle2 } from 'lucide-react';import { apiFetch } from '@/lib/api';
import { fmtDate as fmtDateShared } from '@/lib/utils';
interface Application {
  id: number;
  created_on: string;
  restaurant_name: string;
  owner_name: string;
  city: string;
  area: string;
  status: string;
 
}
interface Restaurant {
  id: number;
  name: string;
  city?: string;
  address?: string;
  created_at?: string;
  users?: any[];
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
  order_limit_reached?: boolean;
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



async function fetchAllRestaurantSubscriptions(
  maxPages = 20,
  cache: RequestCache = 'default'
): Promise<RestaurantSubscriptionDetail[]> {
  const all: RestaurantSubscriptionDetail[] = [];
  let nextPath: string | null =
    '/api/v1/subscription/admin/restaurant-subscriptions/?page_size=100';
  let pages = 0;

  while (nextPath && pages < maxPages) {
    const res = await apiFetch(nextPath, { cache });
    if (!res.ok) break;
    const data = await res.json();
    const results: RestaurantSubscriptionDetail[] = Array.isArray(data)
      ? data
      : (data.results ?? []);
    all.push(...results);
    const next = data.next;
    if (next && typeof next === 'string') {
      try {
        const u = new URL(next);
        nextPath = u.pathname + u.search;
      } catch {
        nextPath = null;
      }
    } else {
      nextPath = null;
    }
    pages += 1;
  }
  return all;
}

export default function SuperAdminDashboard() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [subscriptions, setSubscriptions] = useState<RestaurantSubscriptionDetail[]>([]);
  const [loading, setLoading] = useState(true);
const [pendingApplications, setPendingApplications] = useState<Application[]>([]);
const [loadingPending, setLoadingPending] = useState(false);

const fetchPendingApplications = async () => {
  setLoadingPending(true);
  try {
    const res = await apiFetch('/api/v1/admin/register-restaurant/?status=pending&page_size=5&ordering=-created_on');
    if (!res.ok) throw new Error('Failed to fetch pending applications');
    const data = await res.json();
    setPendingApplications(data.results || []);
  } catch (err) {
    console.error('Failed to fetch pending applications:', err);
  } finally {
    setLoadingPending(false);
  }
};
 const fetchDashboardData = async (bypassCache = false) => {
  setLoading(true);
  try {
    const subs = await fetchAllRestaurantSubscriptions(20, bypassCache ? 'no-store' : 'default');

    setRestaurants(
      subs.map((s) => ({
        id: s.id,
        name: s.name,
        city: s.city ?? '',
      }))
    );
    setSubscriptions(subs);
    
    // Also fetch pending applications
    await fetchPendingApplications();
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

  const WINDOW_DAYS = 7;
  const limitReachedCount = subscriptions.filter(d => d.order_limit_reached === true).length;
  const activeCount = subscriptions.filter(d => getIsActive(d)).length;
  const expiringCount = subscriptions.filter(d => {
    const days = daysLeft(getEndDate(d));
    return getIsActive(d) && days !== null && days >= 0 && days <= WINDOW_DAYS;
  }).length;
  const expiredCount = subscriptions.filter(d => {
    const days = daysLeft(getEndDate(d));
    return !getIsActive(d) || (days !== null && days < 0);
  }).length;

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

  // Mobile card view for expiring restaurants
  const ExpiringMobileCard = ({ sub }: { sub: RestaurantSubscriptionDetail }) => {
    const end = getEndDate(sub);
    const days = daysLeft(end);
    return (
      <div className="bg-white border border-orange-100 rounded-xl p-4 mb-3 shadow-sm">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm">{sub.name}</h4>
            <p className="text-xs text-gray-500">{getPlanName(sub.current_subscription)}</p>
          </div>
          <span 
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
              days !== null && days <= 3 
                ? 'bg-red-100 text-red-700' 
                : 'bg-orange-100 text-orange-700'
            }`}
          >
            {days !== null ? `${days}d left` : '—'}
          </span>
        </div>
        <div className="flex justify-between text-xs text-gray-600">
          <span>Expires: {fmtDateShared(end)}</span>
          <span className="text-orange-600 font-medium">⚠️ Expiring soon</span>
        </div>
      </div>
    );
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 space-y-4 sm:space-y-6 md:space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">
          Welcome back, Super Admin
        </h2>
        <p className="text-sm sm:text-base text-gray-600 max-w-2xl">
          Here&apos;s what&apos;s happening across all venues you manage. Keep an eye on the latest stats and updates.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-6">
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 pt-4">
            <CardTitle className="text-xs sm:text-sm font-medium text-gray-600">Total Restaurants</CardTitle>
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400 flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl md:text-4xl font-bold text-gray-900">{totalRestaurants}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 pt-4">
            <CardTitle className="text-xs sm:text-sm font-medium text-gray-600">Active Subscriptions</CardTitle>
            <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl md:text-4xl font-bold text-green-600">{activeCount}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 pt-4">
            <CardTitle className="text-xs sm:text-sm font-medium text-gray-600">Expiring in 7 days</CardTitle>
            <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-orange-600 flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl md:text-4xl font-bold text-orange-600">{expiringCount}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow hidden sm:block">
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 pt-4">
            <CardTitle className="text-xs sm:text-sm font-medium text-gray-600">Expired</CardTitle>
            <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-red-600 flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl md:text-4xl font-bold text-red-600">{expiredCount}</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 pt-4">
            <CardTitle className="text-xs sm:text-sm font-medium text-gray-600">Order Limit Reached</CardTitle>
            <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-red-600 flex-shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl sm:text-2xl md:text-4xl font-bold text-red-600">{limitReachedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2 sm:gap-3">
        <Button asChild variant="outline" size="sm" className="text-xs sm:text-sm">
          <Link href="/super-admin/users">
            <Users className="mr-1.5 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
            Manage Admins
          </Link>
        </Button>

        <Button asChild variant="outline" size="sm" className="text-xs sm:text-sm">
          <Link href="/super-admin/subscription-info">
            <AlertTriangle className="mr-1.5 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
            View All Subs
          </Link>
        </Button>

        <Button 
          onClick={() => fetchDashboardData(true)} 
          variant="outline"
          size="sm"
          disabled={loading}
          className="text-xs sm:text-sm"
        >
          <RefreshCw className={`mr-1.5 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
        {/* Recent Restaurants */}
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row justify-between items-center px-4 sm:px-6 pt-4 sm:pt-6">
            <CardTitle className="text-sm sm:text-base font-semibold">Recent Restaurants</CardTitle>
            <Button variant="ghost" size="sm" asChild className="text-xs sm:text-sm">
              <Link href="/super-admin/restaurant-applications" className="flex items-center gap-1">
                View All <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
            {loading ? (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 mx-auto text-gray-300 animate-spin" />
                <p className="mt-2 text-gray-500 text-sm">Loading...</p>
              </div>
            ) : restaurants.length > 0 ? (
              <div className="overflow-x-auto -mx-2 sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs sm:text-sm">Restaurant Name</TableHead>
                      <TableHead className="text-xs sm:text-sm hidden sm:table-cell">City</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {restaurants.slice(0, 6).map((r) => (
                      <TableRow key={r.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium text-xs sm:text-sm py-2 sm:py-3">
                          {r.name}
                          <span className="block sm:hidden text-xs text-gray-500 mt-0.5">
                            {r.city || '-'}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm hidden sm:table-cell">
                          {r.city || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8">
                <Building2 className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                <p className="text-gray-500 text-sm">No restaurants found.</p>
              </div>
            )}
          </CardContent>
        </Card>
{/* Pending Applications */}
<Card className="border-amber-200 shadow-sm hover:shadow-md transition-shadow">
  <CardHeader className="flex flex-row justify-between items-center px-4 sm:px-6 pt-4 sm:pt-6">
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Users className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 flex-shrink-0" />
      <CardTitle className="text-sm sm:text-base font-semibold text-amber-900">
        Pending Applications
      </CardTitle>
    </div>
    <Button variant="ghost" size="sm" asChild className="text-xs sm:text-sm">
      <Link href="/super-admin/restaurant-applications" className="flex items-center gap-1">
        View All <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
      </Link>
    </Button>
  </CardHeader>
  <CardContent className="px-3 sm:px-6 pb-4 sm:pb-6">
    {loadingPending || loading ? (
      <div className="text-center py-8">
        <RefreshCw className="h-8 w-8 mx-auto text-gray-300 animate-spin" />
        <p className="mt-2 text-gray-500 text-sm">Loading...</p>
      </div>
    ) : pendingApplications.length > 0 ? (
      <>
        {/* Desktop Table View */}
        <div className="hidden sm:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs sm:text-sm">Restaurant</TableHead>
                <TableHead className="text-xs sm:text-sm hidden md:table-cell">Owner</TableHead>
                <TableHead className="text-xs sm:text-sm hidden lg:table-cell">Location</TableHead>
                <TableHead className="text-xs sm:text-sm">Submitted</TableHead>
                <TableHead className="text-xs sm:text-sm text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingApplications.map((app) => (
                <TableRow key={app.id} className="hover:bg-amber-50">
                  <TableCell className="font-medium text-xs sm:text-sm py-2 sm:py-3">
                    {app.restaurant_name}
                    <span className="block sm:hidden text-xs text-gray-500 mt-0.5">
                      {app.owner_name}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs sm:text-sm hidden md:table-cell">
                    {app.owner_name}
                  </TableCell>
                  <TableCell className="text-xs sm:text-sm hidden lg:table-cell">
                    {app.city}{app.area ? `, ${app.area}` : ''}
                  </TableCell>
                  <TableCell className="text-xs sm:text-sm">
                    {new Date(app.created_on).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      asChild 
                      variant="outline" 
                      size="sm" 
                      className="text-xs border-amber-300 text-amber-700 hover:bg-amber-50"
                    >
                      <Link href={`/super-admin/restaurant-applications`}>
                        Review
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Card View */}
        <div className="sm:hidden space-y-3">
          {pendingApplications.map((app) => (
            <div key={app.id} className="bg-white border border-amber-100 rounded-xl p-4 shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-semibold text-gray-900 text-sm">{app.restaurant_name}</h4>
                  <p className="text-xs text-gray-500">{app.owner_name}</p>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                  Pending
                </span>
              </div>
              <div className="text-xs text-gray-600 mb-2">
                <span>{app.city}{app.area ? `, ${app.area}` : ''}</span>
                <span className="mx-2">•</span>
                <span>{new Date(app.created_on).toLocaleDateString()}</span>
              </div>
              <Button 
                asChild 
                variant="outline" 
                size="sm" 
                className="w-full text-xs border-amber-300 text-amber-700 hover:bg-amber-50"
              >
                <Link href="/super-admin/restaurant-applications">
                  Review Application
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </>
    ) : (
      <div className="text-center py-8">
        <CheckCircle2 className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-2 text-green-500" />
        <p className="text-gray-500 text-sm">No pending applications</p>
        <p className="text-xs text-gray-400 mt-1">All applications have been reviewed</p>
      </div>
    )}
  </CardContent>
</Card>
        {/* Expiring Soon */}
        <Card className="border-orange-200 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row justify-between items-center px-4 sm:px-6 pt-4 sm:pt-6">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-orange-600 flex-shrink-0" />
              <CardTitle className="text-sm sm:text-base font-semibold text-orange-900">
                Expiring Soon
              </CardTitle>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs sm:text-sm">
              <Link href="/super-admin/subscription-info" className="flex items-center gap-1">
                View All <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-3 sm:px-6 pb-4 sm:pb-6">
            {loading ? (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 mx-auto text-gray-300 animate-spin" />
                <p className="mt-2 text-gray-500 text-sm">Loading...</p>
              </div>
            ) : expiringRestaurants.length > 0 ? (
              <>
                {/* Desktop Table View */}
                <div className="hidden sm:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs sm:text-sm">Restaurant</TableHead>
                        <TableHead className="text-xs sm:text-sm hidden md:table-cell">Plan</TableHead>
                        <TableHead className="text-xs sm:text-sm">Expires</TableHead>
                        <TableHead className="text-xs sm:text-sm text-right">Days Left</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {expiringRestaurants.map((sub) => {
                        const end = getEndDate(sub);
                        const days = daysLeft(end);
                        return (
                          <TableRow key={sub.id} className="hover:bg-orange-50">
                            <TableCell className="font-medium text-xs sm:text-sm py-2 sm:py-3">
                              <span className="flex items-center gap-2 flex-wrap">
                                {sub.name}
                                {sub.order_limit_reached === true && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                    style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.25)' }}>
                                    <AlertTriangle size={10} /> Limit reached
                                  </span>
                                )}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs sm:text-sm hidden md:table-cell">
                              {getPlanName(sub.current_subscription)}
                            </TableCell>
                            <TableCell className="text-xs sm:text-sm">{fmtDateShared(end)}</TableCell>
                            <TableCell className="text-right">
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
                </div>

                {/* Mobile Card View */}
                <div className="sm:hidden space-y-3">
                  {expiringRestaurants.map((sub) => (
                    <ExpiringMobileCard key={sub.id} sub={sub} />
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <Clock className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-2 text-gray-300" />
                <p className="text-gray-500 text-sm">No subscriptions expiring in the next 7 days</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}