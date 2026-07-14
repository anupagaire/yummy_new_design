'use client';

import { useState, useEffect } from 'react';
import { getMenuItemRatings } from '@/lib/restaurant';
import MenuSection from '@/components/menu/MenuSection';

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
}

interface MenuListClientProps {
  initialItems: MenuItem[];
  restaurantId: number;
}

export default function MenuListClient({ initialItems, restaurantId }: MenuListClientProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [visibleRatings, setVisibleRatings] = useState<Record<number, { avg: number; count: number }>>({});
  const PAGE_SIZE = 20;

  // 1. Filter items based on search (case-insensitive)
  const filteredItems = initialItems.filter(item => 
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    item.description.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );

  // 2. Slice items for pagination (Show More logic)
  const currentItems = filteredItems.slice(0, page * PAGE_SIZE);
  const hasMore = currentItems.length < filteredItems.length;

  // 3. Fetch ratings ONLY for the currently visible items (Huge performance boost!)
  useEffect(() => {
    let isMounted = true;
    const fetchRatings = async () => {
      // Only fetch ratings for items we don't have in state yet
      const itemsToFetch = currentItems.filter(item => !visibleRatings[item.id]);
      if (itemsToFetch.length === 0) return;

      const ratings = await getMenuItemRatings(itemsToFetch.map(m => m.id));
      if (isMounted) {
        const newRatings = Object.fromEntries(
          ratings.map(r => [r.id, { avg: r.avg, count: r.count }])
        );
        setVisibleRatings(prev => ({ ...prev, ...newRatings }));
      }
    };
    
    fetchRatings();
    return () => { isMounted = false; };
  }, [currentItems]); // Re-runs when user searches or clicks "Show More"

  const handleShowMore = () => {
    setPage(prev => prev + 1);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1); // Reset to page 1 when searching
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          placeholder="Search menu items by name, description, or category..."
          value={search}
          onChange={handleSearchChange}
          className="w-full px-4 py-3 pl-11 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white shadow-sm transition-all"
        />
        <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      {/* Menu Section */}
      <MenuSection
        menuItems={currentItems}
        restaurantId={restaurantId}
        acceptsOnlineOrders={true}
        ratingsById={visibleRatings} // Pass the lazy-loaded ratings here
      />

      {/* Show More Button */}
      {hasMore && (
        <div className="text-center pt-4">
          <button
            onClick={handleShowMore}
            className="px-8 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-sm hover:shadow-md active:scale-95"
          >
            Show More ({filteredItems.length - currentItems.length} remaining)
          </button>
        </div>
      )}
      
      {/* Empty State */}
      {filteredItems.length === 0 && (
        <div className="text-center py-16 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          <p className="text-gray-500 text-lg font-medium">No menu items found matching "{search}"</p>
          <button 
            onClick={() => { setSearch(''); setPage(1); }}
            className="mt-3 text-primary font-semibold hover:underline"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}