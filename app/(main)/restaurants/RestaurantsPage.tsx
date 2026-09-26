'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import SearchAndFilterBar from '@/components/SearchCityModal';
import { useSearchParams } from 'next/navigation';
// 👇 1. Import shared captcha service
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";

const ITEMS_PER_PAGE = 20;
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export interface Restaurant {
  id: number;
  name: string;
  address: string;
  city: string;
  status: boolean;
  view_count: number;
  venue_type?: 'restaurant' | 'hotel';   // ← optional add
  coverPhotoUrl?: string | null;
  distance_km?: number;
  rating_average?: number;
  rating_count?: number;
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function resolvePhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

// 👇 2. UPDATED: Added Captcha logic with 403 retry
async function postRating(restaurantId: number, rating: number): Promise<boolean> {
  const alreadyRated = localStorage.getItem(`rated_${restaurantId}`);
  if (alreadyRated) return false;

  const payload = JSON.stringify({
    restaurant: restaurantId,
    rating,
    review: '[Quick rating]',
    is_published: true,
  });

  const executeRequest = async (token: string) => {
    return fetch(`${BASE_URL}/api/v1/restaurant-reviews/`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Captcha-Token': token // Sent via Header
      },
      body: payload,
    });
  };

  try {
    // 1. Get captcha token
    let token = await getCaptchaToken('quick_rating');
    let res = await executeRequest(token);

    // 2. If 403 (Token expired), clear cache and retry once with a fresh token
    if (res.status === 403) {
      clearCaptchaSession();
      token = await getCaptchaToken('quick_rating');
      res = await executeRequest(token);
    }

    if (res.ok) { 
      localStorage.setItem(`rated_${restaurantId}`, String(rating)); 
      return true; 
    }
    if (res.status === 429) { 
      localStorage.setItem(`rated_${restaurantId}`, String(rating)); 
      return false; 
    }
    return false;
  } catch { 
    return false; 
  }
}

function InlineStarRating({ restaurantId, initialRating }: { restaurantId: number; initialRating?: { avg: number; count: number } }) {
  const [myRating, setMyRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [avg, setAvg] = useState(initialRating?.avg ?? 0);
  const [count, setCount] = useState(initialRating?.count ?? 0);

  // Use the rating cached by the parent when available; otherwise fetch once.
  const loadAvg = useCallback(() => {
    // Ratings arrive pre-computed on the restaurant object — no review fetches.
    if (initialRating) { setAvg(initialRating.avg); setCount(initialRating.count); }
  }, [initialRating]);

  useEffect(() => {
    const saved = localStorage.getItem(`rated_${restaurantId}`);
    if (saved) { setMyRating(Number(saved)); setSubmitted(true); }
    loadAvg();
  }, [loadAvg, restaurantId]);

  const handleRate = async (val: number) => {
    if (submitting || submitted) return;
    setMyRating(val);
    setSubmitting(true);
    const ok = await postRating(restaurantId, val);
    if (ok) { setSubmitted(true); setTimeout(() => loadAvg(), 500); }
    else setMyRating(0);
    setSubmitting(false);
  };

  const displayRating = hover || myRating;

  return (
    <div onClick={(e) => e.preventDefault()}>
      {count > 0 && (
        <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-gray-100">
          <span className="text-xs font-bold text-primary">{avg.toFixed(1)}</span>
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <span key={s} className="text-xs" style={{ color: s <= Math.round(avg) ? '#FFB703' : '#e5e7eb' }}>★</span>
            ))}
          </div>
          <span className="text-[10px] text-primary/50">({count})</span>
        </div>
      )}
      <div className="mt-2 pt-2 border-t border-gray-100">
        <p className="text-[10px] text-primary/60 mb-1">{submitted ? 'Your rating:' : 'Rate this place:'}</p>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star} type="button" disabled={submitted || submitting}
              onMouseEnter={() => !submitted && setHover(star)}
              onMouseLeave={() => !submitted && setHover(0)}
              onClick={() => handleRate(star)}
              className="text-base leading-none focus:outline-none transition-transform hover:scale-110 disabled:cursor-default"
            >
              <span style={{ color: star <= displayRating ? '#FFB703' : '#e5e7eb' }}>★</span>
            </button>
          ))}
        </div>
        <p className="text-[10px] mt-0.5 text-primary/50">
          {submitting ? 'Saving...' : submitted ? `Saved ${myRating} ★` : 'Tap to rate'}
        </p>
      </div>
    </div>
  );
}

