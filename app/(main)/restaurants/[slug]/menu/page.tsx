import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import MenuPageClient from '@/components/menu/MenuPageClient';
import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { siteUrl, breadcrumbsJsonLd, menuJsonLd } from '@/lib/seo';
import { resolveUrl } from '@/lib/utils';
import { toSlug } from '@/lib/slug';
import JsonLd from '@/components/seo/JsonLd';



interface PageProps {
  params: Promise<{ slug: string }>;
}

/** Shape of the menu rows this page maps for the client + Menu schema. */
interface MenuItemLite {
  id: number;
  name: string;
  description: string;
  price: number;
  price_with_vat: number;
  image: string;
  category: string;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return { title: 'Restaurant Not Found' };

  const seo = restaurant.seo;
  const coverPhoto = seo?.open_graph?.['og:image'] ?? resolveUrl(restaurant.photos?.[0]?.photo_url);
  // Canonical slug, not the raw URL segment, so a legacy slug never declares
  // itself canonical over the URL we actually want indexed.
  const pageUrl = siteUrl(`/restaurants/${toSlug(restaurant.name)}/menu`);

  // The menu page must not reuse the restaurant page's <title> (the backend
  // `seo.title` does exactly that) — two pages sharing a title compete for the
  // same query and neither ranks. Compose a menu-specific title, and only fall
  // back to backend copy for the description.
  const title = `${restaurant.name} Menu — Prices & Dishes | Yummy Nepal`;
  const description =
    seo?.meta_description ??
    `Explore the full menu of ${restaurant.name}${restaurant.city ? ` in ${restaurant.city}` : ''} — dish prices, photos, ratings and online ordering.`;

  return {
    title,
    description,
    keywords: [
      ...new Set([
        `${restaurant.name} menu`,
        `${restaurant.name} prices`,
        ...(seo?.keywords ?? []),
      ]),
    ],
    openGraph: {
      title,
      description,
      type: 'website',
      url: pageUrl,
      siteName: 'Yummy Nepal',
      ...(coverPhoto && { images: [{ url: coverPhoto, width: 1200, height: 630, alt: `${restaurant.name} menu` }] }),
    },
    twitter: {
      card: (seo?.twitter?.['twitter:card'] as 'summary' | 'summary_large_image') ?? 'summary_large_image',
      title,
      description,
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

  const canonicalSlug = toSlug(restaurant.name);
  const pageUrl = siteUrl(`/restaurants/${canonicalSlug}/menu`);

  // Menu schema grouped by the real categories, so each dish is a priced
  // MenuItem Google can surface for dish-name queries.
  const sectionsByCategory: Record<string, MenuItemLite[]> = {};
  for (const item of menuItems as MenuItemLite[]) {
    const key = item.category || 'Menu';
    (sectionsByCategory[key] ||= []).push(item);
  }
  const menuLd = menuJsonLd({
    name: `${restaurant.name} Menu`,
    url: pageUrl,
    sections: Object.entries(sectionsByCategory).map(([name, items]) => ({
      name,
      items: items.map((item) => ({
        name: item.name,
        description: item.description,
        price: item.price_with_vat || item.price,
        image: item.image || null,
      })),
    })),
  });

  return (
    <div className="min-h-screen bg-white">
      <JsonLd data={menuLd} />
      <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, pageUrl)}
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
