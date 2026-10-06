'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Search, MapPin, Eye, Star, X, SlidersHorizontal, ChevronDown, Loader2 } from 'lucide-react';
import { toSlug } from '@/lib/slug';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const ITEMS_PER_PAGE = 12;
const RADIUS_OPTIONS = [2, 5, 10, 25, 50];

const CITY_ALIASES: Record<string, string> = {
  // Kathmandu
  ktm: 'Kathmandu',
  kathmandu: 'Kathmandu',
  kathmandhu: 'Kathmandu',
  ktmcity: 'Kathmandu',
  kathmand: 'Kathmandu',

  // Bhaktapur
  bkt: 'Bhaktapur',
  bhaktapur: 'Bhaktapur',
  bhaktpur: 'Bhaktapur',
  baktapur: 'Bhaktapur',

  // Lalitpur
  ltp: 'Lalitpur',
  lalitpur: 'Lalitpur',
  patan: 'Lalitpur',

  // Pokhara
  pkr: 'Pokhara',
  pokhara: 'Pokhara',
  pokhra: 'Pokhara',

  // Bharatpur / Chitwan
  brt: 'Bharatpur',
  bharatpur: 'Bharatpur',
  chitwan: 'Chitwan',

  // Biratnagar
  brn: 'Biratnagar',
  biratnagar: 'Biratnagar',

  // Birgunj
  brj: 'Birgunj',
  birgunj: 'Birgunj',
  birganj: 'Birgunj',

  // Dharan
  dhr: 'Dharan',
  dharan: 'Dharan',

  // Butwal
  btl: 'Butwal',
  butwal: 'Butwal',

  // Nepalgunj
  npj: 'Nepalgunj',
  nepalgunj: 'Nepalgunj',
  nepalganj: 'Nepalgunj',

  // Itahari
  itr: 'Itahari',
  itahari: 'Itahari',
  itahri: 'Itahari',

  // Hetauda
  htd: 'Hetauda',
  hetauda: 'Hetauda',

  // Janakpur
  jnk: 'Janakpur',
  janakpur: 'Janakpur',
  janakpurdham: 'Janakpur',

  // Dhangadhi
  dhg: 'Dhangadhi',
  dhangadhi: 'Dhangadhi',
  dhanagadhi: 'Dhangadhi',
  dngadhi: 'Dhangadhi',

  // Mahendranagar
  mnr: 'Mahendranagar',
  mahendranagar: 'Mahendranagar',
  kanchanpur: 'Mahendranagar',

  // Tikapur
  tikapur: 'Tikapur',

  // Damak
  damak: 'Damak',
  damakcity: 'Damak',

  // Birendranagar / Surkhet
  birendranagar: 'Birendranagar',
  surkhet: 'Birendranagar',

  // Ghorahi / Dang
  ghorahi: 'Ghorahi',
  dang: 'Ghorahi',

  // Tulsipur
  tulsipur: 'Tulsipur',

  // Rajbiraj
  rajbiraj: 'Rajbiraj',

  // Bhairahawa / Siddharthanagar
  bhairahawa: 'Siddharthanagar',
  siddharthanagar: 'Siddharthanagar',

  // Dhulikhel
  dhulikhel: 'Dhulikhel',

  // Banepa
  banepa: 'Banepa',

  // Panauti
  panauti: 'Panauti',

  // Gorkha
  gorkha: 'Gorkha',
  gorkhabazaar: 'Gorkha',
  gorkhabazar: 'Gorkha',

  // Besisahar
  besisahar: 'Besisahar',
  lamjung: 'Besisahar',

  // Tansen
  tansen: 'Tansen',
  palpa: 'Tansen',

  // Putalibazar
  putalibazar: 'Putalibazar',
  syangja: 'Putalibazar',

  // Baglung
  baglung: 'Baglung',
  baglungbazaar: 'Baglung',

  // Kusma
  kusma: 'Kusma',
  parbat: 'Kusma',

  // Jaleshwar
  jaleshwar: 'Jaleshwar',
  mahottari: 'Jaleshwar',

  // Gaur
  gaur: 'Gaur',
  rautahat: 'Gaur',

  // Malangwa
  malangwa: 'Malangwa',
  sarlahi: 'Malangwa',

  // Dhankuta
  dhankuta: 'Dhankuta',

  // Ilam
  ilam: 'Ilam',

  // Phidim
  phidim: 'Phidim',

  // Mechinagar / Kakarbhitta
  mechinagar: 'Mechinagar',
  kakarbhitta: 'Kakarbhitta',
  kankarbhitta: 'Kakarbhitta',

  // Taplejung
  taplejung: 'Taplejung',

  // Okhaldhunga
  okhaldhunga: 'Okhaldhunga',

  // Salleri / Solukhumbu
  salleri: 'Salleri',
  solukhumbu: 'Salleri',

  // Namche
  namche: 'Namche Bazaar',
  namchebazaar: 'Namche Bazaar',

  // Lukla
  lukla: 'Lukla',

  // Jiri
  jiri: 'Jiri',

  // Manthali
  manthali: 'Manthali',
  ramechhap: 'Manthali',

  // Sindhulimadhi
  sindhulimadhi: 'Sindhulimadhi',
  kamalamai: 'Sindhulimadhi',

  // Tamghas
  tamghas: 'Tamghas',
  gulmi: 'Tamghas',

  // Burtibang
  burtibang: 'Burtibang',
};

