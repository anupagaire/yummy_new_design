'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, Eye, Loader2, ChevronLeft, ChevronRight, User, Calendar, Image as ImageIcon, X, UtensilsCrossed, MessageSquare } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';
import Image from "next/image";
import { Skeleton } from '@/components/ui/skeleton';

interface Review {
  id: number;
  user: any;
  rating: number;
  review: string;
  is_published: boolean;
  photos: any[];
  created_on: string;
}

interface MenuReview {
  id: number;
  user: any;
  menu: number;
  menu_name: string;
  menu_price?: string;
  menu_photo_url?: string | null;
  rating: number;
  review: string;
  is_published: boolean;
  photos: any[];
  created_on: string;
  replies?: MenuReview[];
}

function RestaurantReviewsContent() {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get('highlight');

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [highlightLoading, setHighlightLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'restaurant' | 'menu'>('restaurant');
  const [menuReviews, setMenuReviews] = useState<MenuReview[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuTotalPages, setMenuTotalPages] = useState(1);
  const [selectedMenuReview, setSelectedMenuReview] = useState<MenuReview | null>(null);

  // Mark review notifications as read when visiting this page
  useMarkNotificationsRead(['new_review']);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalReviewCount, setTotalReviewCount] = useState(0);
  const [totalMenuReviewCount, setTotalMenuReviewCount] = useState(0);
  const reviewsPerPage = 10;

  const restaurantId = typeof window !== 'undefined' ? localStorage.getItem('restaurant_id') : null;

  // The outlet's own name is not paged and cannot change while this page is
  // open, so it is read once. It used to ride `fetchReviews`, which made every
  // page click three requests (restaurant + reviews + menu reviews).
  useEffect(() => {
    if (!restaurantId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setRestaurantName(data.restaurant_name);
      } catch {
        // The heading is decoration — the lists below carry the page.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  // Only the tab that is on screen is loaded. Both lists were requested on every
  // page change, so half of every pair was for a tab nobody had open.
  useEffect(() => {
    if (!restaurantId) return;
    if (activeTab === 'restaurant') fetchReviews();
    else fetchMenuReviews();
  }, [restaurantId, currentPage, activeTab]);

  useEffect(() => {
    if (!highlightId) return;

    const fetchHighlightedReview = async () => {
      setHighlightLoading(true);
      try {
        const res = await apiFetch(`/api/v1/restaurant-reviews/${highlightId}/`);
        if (res.ok) {
          const data = await res.json();
          setSelectedReview(data);
        }
      } catch {
        // silent — review might not exist / already deleted
      } finally {
        setHighlightLoading(false);
      }
    };

    fetchHighlightedReview();
  }, [highlightId]);

  const fetchMenuReviews = async () => {
    if (!restaurantId) return;
    try {
      setMenuLoading(true);
      const res = await apiFetch(
        `/api/v1/menu-reviews/?restaurant=${restaurantId}&parent=null&page=${currentPage}&page_size=${reviewsPerPage}`
      );
      if (res.ok) {
        const data = await res.json();
        setMenuReviews(data.results || []);
        setTotalMenuReviewCount(data.count || 0);
        setMenuTotalPages(Math.ceil((data.count || 0) / reviewsPerPage) || 1);
      }
    } catch {
      // silent
    } finally {
      setMenuLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError('');

      const res = await apiFetch(
        `/api/v1/restaurant-reviews/?restaurant=${restaurantId}&page=${currentPage}&page_size=${reviewsPerPage}`
      );

      if (res.ok) {
        const data = await res.json();
        setReviews(data.results || []);
        setTotalReviewCount(data.count || 0);
        setTotalPages(Math.ceil(data.count / reviewsPerPage) || 1);
      } else {
        setError('Failed to load reviews');
      }
    } catch (err) {
      setError('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const togglePublish = async (id: number, current: boolean) => {
    const newValue = !current;
    // Optimistically update the list
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, is_published: newValue } : r))
    );
    // Optimistically update the selected review modal
    setSelectedReview((prev) =>
      prev && prev.id === id ? { ...prev, is_published: newValue } : prev
    );
    try {
      const res = await apiFetch(`/api/v1/restaurant-reviews/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: newValue }),
      });
      if (!res.ok) {
        // Revert on failure
        setReviews((prev) =>
          prev.map((r) => (r.id === id ? { ...r, is_published: current } : r))
        );
        setSelectedReview((prev) =>
          prev && prev.id === id ? { ...prev, is_published: current } : prev
        );
        alert('Failed to update status');
      }
    } catch {
      // Revert on error
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, is_published: current } : r))
      );
      setSelectedReview((prev) =>
        prev && prev.id === id ? { ...prev, is_published: current } : prev
      );
      alert('Failed to update status');
    }
  };

  const toggleMenuReviewPublish = async (id: number, current: boolean) => {
    const newValue = !current;
    // Optimistically update the list
    setMenuReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, is_published: newValue } : r))
    );
    // Optimistically update the selected menu review modal
    setSelectedMenuReview((prev) =>
      prev && prev.id === id ? { ...prev, is_published: newValue } : prev
    );
    try {
      const res = await apiFetch(`/api/v1/menu-reviews/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: newValue }),
      });
      if (!res.ok) {
        // Revert on failure
        setMenuReviews((prev) =>
          prev.map((r) => (r.id === id ? { ...r, is_published: current } : r))
        );
        setSelectedMenuReview((prev) =>
          prev && prev.id === id ? { ...prev, is_published: current } : prev
        );
        alert('Failed to update status');
      }
    } catch {
      // Revert on error
      setMenuReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, is_published: current } : r))
      );
      setSelectedMenuReview((prev) =>
        prev && prev.id === id ? { ...prev, is_published: current } : prev
      );
      alert('Failed to update status');
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getReviewName = (reviewText: string): string => {
    const match = reviewText.match(/^\[(.+?)\]/);
    return match ? match[1] : 'Anonymous';
  };

  const getReviewText = (reviewText: string): string => {
    return reviewText.replace(/^\[.+?\]\s*/, '');
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`w-3.5 h-3.5 ${i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-primary">Customer Reviews</h1>
          {restaurantName && (
            <p className="text-sm text-gray-500 mt-0.5">{restaurantName}</p>
          )}
        </div>
        <Badge variant="outline" className="text-sm px-4 py-1.5">
          Total: {activeTab === 'restaurant' ? totalReviewCount : totalMenuReviewCount}
        </Badge>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 mb-6 bg-gray-100 p-1 rounded-xl w-fit">
        <button
          // Page 1 on a tab switch: a page number from the other list means
          // nothing here, and asking for page 4 of a one-page list is an empty
          // screen the operator has to walk back from.
          onClick={() => {
            setActiveTab('restaurant');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'restaurant'
              ? 'bg-white text-primary shadow-sm'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Restaurant Reviews
          <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded-full">{totalReviewCount}</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('menu');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'menu'
              ? 'bg-white text-primary shadow-sm'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" />
          Menu Reviews
          <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded-full">{totalMenuReviewCount}</span>
        </button>
      </div>

      {highlightLoading && (
        <div className="flex items-center gap-2 text-sm text-primary mb-4 p-3 bg-blue-50 rounded-lg">
          <Loader2 className="w-4 h-4 animate-spin" />
          Opening review from notification...
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 p-4 rounded-lg mb-6">
          {error}
        </div>
      )}

      {/* Restaurant Reviews Tab */}
      {activeTab === 'restaurant' && (
        <>
          {loading ? (
            <TableSkeleton />
      ) : reviews.length === 0 ? (
        <Card className="py-16 text-center">
          <div className="flex flex-col items-center gap-3">
            <Star className="w-12 h-12 text-gray-300" />
            <p className="text-gray-500 text-lg">No reviews yet</p>
            <p className="text-sm text-gray-400">Reviews will appear here once customers leave feedback</p>
          </div>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Customer
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Rating
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Review
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Date
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Status
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Photos
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {reviews.map((review) => {
                    const isHighlighted = highlightId === String(review.id);
                    return (
                      <tr
                        key={review.id}
                        className={`hover:bg-gray-50 transition-colors ${isHighlighted ? 'bg-amber-50' : ''}`}
                        style={isHighlighted ? { borderLeft: '4px solid #513012' } : undefined}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm flex-shrink-0">
                              {review.user
                                ? `${review.user.first_name?.[0] || ''}${review.user.last_name?.[0] || ''}`.toUpperCase()
                                : getReviewName(review.review)[0].toUpperCase()}
                            </div>
                            <span className="text-sm font-medium text-gray-700 truncate max-w-[120px]">
                              {review.user
                                ? `${review.user.first_name} ${review.user.last_name || ''}`.trim()
                                : getReviewName(review.review)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {renderStars(review.rating)}
                          <span className="text-sm font-semibold text-gray-700 ml-1">
                            {review.rating}/5
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-600 line-clamp-2 max-w-[250px]">
                            {getReviewText(review.review)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 text-sm text-gray-500">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(review.created_on)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => togglePublish(review.id, review.is_published)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                              review.is_published
                                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            {review.is_published ? 'Published' : 'Hidden'}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          {review.photos?.length > 0 ? (
                            <div className="flex items-center gap-1">
                              <ImageIcon className="w-4 h-4 text-gray-400" />
                              <span className="text-sm text-gray-600">{review.photos.length}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">None</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedReview(review)}
                            className="text-primary hover:text-primary/80 hover:bg-primary/5"
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {reviews.map((review) => {
              const isHighlighted = highlightId === String(review.id);
              return (
                <Card
                  key={review.id}
                  className={`${isHighlighted ? 'border-2 border-primary bg-amber-50' : ''}`}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm flex-shrink-0">
                          {review.user
                            ? `${review.user.first_name?.[0] || ''}${review.user.last_name?.[0] || ''}`.toUpperCase()
                            : getReviewName(review.review)[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-700">
                            {review.user
                              ? `${review.user.first_name} ${review.user.last_name || ''}`.trim()
                              : getReviewName(review.review)}
                          </p>
                          <div className="flex items-center gap-1">
                            {renderStars(review.rating)}
                            <span className="text-xs font-semibold text-gray-700">
                              {review.rating}/5
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => togglePublish(review.id, review.is_published)}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          review.is_published
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {review.is_published ? 'Published' : 'Hidden'}
                      </button>
                    </div>

                    <p className="text-sm text-gray-600 line-clamp-2">
                      {getReviewText(review.review)}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(review.created_on)}
                      </div>
                      <div className="flex items-center gap-3">
                        {review.photos?.length > 0 && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <ImageIcon className="w-3.5 h-3.5" />
                            {review.photos.length}
                          </div>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedReview(review)}
                          className="text-primary hover:text-primary/80 hover:bg-primary/5 p-1 h-auto"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row justify-center items-center gap-3 mt-8">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="w-9 h-9 p-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>

                <span className="text-sm text-gray-600 font-medium px-2">
                  Page {currentPage} of {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="w-9 h-9 p-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
        </>
      )}

      {/* Menu Reviews Tab */}
      {activeTab === 'menu' && (
        <>
          {menuLoading ? (
            <TableSkeleton />
          ) : menuReviews.length === 0 ? (
            <Card className="py-16 text-center">
              <div className="flex flex-col items-center gap-3">
                <UtensilsCrossed className="w-12 h-12 text-gray-300" />
                <p className="text-gray-500 text-lg">No menu reviews yet</p>
                <p className="text-sm text-gray-400">Menu reviews will appear here once customers rate their food</p>
              </div>
            </Card>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Customer</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Menu Item</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Rating</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Review</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Date</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Status</th>
                        <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider px-4 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {menuReviews.map((review) => (
                        <tr key={review.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm flex-shrink-0">
                                {review.user ? `${review.user.first_name?.[0] || ''}${review.user.last_name?.[0] || ''}`.toUpperCase() : 'A'}
                              </div>
                              <span className="text-sm font-medium text-gray-700 truncate max-w-[120px]">
                                {review.user ? `${review.user.first_name} ${review.user.last_name || ''}`.trim() : 'Anonymous'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium text-gray-700">{review.menu_name}</span>
                          </td>
                          <td className="px-4 py-3">
                            {renderStars(review.rating)}
                            <span className="text-sm font-semibold text-gray-700 ml-1">{review.rating}/5</span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm text-gray-600 line-clamp-2 max-w-[250px]">{review.review}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 text-sm text-gray-500">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatDate(review.created_on)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => toggleMenuReviewPublish(review.id, review.is_published)}
                              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                                review.is_published ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              {review.is_published ? 'Published' : 'Hidden'}
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedMenuReview(review)} className="text-primary hover:text-primary/80 hover:bg-primary/5">
                              <Eye className="w-4 h-4 mr-1" />
                              View
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {menuReviews.map((review) => (
                  <Card key={review.id}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm flex-shrink-0">
                            {review.user ? `${review.user.first_name?.[0] || ''}${review.user.last_name?.[0] || ''}`.toUpperCase() : 'A'}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-700">
                              {review.user ? `${review.user.first_name} ${review.user.last_name || ''}`.trim() : 'Anonymous'}
                            </p>
                            <div className="flex items-center gap-1">
                              {renderStars(review.rating)}
                              <span className="text-xs font-semibold text-gray-700">{review.rating}/5</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => toggleMenuReviewPublish(review.id, review.is_published)}
                          className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            review.is_published ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {review.is_published ? 'Published' : 'Hidden'}
                        </button>
                      </div>
                      <p className="text-sm font-medium text-gray-800">🍽️ {review.menu_name}</p>
                      <p className="text-sm text-gray-600 line-clamp-2">{review.review}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(review.created_on)}
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedMenuReview(review)} className="text-primary hover:text-primary/80 hover:bg-primary/5 p-1 h-auto">
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Menu Reviews Pagination */}
              {menuTotalPages > 1 && (
                <div className="flex flex-col sm:flex-row justify-center items-center gap-3 mt-8">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="w-9 h-9 p-0">
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm text-gray-600 font-medium px-2">Page {currentPage} of {menuTotalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.min(menuTotalPages, prev + 1))} disabled={currentPage === menuTotalPages} className="w-9 h-9 p-0">
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Menu Review Detail Modal */}
      {selectedMenuReview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedMenuReview(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-primary">Menu Review Details</h3>
              <button onClick={() => setSelectedMenuReview(null)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                    {selectedMenuReview.user ? `${selectedMenuReview.user.first_name?.[0] || ''}${selectedMenuReview.user.last_name?.[0] || ''}`.toUpperCase() : 'A'}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800 text-lg">
                      {selectedMenuReview.user ? `${selectedMenuReview.user.first_name} ${selectedMenuReview.user.last_name || ''}`.trim() : 'Anonymous'}
                    </p>
                    <div className="flex items-center gap-2">
                      {renderStars(selectedMenuReview.rating)}
                      <span className="font-bold text-gray-700">{selectedMenuReview.rating}/5</span>
                    </div>
                  </div>
                </div>
                <Badge variant={selectedMenuReview.is_published ? 'default' : 'secondary'}>
                  {selectedMenuReview.is_published ? 'Published' : 'Hidden'}
                </Badge>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm font-semibold text-gray-700 mb-2">🍽️ {selectedMenuReview.menu_name}</p>
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{selectedMenuReview.review}</p>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Calendar className="w-4 h-4" />
                {formatDate(selectedMenuReview.created_on)}
              </div>
              <div className="flex gap-3 pt-4 border-t border-gray-100">
                <Button onClick={() => toggleMenuReviewPublish(selectedMenuReview.id, selectedMenuReview.is_published)} variant={selectedMenuReview.is_published ? 'outline' : 'default'} className="flex-1">
                  {selectedMenuReview.is_published ? 'Hide Review' : 'Publish Review'}
                </Button>
                <Button variant="ghost" onClick={() => setSelectedMenuReview(null)}>Close</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Restaurant Review Detail Modal */}
      {selectedReview && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedReview(null)}
        >
          <div 
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-primary">Review Details</h3>
              <button
                onClick={() => setSelectedReview(null)}
                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Customer Info */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                    {selectedReview.user
                      ? `${selectedReview.user.first_name?.[0] || ''}${selectedReview.user.last_name?.[0] || ''}`.toUpperCase()
                      : getReviewName(selectedReview.review)[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800 text-lg">
                      {selectedReview.user
                        ? `${selectedReview.user.first_name} ${selectedReview.user.last_name || ''}`.trim()
                        : getReviewName(selectedReview.review)}
                    </p>
                    <div className="flex items-center gap-2">
                      {renderStars(selectedReview.rating)}
                      <span className="font-bold text-gray-700">
                        {selectedReview.rating}/5
                      </span>
                    </div>
                  </div>
                </div>
                <Badge variant={selectedReview.is_published ? "default" : "secondary"}>
                  {selectedReview.is_published ? "Published" : "Hidden"}
                </Badge>
              </div>

              {/* Review Text */}
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {getReviewText(selectedReview.review)}
                </p>
              </div>

              {/* Date */}
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Calendar className="w-4 h-4" />
                {formatDate(selectedReview.created_on)}
              </div>

              {/* Photos */}
              {selectedReview.photos?.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" />
                    Photos ({selectedReview.photos.length})
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selectedReview.photos.map((photo: any) => (
                      <div key={photo.id} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200">
                        <Image
                          src={photo.photo_url}
                          alt="Review photo"
                          fill
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-100">
                <Button
                  onClick={() => togglePublish(selectedReview.id, selectedReview.is_published)}
                  variant={selectedReview.is_published ? "outline" : "default"}
                  className="flex-1"
                >
                  {selectedReview.is_published ? 'Hide Review' : 'Publish Review'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setSelectedReview(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Table Skeleton
function TableSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Customer', 'Rating', 'Review', 'Date', 'Status', 'Photos', 'Action'].map((header) => (
                <th key={header} className="text-left px-4 py-3">
                  <Skeleton className="h-3 w-16 bg-gray-200" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {[...Array(5)].map((_, i) => (
              <tr key={i}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-8 h-8 rounded-full bg-gray-200" />
                    <Skeleton className="h-4 w-20 bg-gray-200" />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-24 bg-gray-200" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-32 bg-gray-200" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-20 bg-gray-200" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-6 w-16 rounded-full bg-gray-200" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-8 bg-gray-200" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-8 w-16 rounded bg-gray-200" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function RestaurantReviewsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <RestaurantReviewsContent />
    </Suspense>
  );
}