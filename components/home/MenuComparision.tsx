'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { MapPin, X, LocateFixed } from 'lucide-react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const HOME_LIMIT = 6;
const PAGE_SIZE = 12;
const RADIUS_OPTIONS = [2, 5, 10, 25, 50];

interface MenuSearchResult {
  id: number;
  restaurant: number;
  name: string;
  description: string;
  price: string;
  price_with_vat?: string | null;
  vat_percentage?: number | null;
  status: boolean;
  rating_average: string;
  rating_count: number;
  photos: { id: number; photo_url: string; alt: string }[];
  distance_km?: number;
  restaurant_name?: string;
  restaurant_city?: string;
  restaurant_cover_photo?: { photo_url: string; alt: string } | null;
  restaurant_accepts_online?: boolean;
}

interface EnrichedResult extends MenuSearchResult {
  restaurantName: string;
  restaurantCity: string;
  restaurantPhoto: string | null;
  restaurantSlug: string;
  ratingNum: number;
  priceNum: number;
  priceWithVat: number;
  vatPct: number;
  acceptsOnline: boolean;
}

export interface CartableItem {
  id: number;
  name: string;
  description: string;
  price: number;
  price_with_vat?: number;
  vat_percentage?: number;
  image: string | null;
  category?: string;
}

type SortKey = 'rating' | 'price_low' | 'price_high';

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL?.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}


function StarRow({ rating, count }: { rating: number; count: number }) {
  return (
    <div className="flex items-center gap-1">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className="text-sm" style={{ color: s <= Math.round(rating) ? 'accent' : '#e5e7eb' }}>
            ★
          </span>
        ))}
      </div>
      {count > 0 && (
        <span className="text-[10px] text-primary/50">
          {rating.toFixed(1)} ({count})
        </span>
      )}
    </div>
  );
}

function SortButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
        active
          ? 'bg-primary text-white border-primary'
          : 'bg-white border-gray-200 text-gray-600 hover:border-primary hover:text-primary'
      }`}
    >
      {children}
    </button>
  );
}

function MenuCard({
  r,
  rank,
}: {
  r: EnrichedResult;
  rank: number;
  qty: number;
  onAdd: () => void;
  onUpdateQty: (delta: number) => void;
}) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-md hover:border-accent/40 transition-all group">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
          rank === 0
            ? 'bg-accent text-primary'
            : rank === 1
            ? 'bg-gray-300 text-gray-700'
            : rank === 2
            ? 'bg-accent/70 text-primary'
            : 'bg-gray-100 text-primary/60'
        }`}
      >
        {rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : `#${rank + 1}`}
      </div>

      <Link href={`/restaurants/${r.restaurantSlug}`} className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0">
        {r.restaurantPhoto ? (
          <Image src={r.restaurantPhoto} alt={r.restaurantName} fill className="object-cover" sizes="64px" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">🍽️</div>
        )}
      </Link>

      <Link href={`/restaurants/${r.restaurantSlug}`} className="flex-1 min-w-0">
        <p className="font-semibold text-primary text-sm group-hover:underline truncate">{r.restaurantName}</p>
        <p className="text-xs text-primary/60 mb-1">
          📍 {r.restaurantCity} · <span className="text-primary/80 font-medium">{r.name}</span>
          {r.distance_km != null && (
            <span className="ml-1.5 text-secondary font-semibold">· {r.distance_km.toFixed(1)} km</span>
          )}
        </p>
        {r.description && <p className="text-xs text-primary/50 truncate">{r.description}</p>}
        <div className="mt-1">
          {r.rating_count > 0 ? (
            <StarRow rating={r.ratingNum} count={r.rating_count} />
          ) : (
            <span className="text-[10px] text-primary/40">No ratings yet</span>
          )}
        </div>
      </Link>

      <div className="text-right shrink-0 flex flex-col items-end gap-2">
        <div>
          <p className="text-sm font-bold text-primary">Rs. {r.priceNum.toLocaleString()}</p>
          {r.vatPct > 0 && (
            <p className="text-[9px] text-primary/40 font-medium">+ {r.vatPct}% VAT</p>
          )}
        </div>
        {r.acceptsOnline && r.restaurantSlug && (
          <button
            onClick={() => {
              const cartKey = 'qr_menu_cart';
              try {
                const existing = JSON.parse(localStorage.getItem(cartKey) || '[]');
                const found = existing.find((c: any) => c.item?.id === r.id);
                if (found) {
                  found.quantity += 1;
                } else {
                  existing.push({
                    item: {
                      id: r.id,
                      name: r.name,
                      description: r.description || '',
                      price: r.priceNum,
                      price_with_vat: r.priceWithVat,
                      vat_percentage: r.vatPct,
                      image: r.restaurantPhoto,
                      category: r.restaurantName,
                    },
                    quantity: 1,
                  });
                }
                localStorage.setItem(cartKey, JSON.stringify(existing));
              } catch { /* ignore */ }
              router.push(`/restaurants/${r.restaurantSlug}/menu`);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
            style={{ background: '#513012' }}
          >
            🛒 Order
          </button>
        )}
      </div>
    </div>
  );
}

