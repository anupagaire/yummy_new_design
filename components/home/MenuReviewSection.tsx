'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const INITIAL_SHOW = 6;

interface MenuReviewUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  avatar?: string;
}

interface MenuReview {
  id: number;
  menu: number;
  menu_name: string;
  menu_price?: string;
  menu_photo_url?: string | null;
  restaurant: number;
  restaurant_name?: string;
  user: MenuReviewUser | null;
  rating: number;
  review: string;
  created_on: string;
  is_published: boolean;
  parent: number | null;
  replies?: MenuReview[];
}

interface Props {
  restaurantId: number;
}

function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i <= count ? "#f59e0b" : "none"} stroke={i <= count ? "#f59e0b" : "#d1d5db"} strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getInitials(user: MenuReviewUser | null, reviewText: string): string {
  if (user?.first_name) return (user.first_name[0] + (user.last_name?.[0] ?? '')).toUpperCase();
  return 'A';
}

function getDisplayName(user: MenuReviewUser | null, reviewText: string): string {
  if (user?.first_name) return `${user.first_name} ${user.last_name ?? ''}`.trim();
  return 'Anonymous';
}

const IMG_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function MenuReviewSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-start gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl bg-gray-200 shrink-0" />
            <div className="flex-1">
              <div className="h-4 bg-gray-200 rounded w-32 mb-2" />
              <div className="h-3 bg-gray-200 rounded w-20" />
            </div>
          </div>
          <div className="h-3 bg-gray-200 rounded w-full mb-2" />
          <div className="h-3 bg-gray-200 rounded w-4/5" />
        </div>
      ))}
    </div>
  );
}

function RatingDistribution({ reviews }: { reviews: MenuReview[] }) {
  const total = reviews.length;
  if (total === 0) return null;

  const distribution = [5, 4, 3, 2, 1].map(star => {
    const count = reviews.filter(r => r.rating === star).length;
    const percent = total > 0 ? (count / total) * 100 : 0;
    return { star, count, percent };
  });

  const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / total;

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
      <div className="flex items-center gap-6">
        {/* Average Score */}
        <div className="text-center">
          <div className="text-4xl font-bold text-gray-900">{avg.toFixed(1)}</div>
          <Stars count={Math.round(avg)} size={16} />
          <div className="text-xs text-gray-400 mt-1">{total} reviews</div>
        </div>

        {/* Distribution Bars */}
        <div className="flex-1 space-y-1.5">
          {distribution.map(({ star, count, percent }) => (
            <div key={star} className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 w-4">{star}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="text-xs text-gray-400 w-6 text-right">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ReviewCard({ review }: { review: MenuReview }) {
  const initials = getInitials(review.user, review.review);
  const displayName = getDisplayName(review.user, review.review);
  const colors = ['#513012', '#7c3e1a', '#a05225', '#c4682f', '#6b3a1f'];
  const color = colors[initials.charCodeAt(0) % colors.length];

  const menuPhoto = review.menu_photo_url
    ? (review.menu_photo_url.startsWith('http') ? review.menu_photo_url : `${IMG_BASE}${review.menu_photo_url}`)
    : null;

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300">
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        {review.user?.avatar ? (
          <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-sm">
            <Image src={review.user.avatar} alt={initials} width={40} height={40} style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
          </div>
        ) : (
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 border-2 border-white shadow-sm"
            style={{ background: color }}
          >
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-gray-800">{displayName}</span>
            <span className="text-xs text-gray-400">{timeAgo(review.created_on)}</span>
          </div>
          <Stars count={review.rating} size={12} />
        </div>
      </div>

      {/* Menu Item Info */}
      <div className="flex items-center gap-3 mb-3 p-3 bg-gray-50 rounded-xl">
        {menuPhoto ? (
          <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-gray-100">
            <Image src={menuPhoto} alt={review.menu_name} fill className="object-cover" sizes="48px" />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center shrink-0">
            <span className="text-lg">🍽️</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{review.menu_name}</p>
          {review.menu_price && (
            <p className="text-xs text-gray-500">Rs.{review.menu_price}</p>
          )}
        </div>
      </div>

      {/* Review Text */}
      {review.review && (
        <p className="text-sm text-gray-600 leading-relaxed">{review.review}</p>
      )}

      {/* Reply Count */}
      {review.replies && review.replies.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <span className="text-xs text-gray-400">
            {review.replies.length} {review.replies.length === 1 ? 'reply' : 'replies'}
          </span>
        </div>
      )}
    </div>
  );
}

export default function MenuReviewSection({ restaurantId }: Props) {
  const [reviews, setReviews] = useState<MenuReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'top' | 'lowest'>('newest');

  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${BASE_URL}/api/v1/menu-reviews/?restaurant=${restaurantId}&parent=null&page_size=100`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      setReviews(data.results ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const sorted = [...reviews].sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.created_on).getTime() - new Date(a.created_on).getTime();
    if (sortBy === 'top') return b.rating - a.rating;
    return a.rating - b.rating;
  });
  const visible = showAll ? sorted : sorted.slice(0, INITIAL_SHOW);

  if (loading) return <MenuReviewSkeleton />;

  if (reviews.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
        <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl">🍽️</span>
        </div>
        <p className="text-gray-500 text-sm font-medium">No menu item reviews yet.</p>
        <p className="text-gray-400 text-xs mt-1">Be the first to review after placing an order!</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Rating Distribution */}
      <RatingDistribution reviews={reviews} />

      {/* Sort Controls */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-500">{reviews.length} reviews</span>
        <div className="flex items-center gap-1.5 text-sm bg-gray-50 border border-gray-200 rounded-full px-3 py-1">
          <span className="text-xs text-gray-500">Sort:</span>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="text-xs font-semibold text-gray-700 bg-transparent border-none outline-none cursor-pointer pr-1"
          >
            <option value="newest">Most recent</option>
            <option value="top">Top rated</option>
            <option value="lowest">Lowest rated</option>
          </select>
        </div>
      </div>

      {/* Reviews Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {visible.map(review => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {/* Show More */}
      {reviews.length > INITIAL_SHOW && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="w-full py-3 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
        >
          {showAll ? '▲ Show less' : `▼ Show all ${reviews.length} reviews`}
        </button>
      )}
    </div>
  );
}