interface Restaurant {
  id: number;
  name: string;
  address: string;
  city: string;
  status: boolean;
  view_count: number;
  venue_type?: 'restaurant' | 'hotel';
  photos: { id: number; photo_url: string }[];
  distance_km?: number;
  rating_average?: number;
  rating_count?: number;
}

function resolvePhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl overflow-hidden border border-primary/5 shadow-sm animate-pulse">
      <div className="relative h-36 sm:h-44 bg-primary/5">
        <div className="absolute top-2 right-2 h-5 w-12 rounded-full bg-gray-200" />
        <div className="absolute top-2 left-2 h-5 w-16 rounded-full bg-gray-200" />
      </div>
      <div className="p-3 sm:p-3.5 space-y-2.5">
        <div className="h-4 bg-gray-200 rounded-full w-3/4" />
        <div className="h-3 bg-gray-200 rounded-full w-1/2" />
        <div className="flex items-center gap-1.5 pt-1">
          <div className="w-3 h-3 rounded-full bg-gray-200" />
          <div className="h-3 bg-primary/5 rounded-full w-1/3" />
        </div>
        <div className="flex gap-1 pt-1">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-3 h-3 rounded-full bg-gray-200" />
          ))}
        </div>
      </div>
    </div>
  );
}

function StarDisplay({ avg, count }: { avg: number; count: number }) {
  if (count === 0) return <span className="text-xs text-primary/50">No ratings yet</span>;
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-xs font-semibold text-primary">{avg.toFixed(1)}</span>
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star key={s} size={11}
            className={s <= Math.round(avg) ? 'text-accent fill-accent' : 'text-gray-200 fill-gray-200'}
          />
        ))}
      </div>
      <span className="text-[10px] text-primary/50">({count})</span>
    </div>
  );
}

