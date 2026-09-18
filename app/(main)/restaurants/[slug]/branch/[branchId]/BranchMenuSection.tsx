'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Star, ShoppingCart, Plus, Minus } from 'lucide-react';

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

interface Props {
  menuItems: MenuItem[];
  restaurantId: number;
}

const INITIAL_VISIBLE = 8;

export default function BranchMenuSection({ menuItems, restaurantId }: Props) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [cart, setCart] = useState<Record<string | number, number>>({});

  const allCategories = ['all', ...new Set(menuItems.map(item => item.category || 'Other'))];
  const filteredItems = activeCategory === 'all'
    ? menuItems
    : menuItems.filter(item => (item.category || 'Other') === activeCategory);
  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  const cartTotal = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  // Prices are quoted VAT-excluded; the payable total adds VAT and rounds once.
  const vatPct = menuItems.find((i) => (i.vat_percentage ?? 0) > 0)?.vat_percentage ?? 0;
  const cartSubtotal = menuItems.reduce((sum, item) => sum + (cart[item.id] || 0) * item.price, 0);
  const cartVat = Math.round(((cartSubtotal * vatPct) / 100) * 100) / 100;
  const cartPrice = Math.ceil((cartSubtotal + cartVat) / 5) * 5;

  const addToCart = (id: string | number) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeFromCart = (id: string | number) => {
    setCart(prev => {
      const next = { ...prev };
      if (next[id] > 1) next[id]--;
      else delete next[id];
      return next;
    });
  };

  return (
    <div>
      {/* Category Chips */}
      <div className="flex gap-2 overflow-x-auto pb-4 mb-6 -mx-1 px-1 scrollbar-hide">
        {allCategories.map(cat => (
          <button
            key={cat}
            onClick={() => { setActiveCategory(cat); setVisibleCount(INITIAL_VISIBLE); }}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              activeCategory === cat
                ? 'bg-gradient-to-r from-[#513012] to-[#8B4513] text-white shadow-md'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-amber-300 hover:text-amber-700'
            }`}
          >
            {cat === 'all' ? 'All Items' : cat}
          </button>
        ))}
      </div>

      {/* Menu Grid */}
      {visibleItems.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <p className="text-4xl mb-3">🍽️</p>
          <p className="text-gray-500 text-sm font-medium">No menu items in this category.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map(item => {
            const qty = cart[item.id] || 0;
            return (
              <div
                key={item.id}
                className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg hover:border-amber-200 transition-all duration-300 flex flex-col"
              >
                {/* Image */}
                {item.image ? (
                  <div className="relative h-44 overflow-hidden">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    {item.rating && item.rating.count > 0 && (
                      <div className="absolute top-3 right-3">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/90 backdrop-blur-sm text-xs font-bold text-gray-800 shadow-sm">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {Number(item.rating.avg).toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-32 bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center relative">
                    {item.rating && item.rating.count > 0 && (
                      <div className="absolute top-3 right-3">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/80 backdrop-blur-sm text-xs font-bold text-gray-800 shadow-sm">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {Number(item.rating.avg).toFixed(1)}
                        </span>
                      </div>
                    )}
                    <span className="text-4xl">🍽️</span>
                  </div>
                )}

                {/* Content */}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="font-bold text-gray-900 group-hover:text-amber-700 transition-colors leading-snug">
                      {item.name}
                    </h4>
                    <div className="text-right whitespace-nowrap">
                      <span className="text-sm font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg">
                        Rs. {item.price.toLocaleString()}
                      </span>
                      {item.vat_percentage != null && item.vat_percentage > 0 && (
                        <span className="block text-[9px] text-gray-400 font-medium">+ {item.vat_percentage}% VAT</span>
                      )}
                    </div>
                  </div>

                  {item.description && (
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed flex-1">
                      {item.description}
                    </p>
                  )}

                  {/* Add to Cart / Cart Controls */}
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    {qty === 0 ? (
                      <button
                        onClick={() => addToCart(item.id)}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
                      >
                        <Plus className="w-4 h-4" />
                        Add to Cart
                      </button>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 bg-amber-50 rounded-xl border border-amber-200">
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="w-9 h-9 flex items-center justify-center text-amber-700 hover:bg-amber-100 rounded-l-xl transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="text-sm font-bold text-amber-800 w-6 text-center">{qty}</span>
                          <button
                            onClick={() => addToCart(item.id)}
                            className="w-9 h-9 flex items-center justify-center text-amber-700 hover:bg-amber-100 rounded-r-xl transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-amber-700">
                          Rs. {(item.price * qty).toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Show More */}
      {hasMore && (
        <div className="text-center mt-6">
          <button
            onClick={() => setVisibleCount(c => c + INITIAL_VISIBLE)}
            className="px-6 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-all"
          >
            Show More ({filteredItems.length - visibleCount} left)
          </button>
        </div>
      )}

      {/* Floating Cart Bar */}
      {cartTotal > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 shadow-2xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">{cartTotal} item{cartTotal !== 1 ? 's' : ''}</p>
                <p className="text-xs text-gray-500">in your cart</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold text-amber-700">Rs. {cartPrice.toLocaleString()}</span>
              <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-md">
                Order Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
