'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Star, Loader2, CheckCircle, X, UtensilsCrossed } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import Image from 'next/image';

interface OrderItem {
  id: number;
  menu_name: string;
  quantity: number;
  subtotal?: string;
  notes?: string;
  display_name?: string;
  custom_name?: string;
  name?: string;
  menu?: number | { name?: string; photos?: { photo_url?: string; alt?: string | null }[] } | null;
  menu_photo?: string | null;
  photo_url?: string | null;
}

interface ReviewData {
  menu_id: number;
  rating: number;
  review: string;
}

interface OrderReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: number;
  items: OrderItem[];
  onSuccess?: () => void;
}

const IMG_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function getItemImage(item: OrderItem): string | null {
  const direct = item.menu_photo ?? item.photo_url;
  if (direct) {
    if (direct.startsWith('http://') || direct.startsWith('https://')) return direct;
    return `${IMG_BASE}${direct.startsWith('/') ? '' : '/'}${direct}`;
  }
  const photos = typeof item.menu === 'object' ? item.menu?.photos : undefined;
  if (Array.isArray(photos) && photos.length > 0 && photos[0].photo_url) {
    const url = photos[0].photo_url;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${IMG_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  return null;
}

function getItemName(item: OrderItem): string {
  if (item.display_name) return item.display_name;
  if (item.custom_name) return item.custom_name;
  if (item.menu_name) return item.menu_name;
  if (typeof item.menu === 'object' && item.menu?.name) return item.menu.name;
  if (item.name) return item.name;
  return `Item #${item.id}`;
}

const RATING_LABELS: Record<number, { label: string; emoji: string; color: string }> = {
  1: { label: 'Poor', emoji: '😞', color: '#dc2626' },
  2: { label: 'Fair', emoji: '😐', color: '#ea580c' },
  3: { label: 'Good', emoji: '🙂', color: '#d97706' },
  4: { label: 'Very Good', emoji: '😊', color: '#16a34a' },
  5: { label: 'Excellent', emoji: '🤩', color: '#059669' },
};

export default function OrderReviewModal({
  isOpen,
  onClose,
  orderId,
  items,
  onSuccess,
}: OrderReviewModalProps) {
  const [reviews, setReviews] = useState<Record<number, ReviewData>>({});
  const [hoveredRatings, setHoveredRatings] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleRatingChange = (menuId: number, rating: number) => {
    setReviews(prev => ({
      ...prev,
      [menuId]: {
        ...prev[menuId],
        menu_id: menuId,
        rating,
        review: prev[menuId]?.review || '',
      },
    }));
  };

  const handleReviewChange = (menuId: number, review: string) => {
    setReviews(prev => ({
      ...prev,
      [menuId]: {
        ...prev[menuId],
        menu_id: menuId,
        rating: prev[menuId]?.rating || 0,
        review,
      },
    }));
  };

 const handleSubmit = async () => {
  const reviewsArray = Object.values(reviews).filter(r => r.rating > 0);

  if (reviewsArray.length === 0) {
    setError('Please rate at least one item.');
    return;
  }

  setSubmitting(true);
  setError('');

  try {
    const res = await apiFetch('/api/v1/menu-reviews/from-order/', {
      method: 'POST',
      body: JSON.stringify({
        order_id: orderId,
        reviews: reviewsArray,
      }),
    });

    const data = await res.json().catch(() => ({}));

    // ✅ Check for errors even when res.ok is true
    // Backend returns 200 with { created: 0, errors: [...] } when reviews already exist
    const hasErrors = Array.isArray(data?.errors) && data.errors.length > 0;
    const nothingCreated = data?.created === 0;
if (!res.ok || hasErrors || (nothingCreated && reviewsArray.length > 0)) {
  let errorMessage = 'Failed to submit reviews.';

  if (hasErrors) {
    // Map menu_id → item name for better UX
    const errorDetails = data.errors
      .map((e: any) => {
        const menuId = e?.menu_id;
        const item = items.find(i => {
          const itemMenuId = typeof i.menu === 'object' && i.menu?.name
            ? (i.menu as any).id
            : typeof i.menu === 'number'
              ? i.menu
              : i.id;
          return itemMenuId === menuId;
        });
        const itemName = item ? getItemName(item) : `Item #${menuId}`;
        return `${itemName}: ${e?.error || 'Failed'}`;
      })
      .filter(Boolean);

    errorMessage = errorDetails.join(' · ');
  } else if (data?.detail) {
    errorMessage = data.detail;
  } else if (data?.error) {
    errorMessage = data.error;
  } else if (data?.message) {
    errorMessage = data.message;
  }

  setError(errorMessage);
  return;
}
    // Success — all reviews created
    if (data?.created > 0) {
      setSubmitted(true);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 2000);
    } else if (reviewsArray.length > 0) {
      // Nothing created and no errors — odd case, show generic message
      setError('No reviews were submitted. Please try again.');
    }
  } catch (err) {
    setError('Network error. Please try again.');
  } finally {
    setSubmitting(false);
  }
};
  const handleClose = () => {
    setReviews({});
    setHoveredRatings({});
    setSubmitted(false);
    setError('');
    onClose();
  };

  const reviewableItems = items.filter(item => item.menu != null);
  const ratedCount = Object.values(reviews).filter(r => r.rating > 0).length;

  if (submitted) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent aria-describedby={undefined} className="max-w-md p-0 overflow-hidden">
          <div className="flex flex-col items-center py-12 px-6">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center mb-6 shadow-lg">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <DialogTitle className="text-2xl font-bold text-gray-900 mb-2">Thank You!</DialogTitle>
            <p className="text-gray-500 text-center max-w-xs">
              Your reviews have been submitted successfully. Your feedback helps us improve!
            </p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                <Star className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-gray-900">
                  Rate Your Order
                </DialogTitle>
                <p className="text-xs text-gray-500">
                  Order #{orderId} · {ratedCount} of {reviewableItems.length} rated
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors"
            >
              <X size={18} className="text-gray-400" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
              style={{ width: `${reviewableItems.length > 0 ? (ratedCount / reviewableItems.length) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Items — only show menu items (skip custom items with no menu) */}
        <div className="px-6 py-4 space-y-4">
          {items.filter(item => item.menu != null).map(item => {
            const menuId = typeof item.menu === 'object' && item.menu?.name
              ? (item.menu as any).id
              : typeof item.menu === 'number'
                ? item.menu
                : item.id;
            const menuName = getItemName(item);
            const itemReview = reviews[menuId] || { menu_id: menuId, rating: 0, review: '' };
            const hoveredRating = hoveredRatings[menuId] || 0;
            const activeRating = hoveredRating || itemReview.rating;
            const ratingInfo = RATING_LABELS[activeRating] || RATING_LABELS[1];
            const img = getItemImage(item);

            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-all ${
                  itemReview.rating > 0
                    ? 'border-amber-200 bg-amber-50/50'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="p-4">
                  {/* Item Header */}
                  <div className="flex items-start gap-3 mb-4">
                    {img ? (
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                        <Image src={img} alt={menuName} fill className="object-cover" sizes="56px" />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center shrink-0">
                        <UtensilsCrossed size={20} className="text-amber-600" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{menuName}</p>
                      <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                    </div>
                    {itemReview.rating > 0 && (
                      <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-gray-200">
                        <Star size={12} className="fill-amber-400 text-amber-400" />
                        <span className="text-xs font-bold" style={{ color: ratingInfo.color }}>
                          {itemReview.rating}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Star Rating */}
                  <div className="mb-3">
                    <p className="text-xs font-medium text-gray-500 mb-2">Tap to rate</p>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleRatingChange(menuId, star)}
                          onMouseEnter={() => setHoveredRatings(prev => ({ ...prev, [menuId]: star }))}
                          onMouseLeave={() => setHoveredRatings(prev => ({ ...prev, [menuId]: 0 }))}
                          className="p-0.5 transition-transform hover:scale-110"
                        >
                          <Star
                            size={28}
                            className={`transition-colors ${
                              star <= (hoveredRating || itemReview.rating)
                                ? 'fill-amber-400 text-amber-400'
                                : 'fill-gray-200 text-gray-200'
                            }`}
                          />
                        </button>
                      ))}
                      {(hoveredRating || itemReview.rating) > 0 && (
                        <span className="text-sm font-medium ml-2" style={{ color: ratingInfo.color }}>
                          {ratingInfo.emoji} {ratingInfo.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Review Text */}
                  <textarea
                    placeholder="Tell us about this item (optional)..."
                    value={itemReview.review}
                    onChange={e => handleReviewChange(menuId, e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all bg-white placeholder:text-gray-400"
                    rows={2}
                  />
                </div>
              </div>
            );
          })}
        </div>

      {error && (
  <div className="mx-6 animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button
          onClick={() => setError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <X className="w-4 h-4 text-red-600" />
        </button>
      </div>
    </div>
  </div>
)}
        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-gray-400">
              {ratedCount === reviewableItems.length
                ? 'All items rated! Ready to submit.'
                : `Rate ${reviewableItems.length - ratedCount} more item${reviewableItems.length - ratedCount !== 1 ? 's' : ''}`}
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={submitting}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={submitting || ratedCount === 0}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Star className="mr-2 h-4 w-4" />
                    Submit Reviews
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