function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  const rating = { avg: restaurant.rating_average ?? 0, count: restaurant.rating_count ?? 0 };
  const photo = resolvePhoto(restaurant.photos?.[0]?.photo_url);
  return (
    <Link
      href={`/restaurants/${toSlug(restaurant.name)}`}
      className="group bg-white rounded-2xl overflow-hidden hover:shadow-xl hover:shadow-accent/10 transition-all duration-300 hover:-translate-y-1 border border-primary/5 flex flex-col"
    >
      <div className="relative h-36 sm:h-44 bg-primary/5 shrink-0 overflow-hidden">
        {photo ? (
          <Image src={photo} alt={restaurant.name} fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl sm:text-5xl text-primary/20 bg-gradient-to-br from-accent/20 to-secondary/10">
            🍽️
          </div>
        )}
        {restaurant.view_count > 0 && (
          <span className="absolute top-2 right-2 bg-primary/80 backdrop-blur-sm text-white text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1">
            <Eye size={10} />
            {restaurant.view_count >= 1000 ? `${(restaurant.view_count / 1000).toFixed(1)}k` : restaurant.view_count}
          </span>
        )}
        {restaurant.distance_km != null && (
          <span className="absolute top-2 left-2 bg-secondary text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-lg">
            <MapPin size={10} />
            {restaurant.distance_km.toFixed(1)} km
          </span>
        )}
        {restaurant.venue_type === 'hotel' && (
          <span className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
            🏨 Hotel
          </span>
        )}
      </div>
      <div className="p-3 sm:p-3.5 flex flex-col gap-1.5 flex-1">
        <h3 className="text-sm font-bold text-primary line-clamp-1 group-hover:text-secondary transition-colors">
          {restaurant.name}
        </h3>
        <div className="flex items-center gap-1 text-primary/60">
          <MapPin size={11} className="shrink-0 text-accent" />
          <p className="text-xs line-clamp-1">{restaurant.city}</p>
        </div>
        {rating && <StarDisplay avg={rating.avg} count={rating.count} />}
      </div>
    </Link>
  );
}

function normalizeCity(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s._-]/g, '');
}


