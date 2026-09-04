'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Star, MapPin, UtensilsCrossed, ArrowRight, Clock, TrendingUp, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

/** Generate URL-safe slug from restaurant name only */
function restaurantSlug(r: { name: string }) {
  const slug = r.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `/restaurants/${slug}`;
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
  primary: '#513012',
  secondary: '#f5ede4',
  accent: '#b8936a',
  lightBg: '#fdfaf7',
};

const PAGE_SIZE = 24;

export default function ExplorePage() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [visitedIds, setVisitedIds] = useState<Set<number>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);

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

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.address?.toLowerCase().includes(q)
      );
    }

    if (activeFilter === 'visited') {
      list = list.filter(r => visitedIds.has(r.id));
    } else if (activeFilter === 'top_rated') {
      list = [...list].sort((a, b) => (b.rating_average ?? 0) - (a.rating_average ?? 0));
    } else if (activeFilter === 'popular') {
      list = [...list].sort((a, b) => b.view_count - a.view_count);
    }

    return list;
  }, [restaurants, searchQuery, activeFilter, visitedIds]);

  // Pagination
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginatedRestaurants = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Reset to page 1 when filter/search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeFilter]);

  const visitedRestaurants = restaurants.filter(r => visitedIds.has(r.id));

  const FILTERS = [
    { value: 'all', label: 'All', icon: UtensilsCrossed },
    { value: 'visited', label: 'Visited', icon: Clock },
    { value: 'top_rated', label: 'Top Rated', icon: Star },
    { value: 'popular', label: 'Popular', icon: TrendingUp },
  ];

  if (loading) {
    return (
      <div className="max-w-full mx-auto px-4 py-6 space-y-8">
        <div className="space-y-2">
          <Skeleton className="h-10 w-64 bg-gray-200" />
          <Skeleton className="h-5 w-48 bg-gray-200" />
        </div>
        <Skeleton className="h-14 w-full bg-gray-200 rounded-2xl" />
        <div className="flex gap-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-11 w-28 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-0">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white border border-gray-100 overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full bg-gray-200" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-5 w-3/4 bg-gray-200" />
                <Skeleton className="h-3 w-1/2 bg-gray-200" />
                <Skeleton className="h-3 w-1/3 bg-gray-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: COLORS.lightBg }}>
      <div className="max-w-full mx-auto py-4 sm:py-6 space-y-6">
        
        {/* Header */}
        <div className="px-4 sm:px-6 md:px-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Explore Restaurants
          </h1>
          <p className="text-sm text-black/60">
            Discover great food around you
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="px-4 sm:px-6 md:px-8">
            <div className="flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
              <button 
                onClick={() => { setError(''); setLoading(true); window.location.reload(); }} 
                className="ml-auto underline font-medium hover:text-red-900"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="px-4 sm:px-6 md:px-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-black/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants, cities, or cuisines..."
              className="w-full pl-10 pr-10 py-3 rounded-xl border text-sm text-black focus:outline-none focus:ring-2 transition-all bg-white"
              style={{ 
                borderColor: searchQuery ? '#000000' : 'rgba(0,0,0,0.1)',
                boxShadow: searchQuery ? '0 0 0 3px rgba(0,0,0,0.05)' : 'none'
              }}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-black/30 hover:text-black/60 p-1"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="px-4 sm:px-6 md:px-8">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {FILTERS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setActiveFilter(value)}
                className="flex items-center gap-1.5 shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200"
                style={{
                  background: activeFilter === value ? '#000000' : '#ffffff',
                  color: activeFilter === value ? '#ffffff' : '#000000',
                  boxShadow: activeFilter === value ? '0 2px 8px rgba(0,0,0,0.15)' : '0 1px 3px rgba(0,0,0,0.06)',
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Visited Section */}
        {activeFilter === 'all' && visitedRestaurants.length > 0 && (
          <div className="px-4 sm:px-6 md:px-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-black">Your Favorites</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/5 text-black/50">
                  {visitedRestaurants.length}
                </span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                {visitedRestaurants.map(r => (
                  <div
                    key={r.id}
                    onClick={() => router.push(restaurantSlug(r))}
                    className="shrink-0 w-48 bg-white rounded-xl border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md transition-all duration-300 group"
                  >
                    <div className="h-28 relative overflow-hidden bg-gray-100">
                      {r.cover_photo?.photo_url ? (
                        <img 
                          src={r.cover_photo.photo_url} 
                          alt={r.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ background: COLORS.secondary }}>
                          <UtensilsCrossed size={24} style={{ color: COLORS.accent }} />
                        </div>
                      )}
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[8px] font-bold bg-white/95 backdrop-blur-sm shadow-sm text-black">
                        ✓ Visited
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="font-bold text-xs truncate text-black">{r.name}</p>
                      <p className="text-[10px] mt-0.5 text-black/50">{r.city}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Restaurant Grid - FULL WIDTH, NO GAP */}
        <div className="space-y-3">
          <div className="px-4 sm:px-6 md:px-8 flex items-center justify-between">
            <h2 className="text-base font-bold text-black">
              {activeFilter === 'all' ? 'All Restaurants' : FILTERS.find(f => f.value === activeFilter)?.label}
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-white shadow-sm text-black/50">
              {filtered.length}
            </span>
          </div>

          {paginatedRestaurants.length === 0 ? (
            <div className="px-4 sm:px-6 md:px-8">
              <div className="flex flex-col items-center justify-center py-16 rounded-2xl border-2 border-dashed bg-white/50"
                style={{ borderColor: 'rgba(0,0,0,0.08)' }}>
                <UtensilsCrossed size={40} className="mb-3 opacity-30 text-black" />
                <p className="text-base font-medium text-black">
                  {searchQuery ? 'No restaurants match' : 'No restaurants found'}
                </p>
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="mt-2 text-xs font-medium underline text-black/50">
                    Clear search
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-0">
                {paginatedRestaurants.map(r => (
                  <div
                    key={r.id}
                    onClick={() => router.push(restaurantSlug(r))}
                    className="group bg-white border border-gray-100 overflow-hidden cursor-pointer hover:shadow-lg transition-all duration-300 hover:z-10 hover:-translate-y-0.5"
                  >
                    {/* Cover Image */}
                    <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
                      {r.cover_photo?.photo_url ? (
                        <img 
                          src={r.cover_photo.photo_url} 
                          alt={r.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ background: COLORS.secondary }}>
                          <UtensilsCrossed size={28} style={{ color: COLORS.accent }} />
                        </div>
                      )}
                      
                      {/* Visited Badge */}
                      {visitedIds.has(r.id) && (
                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-bold bg-white/95 backdrop-blur-sm shadow-sm text-black">
                          ✓ Visited
                        </div>
                      )}

                      {/* Rating Badge */}
                      {r.rating_average != null && r.rating_average > 0 && (
                        <div className="absolute top-2 right-2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/95 backdrop-blur-sm shadow-sm">
                          <Star size={9} className="fill-amber-400 text-amber-400" />
                          <span className="text-[9px] font-bold text-black">
                            {r.rating_average.toFixed(1)}
                          </span>
                        </div>
                      )}

                      {/* Venue Type Badge */}
                      <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-full text-[7px] font-medium uppercase tracking-wide bg-black/60 backdrop-blur-sm text-white">
                        {r.venue_type === 'restaurant' ? '🍽️' : '🏨'}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-2.5 space-y-1">
                      <h3 className="font-bold text-xs line-clamp-1 text-black group-hover:text-[#6b3a1a] transition-colors">
                        {r.name}
                      </h3>
                      
                      <div className="flex items-center gap-1">
                        <MapPin size={10} className="shrink-0 text-black/40" />
                        <span className="text-[10px] line-clamp-1 text-black/50">
                          {r.city}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100">
                        <span className="text-[9px] text-black/40">
                          {r.menus_count} items
                        </span>
                        <span className="w-0.5 h-0.5 rounded-full bg-gray-300" />
                        <span className="text-[9px] flex items-center gap-0.5 text-black/40">
                          <TrendingUp size={8} />
                          {r.view_count || 0}
                        </span>
                        <ArrowRight size={10} className="ml-auto transition-transform group-hover:translate-x-1 text-black/30" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-4 sm:px-6 md:px-8 pt-4 border-t border-black/5">
                  <div className="flex items-center justify-between">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled={currentPage === 1} 
                      onClick={() => setCurrentPage(p => p - 1)} 
                      className="border-black/20 text-black hover:bg-black/5"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </Button>
                    
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        
                        return (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                              currentPage === pageNum 
                                ? 'bg-black text-white' 
                                : 'text-black/50 hover:bg-black/5'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                      {totalPages > 5 && currentPage < totalPages - 2 && (
                        <>
                          <span className="text-black/30">…</span>
                          <button
                            onClick={() => setCurrentPage(totalPages)}
                            className="w-8 h-8 rounded-lg text-sm font-medium text-black/50 hover:bg-black/5 transition-colors"
                          >
                            {totalPages}
                          </button>
                        </>
                      )}
                    </div>
                    
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled={currentPage === totalPages} 
                      onClick={() => setCurrentPage(p => p + 1)} 
                      className="border-black/20 text-black hover:bg-black/5"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}