const QUICK_SEARCHES = ['Momo', 'Chowmein', 'Pizza', 'Burger', 'Thali', 'Sekuwa', 'Buff', 'Pasta'];

interface MenuComparisonProps {
  isHomePage?: boolean;
  initialQuery?: string;
  getQty?: (itemId: number) => number;
  onAdd?: (item: CartableItem) => void;
  onUpdateQty?: (itemId: number, delta: number) => void;

  // --- City Filtering Props ---
  selectedCity?: string;
  onCityChange?: (city: string) => void;
  availableCities?: string[];
}

export default function MenuComparison({
  isHomePage = true,
  initialQuery = '',
  getQty,
  onAdd,
  onUpdateQty,
  selectedCity: externalSelectedCity,
  onCityChange: externalOnCityChange,
  availableCities: externalAvailableCities = [],
}: MenuComparisonProps) {
  const [internalSelectedCity, setInternalSelectedCity] = useState('');
  const [internalAvailableCities, setInternalAvailableCities] = useState<string[]>([]);

  const selectedCity = externalSelectedCity !== undefined ? externalSelectedCity : internalSelectedCity;
  const onCityChange = externalOnCityChange || setInternalSelectedCity;
  const availableCities = externalAvailableCities.length > 0 ? externalAvailableCities : internalAvailableCities;

  const [query, setQuery] = useState(initialQuery);
  const [rawResults, setRawResults] = useState<EnrichedResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState('');
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('rating');
  const [page, setPage] = useState(1);

  // ── Proximity ("Near Me") state ──
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [radius, setRadius] = useState(10);
  const [nearMeActive, setNearMeActive] = useState(false);
  const [nearMeLoading, setNearMeLoading] = useState(false);

  // Fetch available cities if not provided externally
  useEffect(() => {
    if (externalAvailableCities.length === 0 && internalAvailableCities.length === 0) {
      const fetchCities = async () => {
        try {
          const res = await fetch(`${BASE_URL}/api/v1/restaurant/?status=true&page_size=200`, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            const cities = [...new Set((data.results ?? []).map((r: any) => r.city).filter(Boolean))].sort();
            setInternalAvailableCities(cities as string[]);
          }
        } catch {
          // ignore
        }
      };
      fetchCities();
    }
  }, [externalAvailableCities.length, internalAvailableCities.length]);

  // City filter is client-side only (backend doesn't filter menu search by city directly,
  // it filters by proximity instead) — kept as-is for non-proximity mode.
  const allResults = useMemo(() => {
    if (nearMeActive) return rawResults; // proximity mode: trust backend's distance ordering fully
    if (!selectedCity) return rawResults;
    return rawResults.filter((r) => r.restaurantCity.toLowerCase() === selectedCity.toLowerCase());
  }, [rawResults, selectedCity, nearMeActive]);

  const sorted = useMemo(() => {
    if (nearMeActive) return allResults; // keep backend's distance/relevance order
    return [...allResults].sort((a, b) => {
      if (sortBy === 'price_low') return a.priceNum - b.priceNum;
      if (sortBy === 'price_high') return b.priceNum - a.priceNum;
      return b.ratingNum - a.ratingNum;
    });
  }, [allResults, sortBy, nearMeActive]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = isHomePage
    ? sorted.slice(0, HOME_LIMIT)
    : sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const fetchResults = useCallback(async (term: string, lat?: number | null, lng?: number | null, rad?: number) => {
    setLoading(true);
    setError('');
    setRawResults([]);
    setSearched(term);
    setPage(1);

    try {
      const params = new URLSearchParams({ q: term, page_size: '200' });
      if (lat != null && lng != null) {
        params.set('lat', String(lat));
        params.set('lng', String(lng));
        params.set('radius', String(rad ?? radius));
      }

      const res = await fetch(`${BASE_URL}/api/v1/menu/search/?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();

      const menus: MenuSearchResult[] = (data.results ?? []).filter(
        (m: MenuSearchResult) => m.status
      );

      if (menus.length === 0) { setLoading(false); return; }

      // Restaurant name/city/cover arrive flattened on each search result —
      // no per-restaurant detail fetches needed.
      const enriched: EnrichedResult[] = menus.map((m) => {
        const restaurantName = m.restaurant_name || `Restaurant #${m.restaurant}`;
        const restaurantCity = m.restaurant_city || '';
        const ratingNum = parseFloat(m.rating_average) || 0;
        const priceNum = parseFloat(m.price) || 0;
        const priceWithVat = m.price_with_vat ? parseFloat(m.price_with_vat) : priceNum;
        const vatPct = parseFloat(String(m.vat_percentage ?? 0));
        const menuPhoto = resolvePhoto(m.photos?.[0]?.photo_url);
        const coverPhoto = resolvePhoto(m.restaurant_cover_photo?.photo_url ?? null);
        return {
          ...m,
          restaurantName,
          restaurantCity,
          restaurantPhoto: menuPhoto ?? coverPhoto,
          restaurantSlug: m.restaurant_name ? toSlug(m.restaurant_name) : '',
          priceWithVat,
          vatPct,
          ratingNum,
          priceNum,
          acceptsOnline: m.restaurant_accepts_online ?? true,
        };
      });

      setRawResults(enriched);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [radius]);

  useEffect(() => {
    if (initialQuery.trim()) {
      fetchResults(initialQuery.trim());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSearch = (term?: string) => {
    const t = (term ?? query).trim();
    if (!t) return;
    fetchResults(t, nearMeActive ? userLat : null, nearMeActive ? userLng : null, radius);
  };

  const handleQuick = (term: string) => {
    setQuery(term);
    fetchResults(term, nearMeActive ? userLat : null, nearMeActive ? userLng : null, radius);
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setNearMeLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserLat(lat);
        setUserLng(lng);
        setNearMeActive(true);
        setNearMeLoading(false);
        onCityChange(''); // mutually exclusive with city filter
        if (searched) fetchResults(searched, lat, lng, radius);
      },
      () => {
        setNearMeLoading(false);
        alert('Could not get your location. Please try again or use city filter.');
      }
    );
  };

  const handleRadiusChange = (km: number) => {
    setRadius(km);
    if (nearMeActive && searched) {
      fetchResults(searched, userLat, userLng, km);
    }
  };

  const clearNearMe = () => {
    setNearMeActive(false);
    setUserLat(null);
    setUserLng(null);
    if (searched) fetchResults(searched);
  };

  const handleCitySelect = (city: string) => {
    setNearMeActive(false);
    setUserLat(null);
    setUserLng(null);
    onCityChange(city);
  };

  return (
    <section id="compare" className={`px-6 bg-[#fdf8f3] ${isHomePage ? 'py-16' : 'py-8'}`}>
      <div className="max-w-4xl mx-auto">

        {isHomePage && (
          <div className="text-center mb-10">
            <span className="inline-block bg-accent/15 text-primary text-xs font-semibold tracking-widest uppercase px-4 py-1.5 rounded-full mb-4">
              Menu Finder
            </span>
            <h2 className="text-3xl md:text-4xl font-serif text-primary mb-3">
              Find the Best <span className="text-secondary italic">Dish</span> Near You
            </h2>
            <p className="text-primary/60 text-sm max-w-md mx-auto">
              Search any dish and compare it across restaurants — ranked by rating or price.
            </p>
          </div>
        )}

        {/* Near Me + City Filter UI */}
        <div className="flex flex-wrap justify-center items-center gap-2 mb-3">
          <button
            onClick={nearMeActive ? clearNearMe : handleNearMe}
            disabled={nearMeLoading}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold border transition-all disabled:opacity-60 ${
              nearMeActive
                ? 'bg-secondary text-white border-secondary'
                : 'bg-accent/15 text-primary border-accent/40 hover:bg-accent/25'
            }`}
          >
            <LocateFixed size={13} className={nearMeLoading ? 'animate-pulse' : ''} />
            {nearMeLoading ? 'Detecting...' : nearMeActive ? 'Near Me (on)' : 'Near Me'}
          </button>

          {availableCities.length > 0 && !nearMeActive && (
            selectedCity ? (
              <span className="bg-primary/5 text-primary text-sm px-4 py-1.5 rounded-full flex items-center gap-2 border border-primary/10">
                <MapPin size={13} className="text-secondary" />
                Showing menus in <strong>{selectedCity}</strong>
                <button
                  onClick={() => onCityChange('')}
                  className="ml-1 hover:text-secondary transition-colors"
                >
                  <X size={13} />
                </button>
              </span>
            ) : (
              <select
                value=""
                onChange={(e) => handleCitySelect(e.target.value)}
                className="bg-white border border-gray-200 text-sm text-gray-600 rounded-full px-4 py-1.5 focus:outline-none focus:ring-2 focus:ring-secondary/30 cursor-pointer hover:border-primary/30 transition-colors"
              >
                <option value="" disabled>📍 Filter by City</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            )
          )}
        </div>

        {/* Radius selector — only when Near Me is active */}
        {nearMeActive && (
          <div className="flex flex-wrap justify-center items-center gap-1.5 mb-4">
            <span className="text-xs text-primary/50 font-medium mr-1">Radius:</span>
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                onClick={() => handleRadiusChange(km)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                  radius === km
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white border-gray-200 text-gray-600 hover:border-primary/40'
                }`}
              >
                {km}km
              </button>
            ))}
          </div>
        )}

        {/* Search bar */}
        <div className="flex gap-2 mb-4">
          <div className="flex-1 relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/40 text-lg">🔍</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search a dish... e.g. Momo, Pizza, Thali"
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30 shadow-sm"
            />
          </div>
          <button
            onClick={() => handleSearch()}
            disabled={loading || !query.trim()}
            className="bg-secondary text-white px-6 py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40 hover:bg-[#16283d] transition-colors shadow-sm whitespace-nowrap"
          >
            {loading ? '...' : 'Compare'}
          </button>
        </div>

        {/* Quick searches */}
        <div className="flex flex-wrap gap-2 mb-6">
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              onClick={() => handleQuick(term)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-gray-600 hover:border-primary/40 hover:text-primary transition-colors"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Sort controls — hidden while Near Me is active (backend controls order by distance) */}
        {allResults.length > 0 && !nearMeActive && (
          <div className="flex items-center gap-2 mb-5 flex-wrap">
            <span className="text-xs text-primary/50 font-medium">Sort by:</span>
            <SortButton active={sortBy === 'rating'} onClick={() => { setSortBy('rating'); setPage(1); }}>
              ⭐ Top Rated
            </SortButton>
            <SortButton active={sortBy === 'price_low'} onClick={() => { setSortBy('price_low'); setPage(1); }}>
              💰 Price: Low to High
            </SortButton>
            <SortButton active={sortBy === 'price_high'} onClick={() => { setSortBy('price_high'); setPage(1); }}>
              💰 Price: High to Low
            </SortButton>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white rounded-2xl animate-pulse border border-gray-100" />
            ))}
            <p className="text-center text-xs text-primary/50 mt-2">Searching across all restaurants...</p>
          </div>
        )}

        {/* Error */}
        {error && <p className="text-center text-secondary text-sm py-8">{error}</p>}

        {/* No results */}
        {!loading && searched && allResults.length === 0 && !error && (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🍽️</p>
            <p className="text-primary/60 text-sm">
              {nearMeActive
                ? `No restaurants within ${radius}km serve `
                : selectedCity
                ? `No restaurants in ${selectedCity} serve `
                : `No restaurants serve `}
              <strong>&quot;{searched}&quot;</strong> right now.
            </p>
            {nearMeActive ? (
              <button
                onClick={clearNearMe}
                className="mt-3 text-sm text-secondary underline hover:text-[#c62d39]"
              >
                Clear Near Me to see all results
              </button>
            ) : selectedCity && (
              <button
                onClick={() => onCityChange('')}
                className="mt-3 text-sm text-secondary underline hover:text-[#c62d39]"
              >
                Clear city filter to see all results
              </button>
            )}
          </div>
        )}

        {/* Results */}
        {!loading && paginated.length > 0 && (
          <div>
            <p className="text-sm text-primary/60 mb-4">
              {isHomePage ? (
                <>
                  Showing top{' '}
                  <span className="font-semibold text-primary">{Math.min(HOME_LIMIT, sorted.length)}</span> of{' '}
                  <span className="font-semibold text-primary">{sorted.length}</span> results for{' '}
                  <span className="font-semibold">&quot;{searched}&quot;</span>
                  {nearMeActive && <span className="text-secondary"> within {radius}km</span>}
                  {!nearMeActive && selectedCity && <span> in <strong>{selectedCity}</strong></span>}
                </>
              ) : (
                <>
                  <span className="font-semibold text-primary">{sorted.length}</span> results for{' '}
                  <span className="font-semibold">&quot;{searched}&quot;</span>
                  {nearMeActive && <span className="text-secondary"> within {radius}km</span>}
                  {!nearMeActive && selectedCity && <span> in <strong>{selectedCity}</strong></span>}
                </>
              )}
            </p>

            <div className="space-y-3">
              {paginated.map((r, i) => (
                <MenuCard
                  key={`${r.id}-${i}`}
                  r={r}
                  rank={isHomePage ? i : (page - 1) * PAGE_SIZE + i}
                  qty={getQty ? getQty(r.id) : 0}
                  onAdd={() =>
                    onAdd?.({
                      id: r.id,
                      name: r.name,
                      description: r.description,
                      price: r.priceNum,
                      price_with_vat: r.priceWithVat,
                      vat_percentage: r.vatPct,
                      image: r.restaurantPhoto,
                      category: r.restaurantName,
                    })
                  }
                  onUpdateQty={(delta) => onUpdateQty?.(r.id, delta)}
                />
              ))}
            </div>

            {/* Home: See all */}
            {isHomePage && sorted.length > HOME_LIMIT && (
              <Link
                href={`/menu-search?q=${encodeURIComponent(searched)}${selectedCity ? `&city=${encodeURIComponent(selectedCity)}` : ''}`}
                className="flex items-center justify-center gap-2 mt-5 py-3 rounded-2xl border-2 border-primary text-primary text-sm font-semibold hover:bg-primary hover:text-white transition-colors"
              >
                See all {sorted.length} results for &quot;{searched}&quot; →
              </Link>
            )}

            {/* Full page: Pagination */}
            {!isHomePage && totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-8 flex-wrap">
                <button
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 1}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
                >
                  ← Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    key={i}
                    onClick={() => setPage(i + 1)}
                    className={`px-4 py-2 rounded-lg border text-sm transition-colors ${
                      page === i + 1
                        ? 'bg-primary text-white border-primary'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page === totalPages}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}