function FloatingRateWidget({ restaurants }: { restaurants: Restaurant[] }) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hover, setHover] = useState(0);
  const [rating, setRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const selectedRestaurant = restaurants.find((r) => r.id === selectedId);

  useEffect(() => {
    setRating(0); setSubmitted(false); setHover(0);
    if (selectedId) {
      const saved = localStorage.getItem(`rated_${selectedId}`);
      if (saved) { setRating(Number(saved)); setSubmitted(true); }
    }
  }, [selectedId]);

  const handleSubmit = async () => {
    if (!selectedId || !rating || submitting) return;
    setSubmitting(true);
    const ok = await postRating(selectedId, rating);
    if (ok) setSubmitted(true);
    setSubmitting(false);
  };

  const handleClose = () => {
    setOpen(false); setSelectedId(null); setRating(0); setHover(0); setSubmitted(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 bg-secondary text-white px-4 sm:px-5 py-3 rounded-full shadow-lg hover:bg-[#c62d39] transition-all flex items-center gap-2 text-sm font-semibold"
      >
        ⭐ <span className="hidden sm:inline">Rate a Restaurant</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-primary/60 flex items-end sm:items-center justify-center p-4" onClick={handleClose}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={handleClose} className="absolute top-4 right-4 text-primary/50 hover:text-secondary text-xl leading-none transition-colors">✕</button>
            <h3 className="text-lg font-bold text-primary mb-4">Rate a Restaurant</h3>
            <select
              value={selectedId ?? ''}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
            >
              <option value="" disabled>Select a restaurant...</option>
              {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            {selectedRestaurant && (
              <>
                <p className="text-sm text-primary/60 mb-3">📍 {selectedRestaurant.city}</p>
                {submitted ? (
                  <div className="text-center py-4">
                    <div className="text-4xl mb-2">🎉</div>
                    <p className="text-primary font-semibold">You rated {selectedRestaurant.name}</p>
                    <div className="flex justify-center gap-1 mt-2 text-2xl">
                      {[1, 2, 3, 4, 5].map((s) => <span key={s} style={{ color: s <= rating ? '#FFB703' : '#e5e7eb' }}>★</span>)}
                    </div>
                    <button onClick={() => { setSubmitted(false); setRating(0); }} className="mt-3 text-xs text-secondary underline">Rate again</button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-gray-600 mb-2">Your rating:</p>
                    <div className="flex gap-1 mb-4">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button"
                          onMouseEnter={() => setHover(star)} onMouseLeave={() => setHover(0)}
                          onClick={() => setRating(star)}
                          className="text-3xl leading-none focus:outline-none transition-transform hover:scale-110"
                        >
                          <span style={{ color: star <= (hover || rating) ? '#FFB703' : '#e5e7eb' }}>★</span>
                        </button>
                      ))}
                    </div>
                    {/* Visible widget — one per modal, the only quick rating
                        form on this page (the inline stars on the cards keep
                        working in the background, where a widget per card would
                        be unusable). */}
                    <div className="mt-3 flex justify-center">
                      <CaptchaField action="quick_rating" />
                    </div>

                    <button onClick={handleSubmit} disabled={!rating || submitting}
                      className="w-full bg-secondary text-white py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 hover:bg-[#c62d39] transition-colors">
                      {submitting ? 'Saving...' : 'Submit Rating'}
                    </button>
                    
                    {/* 👇 3. Google reCAPTCHA Required Legal Text */}
                    <p className="text-[10px] text-gray-400 text-center mt-3 leading-relaxed">
                      Protected by reCAPTCHA —{" "}
                      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Privacy</a>{" "}
                      &amp;{" "}
                      <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Terms</a> apply.
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * One results-card placeholder. It mirrors the real card's blocks and spacing
 * (image, name, city, the rating rows) so switching from the loading grid to
 * the loaded grid does not change the grid's height.
 */
function ResultCardSkeleton() {
  return (
    <div className="bg-white rounded-3xl overflow-hidden animate-pulse border border-gray-100">
      <div className="h-40 bg-gray-200" />
      <div className="p-3">
        <div className="h-5 w-3/4 rounded bg-gray-200" />
        <div className="h-4 w-1/2 rounded bg-gray-200 mt-1" />
        <div className="mt-2 pt-2 border-t border-gray-100">
          <div className="h-4 w-1/3 rounded bg-gray-200" />
        </div>
        <div className="mt-2 pt-2 border-t border-gray-100 space-y-1">
          <div className="h-3 w-1/2 rounded bg-gray-200" />
          <div className="h-4 w-2/3 rounded bg-gray-200" />
          <div className="h-3 w-1/4 rounded bg-gray-200" />
        </div>
      </div>
    </div>
  );
}

function ResultsGridSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 mt-6">
      {[...Array(ITEMS_PER_PAGE)].map((_, i) => (
        <ResultCardSkeleton key={i} />
      ))}
    </div>
  );
}

/**
 * Shown while the route's client component resolves its search params.
 *
 * `RestaurantsPage` calls `useSearchParams()`, so on a statically rendered
 * route Next renders the closest Suspense *fallback* into the initial HTML
 * rather than the page itself. The old fallback was a bare "Loading..." line,
 * which meant the initial page height was ~24px and the footer sat near the
 * top of the document; when the real tree mounted, everything below the fold
 * — footer included — jumped by the full page height (the 0.677 CLS reported
 * on /restaurants). Mirroring the real shell here keeps that swap near-zero.
 */
export function RestaurantsPageFallback() {
  return (
    <div className="min-h-screen bg-[#fafafa] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="text-center mb-8">
          <span className="inline-block bg-accent/15 text-primary text-xs font-bold tracking-widest uppercase px-4 py-1.5 rounded-full mb-4">
            🍽️ Explore Nepal
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold text-primary mb-2 leading-tight">
            All Venues in <span className="text-secondary">Nepal</span>
          </h1>
          <p className="text-primary/60 text-sm sm:text-base font-medium">
            Discover the best venues in Nepal
          </p>
        </div>

        <div className="w-full">
          <div className="flex justify-center mb-4 px-1">
            <div className="w-full max-w-md h-12 rounded-xl border-2 border-primary/10 bg-white" />
          </div>
          <div className="flex flex-wrap justify-center items-center gap-2 mb-3 px-1">
            <div className="h-11 w-28 shrink-0 rounded-full border-2 border-accent/40 bg-accent/15" />
            <div className="h-11 w-32 shrink-0 rounded-full border-2 border-primary/15 bg-white" />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between flex-wrap gap-3 sm:gap-4 bg-white border-2 border-primary/5 rounded-2xl px-4 sm:px-5 py-4">
          <div className="space-y-1.5">
            <div className="h-4 w-44 rounded bg-gray-100" />
            <div className="h-3 w-24 rounded bg-gray-100" />
          </div>
          <div className="h-11 w-60 rounded-xl bg-primary/5" />
        </div>

        <ResultsGridSkeleton />
      </div>
    </div>
  );
}

export interface RestaurantsPageProps {
  /** First page prefetched on the server so the route renders real results. */
  initialRestaurants?: Restaurant[];
  initialTotalCount?: number;
  initialCity?: string;
  initialSortBy?: 'default' | 'most_viewed' | 'most_rated';
  initialSearch?: string;
}

function buildRatingsMap(list: Restaurant[]): Record<number, { avg: number; count: number }> {
  const map: Record<number, { avg: number; count: number }> = {};
  list.forEach((r) => {
    map[r.id] = { avg: r.rating_average ?? 0, count: r.rating_count ?? 0 };
  });
  return map;
}

export default function RestaurantsPage({
  initialRestaurants = [],
  initialTotalCount = 0,
  initialCity = '',
  initialSortBy = 'default',
  initialSearch = '',
}: RestaurantsPageProps) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>(initialRestaurants);
  const [search, setSearch] = useState(initialSearch);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  // Populated by the server page, so the first paint is the real grid rather
  // than a skeleton. Flipped back to true only for client-side filter changes.
  const [loading, setLoading] = useState(false);
  const [allRestaurants, setAllRestaurants] = useState<Restaurant[]>([]);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [selectedCity, setSelectedCity] = useState(initialCity);
  const [sortBy, setSortBy] = useState<'default' | 'most_viewed' | 'most_rated'>(initialSortBy);
  const [ratingsMap, setRatingsMap] = useState<Record<number, { avg: number; count: number }>>(
    () => buildRatingsMap(initialRestaurants),
  );
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [locationBanner, setLocationBanner] = useState('');
  const fetchedRef = useRef(false);
  const searchParams = useSearchParams();
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [radius, setRadius] = useState(10);

  useEffect(() => {
    const ordering = searchParams.get('ordering');
    const amenity = searchParams.get('amenities');
    const city = searchParams.get('city');

    if (city) setSelectedCity(city);
    if (ordering === '-view_count') setSortBy('most_viewed');
    if (ordering === '-created_on') setSortBy('default'); // newest
    if (amenity) {
      setSearch(amenity);
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (allRestaurants.length === 0) return;
    const cities = [...new Set(allRestaurants.map((r) => r.city).filter(Boolean))].sort();
    setAvailableCities(cities);
  }, [allRestaurants]);

  const fetchRestaurants = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        status: 'true',
        page: String(currentPage),
        page_size: String(ITEMS_PER_PAGE),
        fields: 'id,name,city,status,view_count,venue_type,cover_photo,distance_km,rating_average,rating_count',
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(selectedCity && !userLat && { city: selectedCity }),
        ...(userLat != null && userLng != null && {
          lat: String(userLat),
          lng: String(userLng),
          radius: String(radius),
        }),
      });
      const res = await fetch(`${BASE_URL}/api/v1/restaurant/?${params}`, { cache: 'no-store' });
      if (!res.ok) { setRestaurants([]); setTotalCount(0); return; }
      const data = await res.json();

      // The list API already returns cover_photo — no per-card photo fetches needed
      const results: Restaurant[] = (data.results ?? []).map((r: any) => ({
        ...r,
        coverPhotoUrl: r.cover_photo?.photo_url ?? null,
      }));
      // Ratings come pre-computed on each row — build the map here so cards never
      // mount without an initialRating (no per-restaurant review fetches).
      const ratingMap: Record<number, { avg: number; count: number }> = {};
      results.forEach((r) => {
        ratingMap[r.id] = { avg: r.rating_average ?? 0, count: r.rating_count ?? 0 };
      });
      setRatingsMap((prev) => ({ ...prev, ...ratingMap }));

      setRestaurants(results);
      setTotalCount(data.count ?? 0);
    } catch (err) {
      console.error(err);
      setRestaurants([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, selectedCity, userLat, userLng, radius]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    // Paginate through the full list (backend clamps page_size to 100)
    const fetchAll = async () => {
      const all: Restaurant[] = [];
      let next: string | null = `${BASE_URL}/api/v1/restaurant/?status=true&fields=id,name,city&page_size=100`;
      let pages = 0;
      try {
        while (next && pages < 20) {
          const res: Response = await fetch(next, { cache: 'no-store' });
          if (!res.ok) break;
          const data: any = await res.json();
          all.push(...(data.results ?? []));
          next = data.next ?? null;
          pages += 1;
        }
      } catch { }
      setAllRestaurants(all);
    };
    fetchAll();
  }, []);

  // Skip the mount run when the server already provided the first page. If it
  // arrived empty (server fetch failed, or the route was prerendered without an
  // API), fall through and fetch on the client so the page can still recover.
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      if (initialRestaurants.length > 0 || initialTotalCount > 0) return;
    }
    fetchRestaurants();
  }, [fetchRestaurants, initialRestaurants.length, initialTotalCount]);

  // Debounce search so we don't hammer the API on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const sortedRestaurants = [...restaurants].sort((a, b) => {
    if (sortBy === 'most_viewed') return b.view_count - a.view_count;
    if (sortBy === 'most_rated') {
      return (b.rating_average ?? 0) - (a.rating_average ?? 0);
    }
    return 0;
  });

  return (
    <div className="min-h-screen bg-[#fafafa] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">

        {/* Header */}
        <div className="text-center mb-8">
          <span className="inline-block bg-accent/15 text-primary text-xs font-bold tracking-widest uppercase px-4 py-1.5 rounded-full mb-4">
            🍽️ Explore Nepal
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold text-primary mb-2 leading-tight">
            All Venues in <span className="text-secondary">Nepal</span>
          </h1>
          <p className="text-primary/60 text-sm sm:text-base font-medium">
            Discover the best venues in Nepal
          </p>
        </div>

        <SearchAndFilterBar
          search={search}
          onSearchChange={setSearch}
          selectedCity={selectedCity}
          onCityChange={setSelectedCity}
          onClear={() => setSelectedCity('')}
          availableCities={availableCities}
          locationBanner={locationBanner}
          onLocationBannerChange={setLocationBanner}
          onLocationChange={(lat, lng, r) => {
            setUserLat(lat);
            setUserLng(lng);
            setRadius(r);
            setCurrentPage(1);
          }}
        />

        {/* Sort bar */}
        <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4 mt-6 bg-white border-2 border-primary/5 rounded-2xl px-4 sm:px-5 py-4">
          <div>
            <p className="text-sm text-gray-700">
              Showing <span className="font-bold text-primary">{totalCount}</span> venues in Nepal
            </p>
            <p className="text-xs text-primary/50 mt-0.5">
              {sortBy === 'default' && 'Default order'}
              {sortBy === 'most_viewed' && 'Sorted by most viewed'}
              {sortBy === 'most_rated' && 'Sorted by top rated'}
            </p>
          </div>

          <div className="flex gap-1 sm:gap-1.5 bg-primary/5 border border-primary/10 rounded-xl p-1 overflow-x-auto max-w-full">
            {[
              { key: 'default', label: 'Default', icon: '↕' },
              { key: 'most_viewed', label: 'Most viewed', icon: '👁' },
              { key: 'most_rated', label: 'Top rated', icon: '★' },
            ].map((opt) => (
              <button
                key={opt.key}
                onClick={() => setSortBy(opt.key as typeof sortBy)}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  sortBy === opt.key
                    ? 'bg-primary text-white'
                    : 'text-primary/60 hover:bg-white hover:text-primary'
                }`}
              >
                <span>{opt.icon}</span>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <ResultsGridSkeleton />
        ) : restaurants.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-6xl mb-4">🍽️</p>
            <p className="text-primary/60 font-medium">
              {selectedCity
                ? `No restaurants found in ${selectedCity}.`
                : 'No restaurants found.'}
            </p>
            {selectedCity && (
              <button onClick={() => setSelectedCity('')} className="mt-3 text-sm text-secondary font-semibold underline">
                Clear filter
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 mt-6">
            {sortedRestaurants.map((restaurant) => {
              const photo = resolvePhoto(restaurant.coverPhotoUrl);
              return (
                <Link
                  key={restaurant.id}
                  href={`/restaurants/${toSlug(restaurant.name)}`}
                  className="group bg-white rounded-3xl overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-100"
                >
                  <div className="relative h-40 bg-primary/5">
                    {photo ? (
                      <Image
                        src={photo}
                        alt={restaurant.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-5xl text-primary/15">🍽️</div>
                    )}
                    {restaurant.view_count > 0 && (
                      <span className="absolute top-2 right-2 bg-primary/70 backdrop-blur-sm text-white text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                        👀 {restaurant.view_count >= 1000
                          ? `${(restaurant.view_count / 1000).toFixed(1)}k`
                          : restaurant.view_count}
                      </span>
                    )}
                   {restaurant.distance_km != null && (
                      <span className="absolute top-2 left-2 bg-secondary text-white text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                        📍 {restaurant.distance_km.toFixed(1)} km
                      </span>
                    )}
                    {restaurant.venue_type === 'hotel' && (
                      <span className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
                        🏨 Hotel
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="text-sm font-bold text-primary line-clamp-1 group-hover:text-secondary transition-colors">
                      {restaurant.name}
                    </h3>
                    <p className="text-primary/60 text-xs mt-1">📍 {restaurant.city}</p>
                    <InlineStarRating restaurantId={restaurant.id} initialRating={ratingsMap[restaurant.id]} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center mt-12 gap-2 flex-wrap">
            <button
              onClick={() => setCurrentPage((p) => p - 1)}
              disabled={currentPage === 1}
              className="px-4 py-2 rounded-lg border-2 border-primary/10 text-sm font-medium text-primary disabled:opacity-40 hover:border-primary/30 transition-colors"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-colors ${
                  currentPage === i + 1
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white border-primary/10 text-primary hover:border-primary/30'
                }`}
              >
                {i + 1}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage((p) => p + 1)}
              disabled={currentPage === totalPages}
              className="px-4 py-2 rounded-lg border-2 border-primary/10 text-sm font-medium text-primary disabled:opacity-40 hover:border-primary/30 transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </div>

      <FloatingRateWidget restaurants={allRestaurants} />

    </div>
  );
}