'use client';

import { useState } from 'react';
import MenuSection from '@/components/menu/MenuSection';
import ReviewSection from '@/components/home/ReviewSection';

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
  reviewCount?: number;
}

const INITIAL_VISIBLE = 10;

export default function RestaurantTabs({ menuItems, restaurantId, reviewCount = 0 }: Props) {
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews'>('menu');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const visibleItems = menuItems.slice(0, visibleCount);
  const hasMore = visibleCount < menuItems.length;

  const ratingsById = Object.fromEntries(
    menuItems
      .filter((item) => item.rating && item.rating.count > 0)
      .map((item) => [item.id, item.rating!])
  );

  return (
    <div>
      <div style={{
        display: 'flex',
        gap: 0,
        background: '#fff',
        borderRadius: 14,
        padding: 4,
        border: '1px solid #eee',
        marginBottom: 24,
      }}>
        {(['menu', 'reviews'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: '11px 16px',
              border: 'none',
              borderRadius: 10,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
              background: activeTab === tab ? '#513012' : 'transparent',
              color: activeTab === tab ? '#fff' : '#888',
              transition: 'all 0.2s',
            }}
          >
            {tab === 'menu' ? `Menu (${menuItems.length})` : `Reviews${reviewCount > 0 ? ` (${reviewCount})` : ''}`}
          </button>
        ))}
      </div>

      {activeTab === 'menu' ? (
        menuItems.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#888', marginTop: 60, fontSize: 16 }}>
            No menu items available yet.
          </p>
        ) : (
          <>
            <MenuSection
              menuItems={visibleItems}
              restaurantId={restaurantId}
              acceptsOnlineOrders={true}
              ratingsById={ratingsById}
            />
            {hasMore && (
              <div style={{ textAlign: 'center', marginTop: 20 }}>
                <button
                  onClick={() => setVisibleCount(c => c + INITIAL_VISIBLE)}
                  style={{
                    padding: '10px 24px',
                    borderRadius: 10,
                    border: '1px solid #513012',
                    background: 'transparent',
                    color: '#513012',
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Show More ({menuItems.length - visibleCount} left)
                </button>
              </div>
            )}
          </>
        )
      ) : (
        <ReviewSection restaurantId={restaurantId} />
      )}
    </div>
  );
}