'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Star, ShoppingCart } from 'lucide-react';

interface MenuItem {
  id: string | number;
  name: string;
  description: string;
  price: number;
  image: string | null;
  category?: string;
  rating?: { avg: number; count: number };
}

interface Props {
  menuItems: MenuItem[];
  restaurantId: number;
}

const INITIAL_VISIBLE = 8;

export default function BranchMenuSection({ menuItems, restaurantId }: Props) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const visibleItems = menuItems.slice(0, visibleCount);
  const hasMore = visibleCount < menuItems.length;

  // Group by category
  const categories = [...new Set(visibleItems.map(item => item.category || 'Other'))];

  return (
    <div className="space-y-8">
      {categories.map(category => (
        <div key={category}>
          <h3 className="text-lg font-semibold text-gray-800 mb-4">{category}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems
              .filter(item => (item.category || 'Other') === category)
              .map(item => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-shadow"
                >
                  {item.image && (
                    <div className="relative h-40 w-full">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-gray-900">{item.name}</h4>
                      <span className="text-sm font-bold text-secondary whitespace-nowrap">
                        Rs. {item.price}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">{item.description}</p>
                    )}
                    {item.rating && item.rating.count > 0 && (
                      <div className="flex items-center gap-1 mt-2">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span className="text-xs font-medium text-gray-600">
                          {Number(item.rating.avg).toFixed(1)} ({item.rating.count})
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}

      {hasMore && (
        <div className="text-center">
          <button
            onClick={() => setVisibleCount(c => c + INITIAL_VISIBLE)}
            className="px-6 py-2.5 rounded-xl border border-secondary text-secondary font-semibold text-sm hover:bg-secondary hover:text-white transition-colors"
          >
            Show More ({menuItems.length - visibleCount} left)
          </button>
        </div>
      )}

      {menuItems.length === 0 && (
        <p className="text-center text-gray-400 py-12">No menu items available yet.</p>
      )}
    </div>
  );
}
