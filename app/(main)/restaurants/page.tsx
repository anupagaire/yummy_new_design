import { Suspense } from 'react';
import type { Metadata } from 'next';
import RestaurantsPage, { RestaurantsPageFallback, type Restaurant } from './RestaurantsPage';
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
  description:
    'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
  keywords: [
    'restaurants in Nepal',
    'restaurant listing Nepal',
    'order food online Nepal',
    'book table Nepal',
    'restaurant reviews Nepal',
  ],
  openGraph: {
    title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
    description:
      'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
    type: 'website',
    url: siteUrl('/restaurants'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
    description:
      'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
  },
  alternates: {
    canonical: siteUrl('/restaurants'),
  },
  robots: 'index,follow',
};

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const ITEMS_PER_PAGE = 20;
const FIELDS =
  'id,name,city,status,view_count,venue_type,cover_photo,distance_km,rating_average,rating_count';

/** Raw row shape returned by the list endpoint (before photo-url flattening). */
type RawRestaurant = {
  id: number;
  name: string;
  address?: string;
  city: string;
  status: boolean;
  view_count: number;
  venue_type?: 'restaurant' | 'hotel';
  cover_photo?: { photo_url: string } | null;
  distance_km?: number;
  rating_average?: number;
  rating_count?: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const asString = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : '';

function toRestaurant(r: RawRestaurant): Restaurant {
  return { ...r, address: r.address ?? '', coverPhotoUrl: r.cover_photo?.photo_url ?? null };
}

/**
 * Fetch the first page on the server so `/restaurants` ships real cards in the
 * HTML. Previously the whole list was client-fetched, which forced a
 * layout-shifting skeleton (the 0.677 CLS this route reported). The fetch is
 * Data-Cache'd for a minute so the now-dynamic route stays cheap.
 */
async function getInitialRestaurants(searchParams: SearchParams) {
  const params = new URLSearchParams({
    status: 'true',
    page: '1',
    page_size: String(ITEMS_PER_PAGE),
    fields: FIELDS,
  });

  const amenities = asString(searchParams.amenities);
  const city = asString(searchParams.city);
  if (amenities) params.set('search', amenities);
  if (city) params.set('city', city);

  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/?${params}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return { results: [] as Restaurant[], count: 0 };
    const data: { results?: RawRestaurant[]; count?: number } = await res.json();
    return {
      results: (data.results ?? []).map(toRestaurant),
      count: data.count ?? 0,
    };
  } catch {
    return { results: [] as Restaurant[], count: 0 };
  }
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const { results, count } = await getInitialRestaurants(sp);

  const ordering = asString(sp.ordering);
  const amenities = asString(sp.amenities);

  return (
    <Suspense fallback={<RestaurantsPageFallback />}>
      <RestaurantsPage
        initialRestaurants={results}
        initialTotalCount={count}
        initialCity={asString(sp.city)}
        initialSortBy={ordering === '-view_count' ? 'most_viewed' : 'default'}
        initialSearch={amenities}
      />
    </Suspense>
  );
}