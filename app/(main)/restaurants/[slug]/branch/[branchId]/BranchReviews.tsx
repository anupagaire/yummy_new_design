'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Review {
  id: number;
  review: string;
  rating: number;
  user?: { first_name: string; last_name: string };
  created_on: string;
}

interface Props {
  restaurantId: number;
}

export default function BranchReviews({ restaurantId }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant-reviews/?restaurant=${restaurantId}&is_published=true&page_size=20`,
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

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
            <div className="h-4 w-24 bg-gray-200 rounded mb-2" />
            <div className="h-3 w-full bg-gray-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <p className="text-center text-gray-400 py-12">No reviews yet for this branch.</p>
    );
  }

  return (
    <div className="space-y-4">
      {reviews.map(review => (
        <div key={review.id} className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex items-center gap-2 mb-2">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-3.5 h-3.5 ${i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`}
                />
              ))}
            </div>
            <span className="text-xs text-gray-400">
              {new Date(review.created_on).toLocaleDateString()}
            </span>
          </div>
          <p className="text-sm text-gray-700">{review.review}</p>
          {review.user && (
            <p className="text-xs text-gray-400 mt-2">
              — {review.user.first_name} {review.user.last_name}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
