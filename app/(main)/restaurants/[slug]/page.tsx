import { getRestaurantBySlug, getRestaurantDetail } from '@/lib/restaurant';
import { siteUrl, fixJsonLdUrl, breadcrumbsJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import RestaurantPageClient from '@/components/restaurant/RestaurantPageClient';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface ApiPhoto {
  id: number;
  object_id: number;
  photo_url: string;
  purpose: string;
}

interface ApiMenu {
  id: number;
  name: string;
  description: string | null;
  price: string;
  price_with_vat?: string | null;
  vat_percentage?: string | number | null;
  category: number;
  category_name?: string;
  status: boolean;
  rating_average?: string | number | null;
  rating_count?: number | null;
  is_veg?: boolean | null;
  option_groups?: any[];
  photos?: ApiPhoto[];
}

interface ApiRestaurant {
  id: number;
  name: string;
  view_count: number;
  availability?: string | null;
  address: string;
  city: string;
  zip?: string | null;
  photos: ApiPhoto[];
  categories: { id: number; name: string; status: boolean }[];
  menus: ApiMenu[];
  status?: boolean;
  custom_domain?: string | null;
  custom_domain_verified?: boolean;
  seo?: {
    title?: string;
    meta_title?: string;
    meta_description?: string;
    description?: string;
    keywords?: string[];
    canonical_url?: string;
    robots?: string;
    breadcrumbs?: { name: string; url: string }[];
    json_ld?: any;
    open_graph?: Record<string, string>;
    twitter?: Record<string, string>;
  };
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

async function getBranches(brandId: number): Promise<{ id: number; name: string; address: string; city: string }[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant/public-branches/?brand=${brandId}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function resolveUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const result = await getRestaurantBySlug(slug);
  if (!result) return { title: 'Restaurant Not Found' };

  const restaurant = (await getRestaurantDetail(result.id)) as ApiRestaurant | null;
  if (!restaurant) return { title: 'Restaurant Not Found' };

  const seo = restaurant.seo;

  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover');
  const coverPhotoUrl = seo?.open_graph?.['og:image'] ?? resolveUrl(coverPhoto?.photo_url) ?? resolveUrl(restaurant.photos?.[0]?.photo_url);
  const pageUrl = siteUrl(`/restaurants/${slug}`);

  return {
    title: seo?.meta_title ?? seo?.title,
    description: seo?.meta_description ?? seo?.description,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: seo?.open_graph?.['og:title'],
      description: seo?.open_graph?.['og:description'],
      type: 'website',
      url: pageUrl,
      siteName: seo?.open_graph?.['og:site_name'],
      ...(coverPhotoUrl && {
        images: [{ url: coverPhotoUrl, width: 1200, height: 630, alt: restaurant.name }],
      }),
    },
    twitter: {
      card: seo?.twitter?.['twitter:card'] as any ?? 'summary_large_image',
      title: seo?.twitter?.['twitter:title'],
      description: seo?.twitter?.['twitter:description'],
      ...(seo?.twitter?.['twitter:image'] && {
        images: [seo.twitter['twitter:image']],
      }),
    },
    alternates: { canonical: pageUrl },
    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function RestaurantPage({ params }: PageProps) {
  const { slug } = await params;

  const result = await getRestaurantBySlug(slug);
  if (!result) return notFound();

  const restaurant = (await getRestaurantDetail(result.id)) as ApiRestaurant | null;
  if (!restaurant) return notFound();

  const branches = await getBranches(result.id);

  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover');
  const restaurantImage =
    resolveUrl(coverPhoto?.photo_url) ??
    resolveUrl(restaurant.photos?.[0]?.photo_url) ??
    '/placeholder-restaurant.jpg';

  const categoryMap = Object.fromEntries(
    (restaurant.categories ?? []).map((cat: any) => [cat.id, cat.name])
  );

  const activeMenus = (restaurant.menus ?? []).filter((item) => item.status);

  const menuItems = activeMenus.map((item: any) => {
    const nestedPhotoUrl = item.photos?.[0]?.photo_url ?? null;
    const basePrice = parseFloat(item.price) || 0;
    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: basePrice,
      price_with_vat: item.price_with_vat ? parseFloat(item.price_with_vat) : basePrice,
      vat_percentage: parseFloat(item.vat_percentage ?? 0),
      image: resolveUrl(nestedPhotoUrl),
      category: item.category_name || categoryMap[item.category] || 'Other',
      is_veg: item.is_veg ?? null,
      option_groups: item.option_groups ?? undefined,
      rating: {
        avg: Number(item.rating_average ?? 0) || 0,
        count: Number(item.rating_count ?? 0) || 0,
      },
    };
  });

  return (
    <>
      <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, siteUrl(`/restaurants/${slug}`))}
      />
      <RestaurantPageClient
        restaurant={restaurant}
        restaurantImage={restaurantImage}
        menuItems={menuItems}
        restaurantId={result.id}
        branches={branches}
        brandSlug={slug}
      />
    </>
  );
}
