'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Star, MapPin, UtensilsCrossed, ArrowRight, Clock, TrendingUp, Filter, AlertCircle, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';

/** Generate a URL-safe slug from restaurant name + id. */
function restaurantSlug(r: { id: number; name: string }) {
  const slug = r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `/restaurants/${r.id}-${slug}`;
}

interface Restaurant {
  id: number;
  name: string;
  city: string;
  address: string;
  venue_type: 'restaurant' | 'hotel';
  cover_photo?: { photo_url: string; alt?: string } | null;
  categories_count: number;
  menus_count: number;
  rating_average?: number;
  rating_count?: number;
  view_count: number;
}

interface Order {
  id: number;
  restaurant?: number;
  restaurant_name: string;
  created_on: string;
}

const COLORS = {
  primary:   '#513012',
  secondary: '#f5ede4',
  accent:    '#b8936a',
};

export default function ExplorePage() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [visitedIds, setVisitedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    document.title = 'Explore Restaurants';
  }, []);

  // Fetch restaurants
  useEffect(() => {
    const fetchRestaurants = async () => {
      try {
        const res = await apiFetch('/api/v1/restaurant/?status=true&page_size=100');
        if (!res.ok) throw new Error(`Failed to fetch restaurants (${res.status})`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) throw new Error('API returned non-JSON response');
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.results ?? []);
        setRestaurants(list);
        setError('');
      } catch (e: any) {
        setError(e?.message || 'Failed to load restaurants');
      } finally {
        setLoading(false);
      }
    };
    fetchRestaurants();
  }, []);

  // Fetch user's orders to identify visited restaurants
  useEffect(() => {
    const fetchVisited = async () => {
      try {
        const res = await apiFetch('/api/v1/my-orders/?page_size=100');
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const data = await res.json();
        const orders: Order[] = Array.isArray(data) ? data : (data.data ?? data.results ?? []);
        const ids = new Set(orders.map(o => o.restaurant).filter(Boolean) as number[]);
        setVisitedIds(ids);
      } catch { /* ignore */ }
    };
    fetchVisited();
  }, []);

  // Filter and sort
  const filtered = useMemo(() => {
    let list = restaurants;

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.address?.toLowerCase().includes(q)
      );
    }

    // Filter
    if (activeFilter === 'visited') {
      list = list.filter(r => visitedIds.has(r.id));
    } else if (activeFilter === 'top_rated') {
      list = [...list].sort((a, b) => (b.rating_average ?? 0) - (a.rating_average ?? 0));
    } else if (activeFilter === 'popular') {
      list = [...list].sort((a, b) => b.view_count - a.view_count);
    }

    return list;
  }, [restaurants, searchQuery, activeFilter, visitedIds]);

  const visitedRestaurants = restaurants.filter(r => visitedIds.has(r.id));

  const FILTERS = [
    { value: 'all',        label: 'All',           icon: UtensilsCrossed },
    { value: 'visited',    label: 'Visited',        icon: Clock },
    { value: 'top_rated',  label: 'Top Rated',      icon: Star },
    { value: 'popular',    label: 'Popular',        icon: TrendingUp },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64 bg-gray-200" />
          <Skeleton className="h-4 w-48 bg-gray-200" />
        </div>
        <Skeleton className="h-12 w-full bg-gray-200 rounded-2xl" />
        <div className="flex gap-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-24 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <Skeleton className="h-36 w-full bg-gray-200" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-5 w-3/4 bg-gray-200" />
                <Skeleton className="h-3 w-1/2 bg-gray-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: COLORS.primary }}>
          Explore Restaurants
        </h1>
        <p className="text-sm mt-1" style={{ color: COLORS.accent }}>
          Discover great food around you
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
          <button onClick={() => { setError(''); setLoading(true); window.location.reload(); }} className="ml-auto underline">Retry</button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: COLORS.accent }} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search restaurants, cities..."
          className="w-full pl-10 pr-4 py-3 rounded-2xl border text-sm focus:outline-none focus:ring-2 transition-all bg-white"
          style={{ borderColor: `${COLORS.accent}40` }}
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            ✕
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {FILTERS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            onClick={() => setActiveFilter(value)}
            className="flex items-center gap-1.5 shrink-0 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
            style={{
              background: activeFilter === value ? COLORS.primary : '#f3f4f6',
              color: activeFilter === value ? '#fff' : '#6b7280',
            }}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* Visited section */}
      {activeFilter === 'all' && visitedRestaurants.length > 0 && (
        <div>
          <h2 className="font-bold text-base mb-3" style={{ color: COLORS.primary }}>
            Your Favorites
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {visitedRestaurants.map(r => (
              <div
                key={r.id}
                onClick={() => router.push(restaurantSlug(r))}
                className="shrink-0 w-48 bg-white rounded-2xl border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md transition-all group"
              >
                <div className="h-24 relative overflow-hidden bg-gray-100">
                  {r.cover_photo?.photo_url ? (
                    <img src={r.cover_photo.photo_url} alt={r.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: '#fdf6ec' }}>
                      <UtensilsCrossed size={24} style={{ color: COLORS.accent }} />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 backdrop-blur-sm"
                    style={{ color: COLORS.primary }}>
                    ✓ Visited
                  </div>
                </div>
                <div className="p-3">
                  <p className="font-semibold text-sm truncate" style={{ color: COLORS.primary }}>{r.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: COLORS.accent }}>{r.city}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Restaurant grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-base" style={{ color: COLORS.primary }}>
            {activeFilter === 'all' ? 'All Restaurants' : FILTERS.find(f => f.value === activeFilter)?.label}
          </h2>
          <span className="text-xs" style={{ color: COLORS.accent }}>{filtered.length} found</span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-dashed"
            style={{ borderColor: `${COLORS.accent}30`, background: '#fffdf8' }}>
            <UtensilsCrossed size={40} className="mb-3 opacity-30" style={{ color: COLORS.primary }} />
            <p className="font-medium" style={{ color: '#9a7458' }}>
              {searchQuery ? 'No restaurants match your search' : 'No restaurants found'}
            </p>
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="mt-2 text-xs underline" style={{ color: COLORS.primary }}>
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map(r => (
              <div
                key={r.id}
                onClick={() => router.push(restaurantSlug(r))}
                className="bg-white rounded-2xl border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md transition-all group"
              >
                {/* Cover */}
                <div className="h-36 relative overflow-hidden bg-gray-100">
                  {r.cover_photo?.photo_url ? (
                    <img src={r.cover_photo.photo_url} alt={r.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: '#fdf6ec' }}>
                      <UtensilsCrossed size={32} style={{ color: COLORS.accent }} />
                    </div>
                  )}
                  {visitedIds.has(r.id) && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/90 backdrop-blur-sm"
                      style={{ color: COLORS.primary }}>
                      ✓ Visited
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-base truncate" style={{ color: COLORS.primary }}>{r.name}</h3>
                      <div className="flex items-center gap-1.5 mt-1">
                        <MapPin size={12} style={{ color: COLORS.accent }} />
                        <span className="text-xs" style={{ color: COLORS.accent }}>{r.city}</span>
                      </div>
                    </div>
                    {r.rating_average != null && r.rating_average > 0 && (
                      <div className="flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg" style={{ background: '#fef3e2' }}>
                        <Star size={12} className="fill-amber-400 text-amber-400" />
                        <span className="text-xs font-bold" style={{ color: '#b45309' }}>
                          {r.rating_average.toFixed(1)}
                        </span>
                        {r.rating_count != null && (
                          <span className="text-[10px]" style={{ color: '#b45309' }}>({r.rating_count})</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100">
                    <span className="text-xs" style={{ color: COLORS.accent }}>
                      {r.menus_count} items
                    </span>
                    <span className="w-1 h-1 rounded-full bg-gray-300" />
                    <span className="text-xs capitalize" style={{ color: COLORS.accent }}>
                      {r.venue_type}
                    </span>
                    <ArrowRight size={14} className="ml-auto transition-transform group-hover:translate-x-1" style={{ color: COLORS.accent }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
