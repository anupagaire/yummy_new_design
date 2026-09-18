import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import MenuPageClient from '@/components/menu/MenuPageClient';
import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { siteUrl, breadcrumbsJsonLd } from '@/lib/seo';
import { resolveUrl } from '@/lib/utils';
import JsonLd from '@/components/seo/JsonLd';



interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return { title: 'Restaurant Not Found' };

  const seo = restaurant.seo;
  const coverPhoto = seo?.open_graph?.['og:image'] ?? resolveUrl(restaurant.photos?.[0]?.photo_url);
  const pageUrl = siteUrl(`/restaurants/${slug}/menu`);

  return {
    title: seo?.title ?? restaurant.name,
    description: seo?.meta_description ?? `Explore the menu of ${restaurant.name}`,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: seo?.open_graph?.['og:title'] ?? restaurant.name,
      description: seo?.open_graph?.['og:description'] ?? seo?.meta_description,
      type: 'website',
      url: pageUrl,
      siteName: seo?.open_graph?.['og:site_name'] ?? restaurant.name,
      ...(coverPhoto && { images: [{ url: coverPhoto, width: 1200, height: 630, alt: restaurant.name }] }),
    },
    twitter: {
      card: (seo?.twitter?.['twitter:card'] as 'summary' | 'summary_large_image') ?? 'summary_large_image',
      title: seo?.twitter?.['twitter:title'] ?? restaurant.name,
      description: seo?.twitter?.['twitter:description'] ?? seo?.meta_description,
      ...(seo?.twitter?.['twitter:image'] && { images: [seo.twitter['twitter:image']] }),
    },
    alternates: { canonical: pageUrl },
    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function MenuPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return notFound();

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return notFound();

  const categoryMap = Object.fromEntries(
    (restaurant.categories ?? []).map((cat: any) => [cat.id, cat.name])
  );

  const activeMenus = (restaurant.menus ?? []).filter((item: any) => item.status);

  const menuItems = activeMenus.map((item: any) => {
    let rawPhotoUrl: string | null = null;
    if (item.photos?.[0]?.photo_url) rawPhotoUrl = item.photos[0].photo_url;
    else if (item.photo?.photo_url) rawPhotoUrl = item.photo.photo_url;
    else if (item.photo_url) rawPhotoUrl = item.photo_url;
    else if (item.image) rawPhotoUrl = item.image;

    const basePrice = parseFloat(item.price) || 0;
    const vatPct = parseFloat(item.vat_percentage ?? 0);
    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: basePrice,
      price_with_vat: item.price_with_vat ? parseFloat(item.price_with_vat) : basePrice,
      vat_percentage: vatPct,
      image: resolveUrl(rawPhotoUrl) ?? '',
      category: item.category_name || categoryMap[item.category] || 'Other',
      is_veg: item.is_veg ?? null,
      option_groups: item.option_groups ?? undefined,
      rating: {
        avg: Number(item.rating_average ?? 0) || 0,
        count: Number(item.rating_count ?? 0) || 0,
      },
    };
  });

  const topRated = [...menuItems]
    .filter((m) => m.rating.count > 0)
    .sort((a, b) => b.rating.avg - a.rating.avg)
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-white">
      <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, siteUrl(`/restaurants/${slug}/menu`))}
      />
      <MenuPageClient
        menuItems={menuItems}
        topRated={topRated}
        restaurantId={restaurantId}
        restaurantName={restaurant.name}
        acceptsOnlineOrders={restaurant.accepts_online_orders !== false}
        totalItems={activeMenus.length}
      />
    </div>
  );
}
