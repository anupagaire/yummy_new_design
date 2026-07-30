'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getRestaurantDetail, getMenuItemRatings } from '@/lib/restaurant';
import { resolveUrl } from '@/lib/utils';

interface TopRatedSectionClientProps {
  restaurantId: number;
  slug?: string;
  limit?: number;
}

export default function TopRatedSectionClient({ restaurantId, slug, limit = 3 }: TopRatedSectionClientProps) {
  const [topRated, setTopRated] = useState<any[]>([]);
  const [ratingsById, setRatingsById] = useState<Record<number, { avg: number; count: number }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const restaurant = await getRestaurantDetail(restaurantId);
        if (!restaurant) return;

        const categoryMap = Object.fromEntries(
          (restaurant.categories ?? []).map((cat: any) => [cat.id, cat.name])
        );

        const activeMenus = (restaurant.menus ?? []).filter((item: any) => item.status);
        const menuItems = activeMenus.map((item: any) => ({
          id: item.id,
          name: item.name,
          description: item.description || '',
          price: parseFloat(item.price),
          image: resolveUrl(item.photos?.[0]?.photo_url),
          category: item.category_name || categoryMap[item.category] || 'Other',
        }));

        // 🚀 OPTIMIZATION: Only fetch ratings for the first 50 items to keep it blazing fast
        const sampleForRatings = menuItems.slice(0, 50);
        const ratings = await getMenuItemRatings(sampleForRatings.map((m: any) => m.id));
        const ratingsMap = Object.fromEntries(ratings.map((r: any) => [r.id, r]));

        const sorted = [...menuItems]
          .filter((m: any) => (ratingsMap[m.id]?.count ?? 0) > 0)
          .sort((a: any, b: any) => (ratingsMap[b.id]?.avg ?? 0) - (ratingsMap[a.id]?.avg ?? 0))
          .slice(0, limit);

        setTopRated(sorted);
        setRatingsById(ratingsMap);
      } catch (err) {
        console.error('Failed to fetch top rated:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [restaurantId, limit]);

  if (loading || topRated.length === 0) return null;

  const medals = ['🥇', '🥈', '🥉'];

  return (
<div className="pt-4 sm:pt-8 pb-2">
<div className="flex items-center justify-between mb-3 sm:mb-5 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div>
<h2 className="text-base sm:text-lg font-bold text-primary leading-none">
              Top Rated</h2>
<p className="text-[10px] sm:text-xs text-primary/50 mt-0.5">
            Loved by customers</p>
          </div>
        </div>
<span className="text-[10px] sm:text-xs bg-secondary/10 border border-secondary/30 text-secondary px-2 sm:px-3 py-0.5 sm:py-1 rounded-full font-semibold">
          Customer picks
        </span>
      </div>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
        {topRated.map((item: any, index: number) => {
          const rating = ratingsById[item.id] || { avg: 0, count: 0 };
          return (
            <div
              key={item.id}
              className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-accent hover:shadow-md transition-all duration-200 flex gap-0"
            >
<div className="relative w-20 sm:w-28 shrink-0 bg-primary/5">
                {item.image ? (
                  <Image src={item.image} alt={item.name} fill className="object-cover" sizes="112px" />
                ) : (
<div className="w-full h-full flex items-center justify-center text-2xl sm:text-3xl">🍽️</div>
                )}
<span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 text-base sm:text-lg leading-none drop-shadow">
                  {medals[index]}
                </span>
              </div>

<div className="flex-1 p-2 sm:p-3 flex flex-col justify-between min-w-0">
                <div>
<p className="font-semibold text-xs sm:text-sm text-primary line-clamp-1">
                    {item.name}</p>
                  {item.description && (
<p className="text-[10px] sm:text-xs text-primary/50 mt-0.5 line-clamp-1 sm:line-clamp-2 leading-relaxed">
                      {item.description}</p>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between">
<span className="text-xs sm:text-sm font-bold text-primary">
                    Rs. {item.price.toLocaleString()}</span>
<div className="flex items-center gap-0.5 sm:gap-1 bg-secondary px-1.5 sm:px-2 py-0.5 rounded-full">
                    <span className="text-white text-xs">★</span>
                    <span className="text-xs font-bold text-white">{rating.avg.toFixed(1)}</span>
                    <span className="text-xs text-white/70">({rating.count})</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

<div className="flex items-center gap-2 sm:gap-3 mt-4 sm:mt-8 mb-2">
        <div className="flex-1 h-px bg-gray-100" />
        {slug ? (
<Link href={`/restaurants/${slug}/menu`} className="text-[10px] sm:text-xs text-secondary font-semibold px-1.5 sm:px-2 hover:underline whitespace-nowrap">
            View Full Menu →
          </Link>
        ) : (
          <span className="text-xs text-primary/50 font-medium px-2">Full Menu</span>
        )}
        <div className="flex-1 h-px bg-gray-100" />
      </div>
    </div>
  );
}