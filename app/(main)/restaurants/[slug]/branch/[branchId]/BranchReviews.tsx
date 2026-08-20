'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Star, MessageCircle, ThumbsUp, User, Clock } from 'lucide-react';

interface Review {
  id: number;
  parent: number | null;
  review: string;
  rating: number;
  user?: { first_name: string; last_name: string; avatar?: string };
  created_on: string;
  photos?: { id: number; photo_url: string }[];
}

interface Props {
  restaurantId: number;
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

function getInitials(review: Review): string {
  if (review.user?.first_name) {
    return (review.user.first_name[0] + (review.user.last_name?.[0] ?? '')).toUpperCase();
  }
  return 'A';
}

function getDisplayName(review: Review): string {
  if (review.user?.first_name) {
    return `${review.user.first_name} ${review.user.last_name ?? ''}`.trim();
  }
  return 'Anonymous';
}

function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          className={`${size <= 14 ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
            i <= count ? 'text-amber-400 fill-amber-400' : 'text-gray-200'
          }`}
        />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const initials = getInitials(review);
  const colors = ['#513012', '#7c3e1a', '#a05225', '#c4682f', '#6b3a1f'];
  const color = colors[initials.charCodeAt(0) % colors.length];

  // Parse review text - might have [Name] prefix
  const reviewText = review.review.replace(/^\[.*?\]\s*/, '');

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-md transition-shadow duration-300">
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        {/* Avatar */}
        {review.user?.avatar ? (
          <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-sm">
            <Image src={review.user.avatar} alt={initials} width={40} height={40} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-sm font-bold text-white border-2 border-white shadow-sm"
            style={{ backgroundColor: color }}
          >
            {initials}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900 truncate">{getDisplayName(review)}</h4>
            <span className="text-xs text-gray-400 flex items-center gap-1 shrink-0 ml-2">
              <Clock className="w-3 h-3" />
              {timeAgo(review.created_on)}
            </span>
          </div>
          <div className="mt-0.5">
            <Stars count={review.rating} />
          </div>
        </div>
      </div>

      {/* Review text */}
      <p className="text-sm text-gray-600 leading-relaxed ml-[52px]">{reviewText}</p>

      {/* Photos */}
      {review.photos && review.photos.length > 0 && (
        <div className="flex gap-2 flex-wrap mt-3 ml-[52px]">
          {review.photos.map(photo => (
            <div key={photo.id} className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-100">
              <Image src={photo.photo_url} alt="Review photo" fill className="object-cover" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BranchReviews({ restaurantId }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'newest' | 'top'>('newest');

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant-reviews/?restaurant=${restaurantId}&is_published=true&page_size=50&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = await res.json();
          setReviews(data.results ?? []);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetchReviews();
  }, [restaurantId]);

  const topLevel = reviews.filter(r => r.parent === null || r.parent === undefined);
  const avgRating = topLevel.length > 0
    ? topLevel.reduce((sum, r) => sum + r.rating, 0) / topLevel.length
    : 0;

  const sorted = [...topLevel].sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.created_on).getTime() - new Date(a.created_on).getTime();
    return b.rating - a.rating;
  });

  // Rating distribution
  const dist = [5, 4, 3, 2, 1].map(stars => ({
    stars,
    count: topLevel.filter(r => r.rating === stars).length,
    pct: topLevel.length > 0 ? (topLevel.filter(r => r.rating === stars).length / topLevel.length) * 100 : 0,
  }));

  if (loading) {
    return (
      <div className="space-y-4">
        {/* Summary skeleton */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="h-12 w-16 bg-gray-200 rounded-lg mb-2" />
              <div className="h-4 w-20 bg-gray-200 rounded" />
            </div>
            <div className="flex-1 space-y-2">
              {[5, 4, 3, 2, 1].map(i => (
                <div key={i} className="flex items-center gap-2">
                  <div className="h-3 w-4 bg-gray-200 rounded" />
                  <div className="h-2 flex-1 bg-gray-200 rounded-full" />
                  <div className="h-3 w-6 bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Card skeletons */}
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
            <div className="flex gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 bg-gray-200 rounded" />
                <div className="h-3 w-full bg-gray-100 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (topLevel.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
        <p className="text-4xl mb-3">💬</p>
        <p className="text-gray-500 text-sm font-medium">No reviews yet for this branch.</p>
        <p className="text-gray-400 text-xs mt-1">Be the first to leave a review!</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Rating Summary */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* Average Score */}
          <div className="text-center sm:text-left shrink-0">
            <p className="text-4xl font-bold text-gray-900">{avgRating.toFixed(1)}</p>
            <Stars count={Math.round(avgRating)} size={16} />
            <p className="text-xs text-gray-400 mt-1">{topLevel.length} review{topLevel.length !== 1 ? 's' : ''}</p>
          </div>

          {/* Distribution Bars */}
          <div className="flex-1 w-full space-y-1.5">
            {dist.map(d => (
              <div key={d.stars} className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 w-3">{d.stars}</span>
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-500"
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400 w-6 text-right">{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sort */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900">
          Reviews <span className="text-gray-400 font-normal text-sm">({topLevel.length})</span>
        </h3>
        <div className="flex items-center gap-1.5 text-sm bg-gray-50 border border-gray-200 rounded-full px-3 py-1">
          <span className="text-xs text-gray-500">Sort:</span>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="text-xs font-semibold text-gray-700 bg-transparent border-none outline-none cursor-pointer"
          >
            <option value="newest">Most recent</option>
            <option value="top">Top rated</option>
          </select>
        </div>
      </div>

      {/* Review Cards */}
      <div className="space-y-4">
        {sorted.map(review => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </div>
  );
}
