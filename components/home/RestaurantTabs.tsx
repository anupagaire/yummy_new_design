'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import MenuSection from '@/components/menu/MenuSection';
import ReviewSection from '@/components/home/ReviewSection';
import { MapPin, Building2, ExternalLink } from 'lucide-react';

interface MenuItem {
  id: string | number;
  name: string;
  description: string;
  price: number;
  price_with_vat?: number;
  vat_percentage?: number;
  image: string | null;
  category?: string;
  rating?: { avg: number; count: number };
}

interface Branch {
  id: number;
  name: string;
  address: string;
  city: string;
}

interface Props {
  menuItems: MenuItem[];
  restaurantId: number;
  reviewCount?: number;
  branches?: Branch[];
  brandSlug?: string;
  acceptsOnlineOrders?: boolean;
  cart?: any[];
  addToCart?: (item: any) => void;
  updateQty?: (itemId: string | number, delta: number) => void;
  getQty?: (itemId: string | number) => number;
  auth?: any;
  handleAuthChange?: (a: any) => void;
  drawerOpen?: boolean;
  setDrawerOpen?: (open: boolean) => void;
  orderSuccess?: boolean;
  setOrderSuccess?: (v: boolean) => void;
  handleOrderSuccess?: () => void;
}

const INITIAL_VISIBLE = 10;

type TabKey = 'menu' | 'branches' | 'reviews';

export default function RestaurantTabs({ menuItems, restaurantId, reviewCount = 0, branches = [], brandSlug, acceptsOnlineOrders = true, cart, addToCart, updateQty, getQty, auth, handleAuthChange, drawerOpen, setDrawerOpen, orderSuccess, setOrderSuccess, handleOrderSuccess }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>('menu');

  // Auto-switch tab based on URL hash (e.g. #branches from navbar)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'branches' && branches.length > 0) {
        setActiveTab('branches');
      } else if (hash === 'reviews') {
        setActiveTab('reviews');
      } else if (hash === 'menu') {
        setActiveTab('menu');
      }
    };
    // Check on mount
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [branches.length]);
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
        {(['menu', ...(branches.length > 0 ? ['branches'] : []), 'reviews'] as TabKey[]).map(tab => (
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
            {tab === 'menu' && `Menu (${menuItems.length})`}
            {tab === 'branches' && `Branches (${branches.length})`}
            {tab === 'reviews' && `Reviews${reviewCount > 0 ? ` (${reviewCount})` : ''}`}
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
              acceptsOnlineOrders={acceptsOnlineOrders}
              ratingsById={ratingsById}
              cart={cart}
              addToCart={addToCart}
              updateQty={updateQty}
              getQty={getQty}
              auth={auth}
              handleAuthChange={handleAuthChange}
              drawerOpen={drawerOpen}
              setDrawerOpen={setDrawerOpen}
              orderSuccess={orderSuccess}
              setOrderSuccess={setOrderSuccess}
              handleOrderSuccess={handleOrderSuccess}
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
      ) : activeTab === 'branches' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map(branch => (
            <Link
              key={branch.id}
              href={`/restaurants/${brandSlug}/branch/${branch.id}`}
              className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-md transition-shadow group"
            >
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-accent-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate group-hover:text-accent-600 transition-colors">{branch.name}</h3>
                  <p className="text-xs text-gray-400 truncate">{branch.city}</p>
                </div>
              </div>
              <p className="text-sm text-gray-500 mb-4 line-clamp-2">{branch.address}</p>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-600 group-hover:text-accent-700 transition-colors">
                View Branch <ExternalLink className="w-3 h-3" />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <ReviewSection restaurantId={restaurantId} />
      )}
    </div>
  );
}