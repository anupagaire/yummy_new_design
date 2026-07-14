import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';

import MenuListClient from '@/components/menu/MenuListClient';
import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
  getMenuItemRatings,
} from '@/lib/restaurant';
import { resolveUrl } from '@/lib/utils';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://restaurant.devrajsah.com.np';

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
  const pageUrl = seo?.canonical_url ?? '';

  return {
    metadataBase: new URL(BASE_URL), // ✅ Moved inside generateMetadata to fix the error
    title: seo?.title ?? restaurant.name,
    description: seo?.meta_description ?? `Explore the menu of ${restaurant.name}`,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: seo?.open_graph?.['og:title'] ?? restaurant.name,
      description: seo?.open_graph?.['og:description'] ?? seo?.meta_description,
      type: 'website',
      url: seo?.open_graph?.['og:url'] ?? pageUrl,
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

  // ── ROBUST PHOTO FETCHING FALLBACK ──
  let photoMap: Record<number, string> = {};
  
  // Check if photos array is actually empty
  const hasPhotos = activeMenus.length > 0 && activeMenus[0].photos && activeMenus[0].photos.length > 0;

  if (!hasPhotos) {
    try {
      console.log('🔄 Fetching menu photos separately because backend returned empty photos array...');
      const photoRes = await fetch(`${BASE_URL}/api/v1/photo/?type=menu`, {
        cache: 'no-store',
      });
      if (photoRes.ok) {
        const photoData = await photoRes.json();
        const photos = photoData.results || photoData || [];
        
        // Map photo_url to the menu item's ID (which is stored as object_id)
        photos.forEach((p: any) => {
          if (p.object_id && p.photo_url) {
            photoMap[p.object_id] = p.photo_url;
          }
        });
        console.log(`✅ Successfully mapped ${Object.keys(photoMap).length} photos!`);
      }
    } catch (e) {
      console.error('Failed to fetch menu photos separately:', e);
    }
  }

  const menuItems: {
    id: number;
    name: string;
    description: string;
    price: number;
    image: string; 
    category: string;
  }[] = activeMenus.map((item: any) => {
    let rawPhotoUrl: string | null = null;

    if (item.photos?.[0]?.photo_url) {
      rawPhotoUrl = item.photos[0].photo_url;
    } else if (item.photo?.photo_url) {
      rawPhotoUrl = item.photo.photo_url;
    } else if (item.photo_url) {
      rawPhotoUrl = item.photo_url;
    } else if (item.image) {
      rawPhotoUrl = item.image;
    } else if (photoMap[item.id]) {
      rawPhotoUrl = photoMap[item.id]; 
    }

    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: parseFloat(item.price) || 0,
      image: resolveUrl(rawPhotoUrl) ?? '',
      category: item.category_name || categoryMap[item.category] || 'Other',
    };
  });

  const sampleForTopRated = menuItems.slice(0, 50);
  const ratings = await getMenuItemRatings(sampleForTopRated.map((m) => m.id));
  const ratingsById = Object.fromEntries(ratings.map((r) => [r.id, r]));

  const topRated = [...sampleForTopRated]
    .filter((m) => (ratingsById[m.id]?.count ?? 0) > 0)
    .sort((a, b) => (ratingsById[b.id]?.avg ?? 0) - (ratingsById[a.id]?.avg ?? 0))
    .slice(0, 3);

  const totalItems = activeMenus.length;

  return (
    <div className="min-h-screen bg-white">
      <div className="relative w-full h-36 sm:h-32 bg-gradient-to-br from-primary via-[#132842] to-primary overflow-hidden">
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
              Menu of {restaurant.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="text-white/40 text-xs">•</span>
              <span className="text-sm text-white/75">{totalItems} items</span>
              {restaurant.address && (
                <>
                  <span className="text-white/40 text-xs">•</span>
                  <span className="text-sm text-white/75 truncate max-w-xs">
                    {restaurant.address}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        {topRated.length > 0 && (
          <div className="pt-8 pb-2">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div>
                  <h2 className="text-lg font-bold text-primary leading-none">Top Rated</h2>
                  <p className="text-xs text-primary/50 mt-0.5">Loved by customers</p>
                </div>
              </div>
              <span className="text-xs bg-secondary/10 border border-secondary/30 text-secondary px-3 py-1 rounded-full font-semibold">
                Customer picks
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {topRated.map((item, index) => {
                const rating = ratingsById[item.id];
                const medals = ['🥇', '🥈', '🥉'];
                return (
                  <div
                    key={item.id}
                    className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-accent hover:shadow-md transition-all duration-200 flex gap-0"
                  >
                    <div className="relative w-28 shrink-0 bg-primary/5">
                      {item.image ? (
                        <Image 
                          src={item.image} 
                          alt={item.name} 
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover"
                          priority={index < 3}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl">🍽️</div>
                      )}
                      <span className="absolute top-2 left-2 text-lg leading-none drop-shadow">
                        {medals[index]}
                      </span>
                    </div>
                    <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                      <div>
                        <p className="font-semibold text-sm text-primary line-clamp-1">{item.name}</p>
                        {item.description && (
                          <p className="text-xs text-primary/50 mt-0.5 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">
                          Rs. {item.price.toLocaleString()}
                        </span>
                        {rating && (
                          <div className="flex items-center gap-1 bg-secondary px-2 py-0.5 rounded-full">
                            <span className="text-white text-xs">★</span>
                            <span className="text-xs font-bold text-white">{rating.avg.toFixed(1)}</span>
                            <span className="text-xs text-white/70">({rating.count})</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3 mt-8 mb-2">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-xs text-primary/50 font-medium px-2">Full Menu</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>
          </div>
        )}

        <MenuListClient 
          initialItems={menuItems} 
          restaurantId={restaurantId} 
        />
      </div>
    </div>
  );
}