function canonicalCity(raw: string): string {
  if (!raw) return '';

  const key = normalizeCity(raw);

  if (CITY_ALIASES[key]) {
    return CITY_ALIASES[key];
  }

  return raw
    .trim()
    .split(/\s+/)
    .map(
      w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join(' ');
}

export function SearchPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Hero Skeleton */}
      <div className="bg-gradient-to-br from-primary via-[#132842] to-primary py-10 sm:py-14 px-3 sm:px-4">
        <div className="max-w-2xl mx-auto">
          <div className="h-3 w-24 sm:w-32 bg-accent/30 rounded-full mx-auto mb-3 animate-pulse" />
          <div className="h-6 sm:h-8 w-32 sm:w-48 bg-white/20 rounded-full mx-auto mb-2 animate-pulse" />
          <div className="h-6 sm:h-8 w-40 sm:w-64 bg-accent/20 rounded-full mx-auto mb-2 animate-pulse" />
          <div className="h-4 w-40 sm:w-56 bg-white/10 rounded-full mx-auto mb-6 sm:mb-8 animate-pulse" />
          
          {/* Search Bar Skeleton */}
          <div className="flex items-center bg-white rounded-2xl shadow-2xl p-1.5 sm:p-2 gap-1.5 sm:gap-2">
            <div className="w-4 h-4 sm:w-5 sm:h-5 bg-primary/10 rounded-full ml-1.5 sm:ml-2" />
            <div className="flex-1 h-8 sm:h-10 bg-primary/5 rounded-xl animate-pulse" />
            <div className="w-16 sm:w-20 h-8 sm:h-10 bg-secondary/20 rounded-xl animate-pulse" />
          </div>

          {/* City Pills Skeleton */}
          <div className="flex gap-1.5 sm:gap-2 mt-3 sm:mt-4 overflow-hidden">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-7 sm:h-8 w-14 sm:w-20 bg-white/10 rounded-full animate-pulse" />
            ))}
          </div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        <div className="flex flex-col sm:flex-row justify-between gap-3 mb-4 sm:mb-5">
          <div className="h-4 w-24 sm:w-32 bg-primary/10 rounded-full animate-pulse" />
          <div className="flex gap-2">
            <div className="h-8 w-24 sm:w-32 bg-white rounded-lg border border-primary/5 animate-pulse" />
            <div className="h-8 w-20 sm:w-24 bg-white rounded-lg border border-primary/5 animate-pulse" />
          </div>
        </div>

        {/* Grid Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {[...Array(8)].map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SearchPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get('q') ?? '';
  const cityScrollRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [allCities, setAllCities] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'views' | 'name'>('default');
  const [nearMeLoading, setNearMeLoading] = useState(false);

  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [radius, setRadius] = useState(10);
  const [nearMeActive, setNearMeActive] = useState(false);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);
  const inputRef = useRef<HTMLInputElement>(null);

 useEffect(() => {
  const cached = sessionStorage.getItem('allCities');
  if (cached) { setAllCities(JSON.parse(cached)); return; }
  
  const fetchAllCities = async () => {
    const cityMap = new Map<string, string>();
    let url: string | null = `${BASE_URL}/api/v1/restaurant/?status=true&page_size=100`;
    let pages = 0;
    try {
      while (url && pages < 5) {
        const res: Response = await fetch(url, { cache: 'no-store' });
        if (!res.ok) break;
        const data: { results?: Restaurant[]; next?: string | null } = await res.json();
        (data.results ?? []).forEach((r: Restaurant) => {
          if (!r.city) return;
          const canonical = canonicalCity(r.city);
          if (!canonical) return;
          const key = normalizeCity(canonical); // dedup key
          if (!cityMap.has(key)) {
            cityMap.set(key, canonical);
          }
        });
        url = data.next ?? null;
        pages += 1;
      }
    } catch {}
    
    const sorted = [...cityMap.values()].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
    setAllCities(sorted);
    sessionStorage.setItem('allCities', JSON.stringify(sorted));
  };
  
  fetchAllCities();
}, []);

  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    setQuery(q);
    setInputValue(q);
    setCurrentPage(1);
  }, [searchParams]);

 const fetchResults = useCallback(async () => {
  const hasProximity = userLat != null && userLng != null;
  if (!query.trim() && !selectedCity && !hasProximity) {
    setResults([]);
    setTotalCount(0);
    return;
  }
  setLoading(true);
  try {
    const params = new URLSearchParams({ status: 'true', page_size: '100' });
    
if (query.trim()) {
  const normalizedQuery = normalizeCity(query.trim());
  const isCity = CITY_ALIASES[normalizedQuery] !== undefined;

  if (isCity) {
    // City alias/name → exact city filter
    params.set('city', CITY_ALIASES[normalizedQuery]);
  } else {
    // Restaurant name, cuisine, etc. → general search
    params.set('search', query.trim());
  }
}

    
    if (hasProximity) {
      params.set('lat', String(userLat));
      params.set('lng', String(userLng));
      params.set('radius', String(radius));
    } else if (selectedCity) {
      params.set('city', selectedCity);
    }

    const res = await fetch(`${BASE_URL}/api/v1/restaurant/?${params}`, { cache: 'no-store' });
     if (!res.ok) { setResults([]); setTotalCount(0); return; }
      const data = await res.json();
      let items: Restaurant[] = data.results ?? [];

      if (!hasProximity) {
        if (sortBy === 'views') items = [...items].sort((a, b) => b.view_count - a.view_count);
        if (sortBy === 'name') items = [...items].sort((a, b) => a.name.localeCompare(b.name));
      }

      const total = items.length;
      const start = (currentPage - 1) * ITEMS_PER_PAGE;
      const paginated = items.slice(start, start + ITEMS_PER_PAGE);
      setResults(paginated);
      setTotalCount(total);
    } catch {
      setResults([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [query, currentPage, selectedCity, sortBy, userLat, userLng, radius]);

  useEffect(() => { fetchResults(); }, [fetchResults]);

  const handleSearch = () => {
    if (!inputValue.trim()) return;
    setCurrentPage(1);
    router.push(`/search?q=${encodeURIComponent(inputValue.trim())}`);
  };

  const clearSearch = () => {
    setInputValue('');
    setQuery('');
    setResults([]);
    setTotalCount(0);
    router.push('/search');
    inputRef.current?.focus();
  };

const selectCity = (city: string) => {
  setNearMeActive(false);
  setUserLat(null);
  setUserLng(null);

  setQuery('');
  setInputValue('');

  setSelectedCity(city);
  setCurrentPage(1);
};


  const clearCity = () => {
    setSelectedCity('');
    setCurrentPage(1);
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) return;
    setNearMeLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedCity('');
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
        setNearMeActive(true);
        setCurrentPage(1);
        setNearMeLoading(false);
      },
      () => setNearMeLoading(false),
      { timeout: 8000 }
    );
  };

  const handleRadiusChange = (km: number) => {
    setRadius(km);
    setCurrentPage(1);
  };

  const clearNearMe = () => {
    setNearMeActive(false);
    setUserLat(null);
    setUserLng(null);
    setCurrentPage(1);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] pt-4 sm:pt-6 md:pt-8">

      {/* ── HERO ─ */}
      <div className="relative bg-gradient-to-br from-primary via-[#132842] to-primary py-8 sm:py-10 md:py-14 px-3 sm:px-4 overflow-hidden">
        {/* Background Blobs */}
        <div className="absolute top-0 right-0 w-60 sm:w-80 md:w-100 h-60 sm:h-80 md:h-100 bg-accent/10 rounded-full blur-[80px] sm:blur-[100px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-50 sm:w-60 md:w-75 h-50 sm:h-60 md:w-75 bg-secondary/10 rounded-full blur-[80px] sm:blur-[100px] translate-y-1/2 -translate-x-1/4" />
        
        <div className="relative z-10 max-w-2xl mx-auto py-10">
          <p className="text-accent text-[10px] sm:text-xs font-semibold uppercase tracking-widest mb-2 sm:mb-3 text-center">
            🍽️ Discover Nepal&apos;s Best
          </p>
          <h1 className="text-white text-2xl sm:text-3xl md:text-4xl font-bold text-center mb-1 sm:mb-2 leading-tight">
            Find Your Next<br />
            <span className="text-accent">Favourite Restaurant</span>
          </h1>
          <p className="text-white/70 text-xs sm:text-sm text-center mb-4 sm:mb-6 md:mb-8">
            Search across hundreds of venues in Nepal
          </p>

          {/* Search bar - Mobile Optimized */}
          <div className="flex items-center bg-white rounded-2xl shadow-2xl p-1.5 sm:p-2 gap-1.5 sm:gap-2 border border-primary/10">
            <Search size={16} className="ml-1.5 sm:ml-2 text-primary/60 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Restaurant, cuisine, city..."
              className="flex-1 px-1.5 sm:px-2 py-2 sm:py-2.5 text-xs sm:text-sm text-primary outline-none placeholder:text-primary/40 bg-transparent min-w-0"
              autoFocus
            />
            {inputValue && (
              <button onClick={clearSearch} className="text-primary/40 hover:text-secondary p-1 transition-colors shrink-0">
                <X size={14} />
              </button>
            )}
            <button
              onClick={handleSearch}
              disabled={!inputValue.trim()}
              className="px-3 sm:px-5 py-1.5 sm:py-2.5 bg-secondary text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#c62d39] disabled:opacity-40 transition-colors shrink-0"
            >
              Search
            </button>
          </div>

          {/* City pills - Mobile Optimized */}
          {allCities.length > 0 && (
            <div className="relative mt-3 sm:mt-4">
              <div
                ref={cityScrollRef}
                className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 px-0.5"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {/* All */}
                <button
                  onClick={clearCity}
                  className={`shrink-0 px-3 sm:px-4 py-1 rounded-full text-[10px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                    !selectedCity && !nearMeActive ? 'bg-accent text-primary' : 'bg-white/10 text-white'
                  }`}
                >
                  All
                </button>

                {/* Near Me */}
                <button
                  onClick={handleNearMe}
                  disabled={nearMeLoading}
                  className={`flex items-center gap-1 px-3 sm:px-4 py-1 rounded-full text-[10px] sm:text-xs font-semibold border transition-all disabled:opacity-60 whitespace-nowrap ${
                    nearMeActive
                      ? 'bg-secondary text-white border-secondary'
                      : 'bg-accent/15 text-accent border-accent/30 hover:bg-accent/25'
                  }`}
                >
                  <MapPin size={10} className={nearMeLoading ? 'animate-pulse' : ''} />
                  {nearMeLoading ? 'Detecting...' : 'Near Me'}
                </button>

                {/* Cities */}
                {allCities.map((city) => (
                  <button
                    key={city}
                    onClick={() => selectCity(city)}
                    className={`shrink-0 px-3 sm:px-4 py-1 rounded-full text-[10px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                      selectedCity === city
                        ? 'bg-accent text-primary'
                        : 'bg-white/10 text-white/70 hover:bg-white/20'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Radius selector */}
          {nearMeActive && (
            <div className="flex justify-center items-center gap-1.5 sm:gap-2 mt-3 sm:mt-4 flex-wrap">
              <span className="text-[10px] sm:text-xs text-white/60">Radius:</span>
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  onClick={() => handleRadiusChange(km)}
                  className={`px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold border transition-all ${
                    radius === km
                      ? 'bg-secondary text-white border-secondary'
                      : 'bg-white/10 text-white/70 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {km}km
                </button>
              ))}
            </div>
          )}

          {/* Active filter badge */}
          {(selectedCity || nearMeActive) && (
            <div className="flex justify-center mt-2 sm:mt-3">
              <span className="flex items-center gap-1.5 bg-accent/15 border border-accent/30 text-white text-[10px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full">
                <MapPin size={10} className="text-accent" />
                {nearMeActive ? (
                  <>Within <strong>{radius}km</strong> of you</>
                ) : (
                  <>Showing in <strong>{selectedCity}</strong></>
                )}
                <button
                  onClick={nearMeActive ? clearNearMe : clearCity}
                  className="hover:text-secondary transition-colors"
                >
                  <X size={10} />
                </button>
              </span>
            </div>
          )}
        </div>

        {/* Bottom accent line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      </div>

      {/* ── CONTENT ── */}
      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8">

        {/* Results header + filters */}
        {(query || selectedCity || nearMeActive) && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 sm:mb-5">
            <div>
              {loading ? (
                <p className="text-primary/50 text-xs sm:text-sm flex items-center gap-2">
                  <Loader2 size={12} className="animate-spin" /> Searching...
                </p>
              ) : (
                <p className="text-primary/70 text-xs sm:text-sm">
                  {totalCount > 0 ? (
                    <>
                      <span className="font-semibold text-primary">{totalCount}</span>{' '}
                      result{totalCount !== 1 ? 's' : ''}
                      {query && <> for <span className="font-semibold">&ldquo;{query}&rdquo;</span></>}
                      {selectedCity && <span className="text-primary/60"> in {selectedCity}</span>}
                      {nearMeActive && <span className="text-primary/60"> within {radius}km</span>}
                    </>
                  ) : (
                    <>No results{query && <> for <span className="font-semibold">&ldquo;{query}&rdquo;</span></>}</>
                  )}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none">
                <select
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value as typeof sortBy); setCurrentPage(1); }}
                  disabled={nearMeActive}
                  title={nearMeActive ? 'Sorted by distance while Near Me is active' : ''}
                  className="appearance-none w-full sm:w-auto pl-2.5 sm:pl-3 pr-7 sm:pr-8 py-1.5 rounded-lg border border-primary/10 text-[10px] sm:text-xs text-primary/70 bg-white focus:outline-none focus:ring-1 focus:ring-secondary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="default">Sort: Default</option>
                  <option value="views">Most viewed</option>
                  <option value="name">A – Z</option>
                </select>
                <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-primary/40 pointer-events-none" />
              </div>

              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border text-[10px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                  showFilters || selectedCity
                    ? 'bg-primary text-white border-primary'
                    : 'border-primary/10 text-primary/70 bg-white hover:bg-primary/5'
                }`}
              >
                <SlidersHorizontal size={12} />
                Filters
                {selectedCity && <span className="bg-white/20 text-white rounded-full px-1.5 text-[9px]">1</span>}
              </button>
            </div>
          </div>
        )}

        {/* Filter panel */}
        {showFilters && (
          <div className="bg-white border border-primary/5 rounded-2xl p-3 sm:p-4 mb-4 sm:mb-5 shadow-sm">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <p className="text-xs sm:text-sm font-semibold text-primary">Filter by city</p>
              {selectedCity && (
                <button onClick={clearCity} className="text-[10px] sm:text-xs text-secondary hover:underline">
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {allCities.map((city) => (
                <button
                  key={city}
                  onClick={() => selectCity(selectedCity === city ? '' : city)}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-medium border transition-colors ${
                    selectedCity === city
                      ? 'bg-primary text-white border-primary'
                      : 'border-primary/10 text-primary/70 hover:border-accent hover:text-accent'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!query && !selectedCity && !nearMeActive && !loading && (
          <div className="text-center py-12 sm:py-16 md:py-20">
            <div className="text-5xl sm:text-6xl md:text-7xl mb-3 sm:mb-4">🔍</div>
            <h2 className="text-lg sm:text-xl font-bold text-primary mb-1 sm:mb-2">Search for a restaurant</h2>
            <p className="text-primary/50 text-xs sm:text-sm max-w-sm mx-auto mb-6 sm:mb-8">
              Type a restaurant name, cuisine type, or city name above to get started.
            </p>
            {allCities.length > 0 && (
              <>
                <p className="text-[10px] sm:text-xs text-primary/40 uppercase tracking-widest mb-3 sm:mb-4">Or browse by city</p>
                <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 max-w-lg mx-auto">
                  {allCities.map((city) => (
                    <button
                      key={city}
                      onClick={() => selectCity(city)}
                      className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border border-primary/10 text-[10px] sm:text-sm text-primary/70 hover:border-accent hover:text-accent hover:bg-accent/10 transition-colors flex items-center gap-1"
                    >
                      <MapPin size={10} className="text-accent" />
                      {city}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[...Array(8)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {/* No results */}
        {!loading && (query || selectedCity || nearMeActive) && results.length === 0 && (
          <div className="text-center py-12 sm:py-16 md:py-20">
            <div className="text-5xl sm:text-6xl mb-3 sm:mb-4">😕</div>
            <h2 className="text-base sm:text-lg font-bold text-primary mb-1 sm:mb-2">No results found</h2>
            <p className="text-primary/50 text-xs sm:text-sm mb-4 sm:mb-6">
              {query && <>No restaurants matching &ldquo;{query}&rdquo;</>}
              {selectedCity && <> in {selectedCity}</>}
              {nearMeActive && <> within {radius}km of you</>}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {selectedCity && (
                <button onClick={clearCity}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-primary/10 text-[10px] sm:text-sm text-primary/70 hover:bg-primary/5">
                  Search all cities
                </button>
              )}
              {nearMeActive && (
                <button onClick={clearNearMe}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-primary/10 text-[10px] sm:text-sm text-primary/70 hover:bg-primary/5">
                  Clear Near Me
                </button>
              )}
              <button onClick={clearSearch}
                className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-secondary text-white text-[10px] sm:text-sm font-medium hover:bg-[#c62d39]">
                Clear search
              </button>
              <Link href="/restaurants"
                className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-primary/10 text-[10px] sm:text-sm text-primary/70 hover:bg-primary/5">
                Browse all venues
              </Link>
            </div>
          </div>
        )}

        {/* Results grid */}
        {!loading && results.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {results.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}

        {/* Pagination - Mobile Optimized */}
        {totalPages > 1 && !loading && (
          <div className="flex justify-center mt-8 sm:mt-10 gap-1.5 sm:gap-2 flex-wrap">
            <button onClick={() => setCurrentPage((p) => p - 1)} disabled={currentPage === 1}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-primary/10 text-[10px] sm:text-sm disabled:opacity-40 hover:bg-primary/5 transition-colors">
              ← Prev
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              let pageNum;
              if (totalPages <= 7) {
                pageNum = i + 1;
              } else if (currentPage <= 4) {
                pageNum = i + 1;
                if (i === 6) pageNum = totalPages;
              } else if (currentPage >= totalPages - 3) {
                pageNum = totalPages - 6 + i;
              } else {
                pageNum = currentPage - 3 + i;
              }
              return (
                <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border text-[10px] sm:text-sm transition-colors ${
                    currentPage === pageNum
                      ? 'bg-primary text-white border-primary'
                      : 'border-primary/10 bg-white hover:bg-primary/5'
                  }`}>
                  {pageNum}
                </button>
              );
            })}
            <button onClick={() => setCurrentPage((p) => p + 1)} disabled={currentPage === totalPages}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-primary/10 text-[10px] sm:text-sm disabled:opacity-40 hover:bg-primary/5 transition-colors">
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchPageContent />
    </Suspense>
  );
}