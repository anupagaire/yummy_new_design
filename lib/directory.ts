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
 * Distinct menu-category names across the whole catalogue. The API exposes no
 * restaurant-level cuisine field, so the category names (MoMo, Pizza, Sekuwa,
 * …) are the closest real signal for the hero's "Cuisines" stat.
 */
async function getDishCategoryNames(): Promise<string[]> {
  const seen = new Map<string, string>();
  let next: string | null = `${BASE_URL}/api/v1/category/?fields=name&page_size=100`;
  let pages = 0;

  try {
    while (next && pages < 10) {
      const res: Response = await fetch(next, { next: { revalidate: REVALIDATE } });
      if (!res.ok) break;
      const data: { results?: { name?: string }[]; next?: string | null } = await res.json();
      for (const category of data.results ?? []) {
        const name = (category.name ?? '').trim();
        if (!name) continue;
        seen.set(name.toLowerCase(), name);
      }
      next = data.next ?? null;
      pages += 1;
    }
  } catch {
    // fall through with whatever we collected
  }

  return [...seen.values()];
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
 *   Venues       — published restaurants
 *   Happy Diners — distinct guests who have left a review (deduplicated by
 *                  reviewer id, so multiple reviews by one guest count once)
 *   Cuisines     — distinct menu categories across those restaurants
 *   Avg Rating   — rating-count-weighted mean across every review, over the
 *                  restaurants that actually have one
 */
export async function getHeroStats(): Promise<HeroStat[]> {
  const [restaurants, categories, dinerCount] = await Promise.all([
    getAllRestaurantsBrief(),
    getDishCategoryNames(),
    getDistinctDinerCount(),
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

  if (categories.length > 0) {
    stats.push({
      icon: '🍲',
      value: compactCount(categories.length),
      label: plural(categories.length, 'Cuisine', 'Cuisines'),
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
