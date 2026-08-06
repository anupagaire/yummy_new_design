// lib/homeData.ts — Server-only data fetching for the homepage.
//
// All homepage sections used to fetch their own data from the browser
// (`cache: 'no-store'` on every page load → ~33 requests + skeleton flash).
// This module moves every fetch to the server, runs them in parallel, and
// caches the results with ISR so repeat visits don't hit the backend at all.

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';
const REVALIDATE = 300; // 5 minutes

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Page<T> {
  count?: number;
  results?: T[];
}

async function fetchJson<T>(path: string, revalidate = REVALIDATE): Promise<T | null> {
  try {
    const res = await fetch(`${BASE_URL}${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

// ── Featured restaurants ────────────────────────────────────────────
export interface FeaturedRestaurant {
  id: number;
  name: string;
  city: string;
  status: boolean;
  availability: string;
  view_count: number;
  cover_photo?: { photo_url: string; alt: string } | null;
  coverPhotoUrl?: string | null;
}

export async function getFeaturedRestaurants(): Promise<FeaturedRestaurant[]> {
  const data = await fetchJson<Page<any>>('/api/v1/restaurant/?status=true&page_size=10');
  return (data?.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city ?? '',
    status: r.status,
    availability: r.availability,
    view_count: r.view_count ?? 0,
    cover_photo: r.cover_photo ?? null,
    coverPhotoUrl: r.cover_photo?.photo_url ?? null,
  }));
}

// ── New arrivals ────────────────────────────────────────────────────
export interface NewArrival {
  id: number;
  name: string;
  city: string;
  address: string;
  created_on: string;
  cover_photo: { photo_url: string; alt: string } | null;
  menus_count: number;
  categories_count: number;
}

export async function getNewArrivals(): Promise<NewArrival[]> {
  const data = await fetchJson<Page<any>>(
    '/api/v1/restaurant/?status=true&ordering=-created_on&page_size=8'
  );
  const all: NewArrival[] = (data?.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city ?? '',
    address: r.address ?? '',
    created_on: r.created_on,
    cover_photo: r.cover_photo ?? null,
    menus_count: r.menus_count ?? 0,
    categories_count: r.categories_count ?? 0,
  }));

  // Keep only restaurants joined in the last 30 days; fall back to latest 4.
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recent = all.filter((r) => new Date(r.created_on).getTime() > cutoff);
  return recent.length >= 2 ? recent : all.slice(0, 4);
}

// ── Top-rated cuisines ──────────────────────────────────────────────
export interface TopCuisineItem {
  id: number;
  name: string;
  price: number;
  rating: number;
  ratingCount: number;
  restaurantName: string;
  restaurantCity: string;
  photo: string | null;
  restaurantSlug: string;
}

const CUISINE_QUERIES = ['momo', 'pizza', 'burger', 'icecream', 'coffee', 'sekuwa'];

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

async function fetchTopForCuisine(query: string): Promise<TopCuisineItem | null> {
  const data = await fetchJson<Page<any>>(
    `/api/v1/menu/search/?q=${encodeURIComponent(query)}&page_size=50`
  );
  if (!data) return null;

  const menus = (data.results ?? []).filter(
    (m: any) =>
      m.status &&
      m.name.toLowerCase().includes(query.toLowerCase()) &&
      parseFloat(m.rating_average) > 0
  );
  if (!menus.length) return null;

  const top = menus.sort(
    (a: any, b: any) => parseFloat(b.rating_average) - parseFloat(a.rating_average)
  )[0];

  let restaurantName = `Restaurant #${top.restaurant}`;
  let restaurantCity = '';
  let restaurantSlug = '';
  let coverPhoto: string | null = null;

  const rData = await fetchJson<any>(`/api/v1/restaurant/${top.restaurant}/`);
  if (rData) {
    restaurantName = rData.name ?? restaurantName;
    restaurantCity = rData.city ?? '';
    restaurantSlug = toSlug(rData.name ?? '');
    coverPhoto = resolvePhoto(rData.cover_photo?.photo_url);
  }

  const menuPhoto = resolvePhoto(top.photos?.[0]?.photo_url);

  return {
    id: top.id,
    name: top.name,
    price: parseFloat(top.price) || 0,
    rating: parseFloat(top.rating_average) || 0,
    ratingCount: top.rating_count ?? 0,
    restaurantName,
    restaurantCity,
    photo: menuPhoto ?? coverPhoto,
    restaurantSlug,
  };
}

export async function getTopCuisineItems(): Promise<(TopCuisineItem | null)[]> {
  return Promise.all(CUISINE_QUERIES.map(fetchTopForCuisine));
}

// ── Mood collections ────────────────────────────────────────────────
export interface MoodData {
  query: string;
  photo: string | null;
  topRestaurant: string;
  city: string;
  count: number;
  slug: string;
  avgRating: number;
}

const MOOD_QUERIES = ['coffee', 'pizza'];

async function fetchMoodData(query: string): Promise<MoodData> {
  const empty: MoodData = { query, photo: null, topRestaurant: '', city: '', count: 0, slug: '', avgRating: 0 };

  const data = await fetchJson<Page<any>>(
    `/api/v1/menu/search/?q=${encodeURIComponent(query)}&page_size=50`
  );
  if (!data) return empty;

  const items = (data.results ?? []).filter(
    (m: any) => m.status && m.name.toLowerCase().includes(query.toLowerCase())
  );
  if (!items.length) return empty;

  const top = [...items].sort(
    (a: any, b: any) => parseFloat(b.rating_average) - parseFloat(a.rating_average)
  )[0];

  let name = '';
  let city = '';
  let slug = '';
  let rPhoto: string | null = null;

  const rData = await fetchJson<any>(`/api/v1/restaurant/${top.restaurant}/`);
  if (rData) {
    name = rData.name ?? '';
    city = rData.city ?? '';
    slug = rData.seo?.slug ?? toSlug(rData.name ?? '');
    rPhoto = resolvePhoto(rData.cover_photo?.photo_url);
  }

  const menuPhoto = resolvePhoto(top.photos?.[0]?.photo_url);
  const uniqueRestaurants = new Set(items.map((i: any) => i.restaurant)).size;

  return {
    query,
    photo: menuPhoto ?? rPhoto,
    topRestaurant: name,
    city,
    count: uniqueRestaurants,
    slug,
    avgRating: parseFloat(top.rating_average) || 0,
  };
}

export async function getMoodData(): Promise<MoodData[]> {
  return Promise.all(MOOD_QUERIES.map(fetchMoodData));
}

// ── Ad banners ──────────────────────────────────────────────────────
export interface AdBannerData {
  id: number;
  image: string;
  alt?: string;
  external_link?: string;
  updated_on?: string;
}

export async function getAdBanners(): Promise<AdBannerData[]> {
  // Was page_size=1000 — capped to 100 (backend clamps anyway).
  const data = await fetchJson<Page<any>>('/api/v1/illustration/?page_size=100');
  return (data?.results ?? []).map((a) => ({
    id: a.id,
    image: a.image,
    alt: a.alt,
    external_link: a.external_link,
    updated_on: a.updated_on,
  }));
}

// ── Promo marquee ───────────────────────────────────────────────────
export interface PromoData {
  code: string;
  description: string;
  discount_type: 'percentage' | 'flat';
  discount_value: string;
  valid_from: string;
  valid_until: string;
}

export async function getPromoData(): Promise<PromoData[]> {
  const data = await fetchJson<any>(
    '/api/v1/subscription/promos/available/?page_size=50',
    60
  );
  const raw: PromoData[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : [];
  return raw.filter((p) => new Date(p.valid_until) >= new Date());
}

// ── How it works ───────────────────────────────────────────────────
export interface HowItWorksStep {
  id: number;
  icon: string;
  title: string;
  description: string;
}

export interface HowItWorksData {
  how_it_works_section: {
    title: string;
    description: string;
    steps: HowItWorksStep[];
  };
}

export async function getHowItWorks(): Promise<HowItWorksData | null> {
  return fetchJson<HowItWorksData>('/api/v1/website-content/how-it-works/', 3600);
}

// ── Everything at once (one parallel server-side pass) ─────────────
export interface HomeData {
  featured: FeaturedRestaurant[];
  newArrivals: NewArrival[];
  topCuisines: (TopCuisineItem | null)[];
  moods: MoodData[];
  ads: AdBannerData[];
  promos: PromoData[];
  howItWorks: HowItWorksData | null;
}

export async function getAllHomeData(): Promise<HomeData> {
  const [featured, newArrivals, topCuisines, moods, ads, promos, howItWorks] = await Promise.all([
    getFeaturedRestaurants(),
    getNewArrivals(),
    getTopCuisineItems(),
    getMoodData(),
    getAdBanners(),
    getPromoData(),
    getHowItWorks(),
  ]);
  return { featured, newArrivals, topCuisines, moods, ads, promos, howItWorks };
}
