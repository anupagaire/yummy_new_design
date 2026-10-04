import { toSlug, toLegacySlug } from '@/lib/slug';

/**
 * Server-side data for the two demand-driven landing pages:
 *
 *   /restaurants-in/[city]  — "restaurants in Kathmandu" / "near me"
 *   /dishes/[dish]          — "momo near me" / "best chowmein"
 *
 * Both are built entirely from real API data (no invented counts), cached for
 * an hour, and degrade to an empty list rather than throwing so a cold backend
 * never takes the page down.
 */

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const REVALIDATE = 3600;
// The completed-order counter changes by the minute across the whole network,
// so it revalidates far more often than the slow-moving catalogue data — but
// still on a cache, so the homepage never fans out a query per visitor.
const PUBLIC_STATS_REVALIDATE = 60;

const RESTAURANT_FIELDS =
  'id,name,city,status,view_count,venue_type,cover_photo,rating_average,rating_count';

export interface DirectoryRestaurant {
  id: number;
  name: string;
  city: string;
  venue_type?: 'restaurant' | 'hotel';
  view_count?: number;
  rating_average?: number | null;
  rating_count?: number | null;
  coverPhotoUrl?: string | null;
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function toDirectoryRestaurant(r: {
  id: number;
  name: string;
  city?: string;
  venue_type?: 'restaurant' | 'hotel';
  view_count?: number;
  rating_average?: number | null;
  rating_count?: number | null;
  cover_photo?: { photo_url?: string } | null;
}): DirectoryRestaurant {
  return {
    id: r.id,
    name: r.name,
    city: r.city ?? '',
    venue_type: r.venue_type,
    view_count: r.view_count ?? 0,
    rating_average: r.rating_average ?? null,
    rating_count: r.rating_count ?? null,
    coverPhotoUrl: resolvePhoto(r.cover_photo?.photo_url),
  };
}

/**
 * Every published restaurant, fully paginated (the backend clamps `page_size`
 * to 100). Used to derive the real city roster.
 */
export async function getAllRestaurantsBrief(): Promise<DirectoryRestaurant[]> {
  const all: DirectoryRestaurant[] = [];
  let next: string | null = `${BASE_URL}/api/v1/restaurant/?status=true&fields=${RESTAURANT_FIELDS}&page_size=100`;
  let pages = 0;

  try {
    while (next && pages < 20) {
      const res: Response = await fetch(next, { next: { revalidate: REVALIDATE } });
      if (!res.ok) break;
      const data: { results?: unknown[]; next?: string | null } = await res.json();
      const results = (data.results ?? []) as Parameters<typeof toDirectoryRestaurant>[0][];
      all.push(...results.map(toDirectoryRestaurant));
      next = data.next ?? null;
      pages += 1;
    }
  } catch {
    // fall through with whatever we collected
  }

  return all;
}

/**
 * Total menu items across the whole catalogue. The paginated menu API reports
 * the grand total in `count`, so a page size of 1 is enough — there is no need
 * to walk every page just to show the number.
 */
async function getDishCount(): Promise<number> {
  try {
    const res: Response = await fetch(`${BASE_URL}/api/v1/menu/?page_size=1`, {
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return 0;
    const data: { count?: number } = await res.json();
    const count = Number(data.count);
    return Number.isFinite(count) && count > 0 ? count : 0;
  } catch {
    return 0;
  }
}

/**
 * Distinct diners who have left a top-level restaurant review. The public
 * review API exposes each reviewer's `user.id` (never their email), so this is
 * a real deduplicated head-count — a guest who reviewed five venues still
 * counts once — rather than a sum of review counts. Anonymous reviews (no
 * linked user) and replies are excluded, so it is a floor, never an estimate.
 */
async function getDistinctDinerCount(): Promise<number> {
  const seen = new Set<string>();
  let next: string | null = `${BASE_URL}/api/v1/restaurant-reviews/?page_size=100`;
  let pages = 0;

  try {
    while (next && pages < 20) {
      const res: Response = await fetch(next, { next: { revalidate: REVALIDATE } });
      if (!res.ok) break;
      const data: { results?: { user?: { id?: number | string } | null }[]; next?: string | null } =
        await res.json();
      for (const review of data.results ?? []) {
        // `user` may be null on anonymous reviews — those carry no identity to
        // deduplicate against, so they are skipped rather than guessed at.
        const id = review.user?.id;
        if (id !== undefined && id !== null) seen.add(String(id));
      }
      next = data.next ?? null;
      pages += 1;
    }
  } catch {
    // fall through with whatever we collected
  }

  return seen.size;
}

interface PublicOrderStats {
  /** Distinct diners on successful orders across every restaurant. */
  happyCustomers: number;
  /** Orders that reached served or settled across every restaurant. */
  completedOrders: number;
}

/**
 * Network-wide order counters from the backend's cached public stats endpoint.
 *
 * Public reviews are overwhelmingly anonymous, so a reviewer head-count is
 * zero and worthless here — the diner count has to come from orders. Degrades
 * to zeros rather than throwing so a cold backend never takes the hero down.
 */
async function getPublicOrderStats(): Promise<PublicOrderStats> {
  const empty: PublicOrderStats = { happyCustomers: 0, completedOrders: 0 };
  try {
    const res: Response = await fetch(`${BASE_URL}/api/v1/public-stats/`, {
      next: { revalidate: PUBLIC_STATS_REVALIDATE },
    });
    if (!res.ok) return empty;
    const data: { happy_customers?: number; completed_orders?: number } = await res.json();
    const happyCustomers = Number(data.happy_customers);
    const completedOrders = Number(data.completed_orders);
    return {
      happyCustomers: Number.isFinite(happyCustomers) && happyCustomers > 0 ? happyCustomers : 0,
      completedOrders: Number.isFinite(completedOrders) && completedOrders > 0 ? completedOrders : 0,
    };
  } catch {
    // fall through — treat an unreachable stats endpoint as "no data yet"
    return empty;
  }
}

export interface HeroStat {
  icon: string;
  value: string;
  label: string;
}

/** `1200` → `1.2K+`. Exact below a thousand, where an invented “+” would lie. */
function compactCount(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${(k >= 10 ? Math.round(k) : Math.round(k * 10) / 10)}K+`;
}

/** `1` → singular, everything else → plural. */
function plural(n: number, singular: string, pluralForm: string): string {
  return n === 1 ? singular : pluralForm;
}

/**
 * The homepage hero counters, in the original four-slot layout — but every
 * value is a real number pulled from the live catalogue, and a slot is omitted
 * entirely rather than guessed when its data isn't available yet.
 *
 *   Venues          — published restaurants
 *   Happy Diners    — distinct guests who have left a review (deduplicated by
 *                     reviewer id, so multiple reviews by one guest count once)
 *   Happy Customers — distinct diners on successful orders across every
 *                     restaurant (the public "customers served" counter)
 *   Dishes          — menu items across those restaurants (variety on offer)
 *   Avg Rating      — rating-count-weighted mean across every review, over the
 *                     restaurants that actually have one
 */
export async function getHeroStats(): Promise<HeroStat[]> {
  const [restaurants, dishCount, dinerCount, orderStats] = await Promise.all([
    getAllRestaurantsBrief(),
    getDishCount(),
    getDistinctDinerCount(),
    getPublicOrderStats(),
  ]);

  const stats: HeroStat[] = [];

  const venueCount = restaurants.length;
  if (venueCount > 0) {
    stats.push({
      icon: '🏢',
      value: compactCount(venueCount),
      label: plural(venueCount, 'Venue', 'Venues'),
    });
  }

  if (dinerCount > 0) {
    stats.push({
      icon: '👥',
      value: compactCount(dinerCount),
      label: plural(dinerCount, 'Happy Diner', 'Happy Diners'),
    });
  }

  // Deliberately kept alongside "Happy Diners" rather than replacing it. The
  // diner count comes from real orders — a distinct-diner head-count, falling
  // back to the completed-order count if no diner could be identified — so the
  // stat still shows a real number even when every public review is anonymous.
  const happyCustomers = orderStats.happyCustomers || orderStats.completedOrders;
  if (happyCustomers > 0) {
    stats.push({
      icon: '😊',
      value: compactCount(happyCustomers),
      label: plural(happyCustomers, 'Happy Customer', 'Happy Customers'),
    });
  }

  if (dishCount > 0) {
    stats.push({
      icon: '🍽️',
      value: compactCount(dishCount),
      label: plural(dishCount, 'Dish', 'Dishes'),
    });
  }

  const rated = restaurants.filter(
    (r) => (Number(r.rating_count) || 0) > 0 && (Number(r.rating_average) || 0) > 0
  );
  if (rated.length > 0) {
    // Weight by review count. Each restaurant's `rating_average` is the mean of
    // its own `rating_count` reviews, so stars (avg × count) ÷ total reviews is
    // the true mean across every review. Averaging the averages instead would
    // let a single-review venue sway the headline as much as a 1,000-review one.
    const totalStars = rated.reduce(
      (total, r) => total + (Number(r.rating_average) || 0) * (Number(r.rating_count) || 0),
      0
    );
    const totalReviews = rated.reduce(
      (total, r) => total + (Number(r.rating_count) || 0),
      0
    );
    const average = totalStars / totalReviews;
    stats.push({
      icon: '⭐',
      value: `${average.toFixed(1)}★`,
      label: plural(rated.length, 'Avg Rating', 'Avg Ratings'),
    });
  }

  return stats;
}

export interface CityEntry {
  /** Canonical city name exactly as it appears in the restaurant data. */
  name: string;
  /** URL slug for the city landing page. */
  slug: string;
  count: number;
}

/**
 * Deduplicated city roster derived from real restaurants. Cities are grouped
 * case-insensitively so "Kathmandu" and "kathmandu" are one page.
 */
export async function getCityList(): Promise<CityEntry[]> {
  const restaurants = await getAllRestaurantsBrief();
  const byKey = new Map<string, CityEntry>();

  for (const restaurant of restaurants) {
    const name = (restaurant.city ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      byKey.set(key, { name, slug: toSlug(name), count: 1 });
    }
  }

  return [...byKey.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Resolve a `/restaurants-in/<slug>` slug back to a real city entry. */
export async function resolveCitySlug(slug: string): Promise<CityEntry | null> {
  const cities = await getCityList();
  return (
    cities.find(
      (city) => city.slug === slug || toLegacySlug(city.name) === slug
    ) ?? null
  );
}

/** Restaurants in one city, matched by the canonical name the API stores. */
export async function getRestaurantsInCity(cityName: string): Promise<DirectoryRestaurant[]> {
  const params = new URLSearchParams({
    status: 'true',
    city: cityName,
    fields: RESTAURANT_FIELDS,
    page_size: '100',
  });

  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/?${params}`, {
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return [];
    const data: { results?: unknown[] } = await res.json();
    const results = (data.results ?? []) as Parameters<typeof toDirectoryRestaurant>[0][];
    return results.map(toDirectoryRestaurant);
  } catch {
    return [];
  }
}
