'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { MapPin, Eye } from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';
// 👇 1. Import shared captcha service
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha"; 

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface Restaurant {
  id: number;
  name: string;
  city: string;
  status: boolean;
  availability: string;
  venue_type?: 'restaurant' | 'hotel';   // ← optional add
  view_count: number;
  coverPhotoUrl?: string | null;
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function resolvePhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL?.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function fetchCoverPhoto(restaurantId: number): Promise<string | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/photo/?type=restaurant&object_id=${restaurantId}&purpose=cover`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const photo = data.results?.[0];
    return photo?.photo_url ?? null;
  } catch {
    return null;
  }
}

async function fetchAvgRating(restaurantId: number): Promise<{ avg: number; count: number }> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant-reviews/?restaurant=${restaurantId}&page_size=200`,
      { cache: 'no-store' }
    );
    if (!res.ok) return { avg: 0, count: 0 };
    const data = await res.json();
    const reviews: { rating: number; parent: number | null }[] = data.results ?? [];
    const topLevel = reviews.filter((r) => r.parent === null);
    if (topLevel.length === 0) return { avg: 0, count: 0 };
    const avg = topLevel.reduce((s, r) => s + r.rating, 0) / topLevel.length;
    return { avg, count: topLevel.length };
  } catch {
    return { avg: 0, count: 0 };
  }
}

// ── Star Rating ──────────────────────────────────────────────
function StarRating({ restaurantId }: { restaurantId: number }) {
  const [myRating, setMyRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [avg, setAvg] = useState(0);
  const [count, setCount] = useState(0);

  const loadAvg = () => {
    fetchAvgRating(restaurantId).then(({ avg, count }) => {
      setAvg(avg);
      setCount(count);
    });
  };

  useEffect(() => { loadAvg(); }, [restaurantId]);

  const handleRate = async (val: number) => {
    if (submitting) return;
    setMyRating(val);
    setSubmitting(true);

    const payload = JSON.stringify({
      restaurant: restaurantId,
      rating: val,
      review: '[Quick rating]',
      is_published: true,
    });

    const executeRequest = async (token: string) => {
      return fetch(`${BASE_URL}/api/v1/restaurant-reviews/`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Captcha-Token': token // Sent via Header
        },
        body: payload,
      });
    };

    try {
      let token = await getCaptchaToken('quick_rating');
      let res = await executeRequest(token);

      if (res.status === 403) {
        clearCaptchaSession();
        token = await getCaptchaToken('quick_rating');
        res = await executeRequest(token);
      }

      if (res.ok) { 
        setSubmitted(true); 
        setTimeout(() => loadAvg(), 500); 
      } else {
        setMyRating(0); 
      }
    } catch { 
      setMyRating(0); 
    } finally { 
      setSubmitting(false); 
    }
  };

  const displayRating = hover || myRating;

  return (
    <div onClick={(e) => e.preventDefault()} className="mt-auto pt-2 border-t border-primary/10">
      {count > 0 && (
        <div className="flex items-center gap-1.5 mb-1">
          <span className="text-secondary text-[10px] font-bold">{avg.toFixed(1)}</span>
          <div className="flex gap-0.5">
            {[1,2,3,4,5].map((s) => (
              <span key={s} className="text-[10px]" style={{ color: s <= Math.round(avg) ? 'accent' : 'primary20' }}>★</span>
            ))}
          </div>
          <span className="text-[9px] text-primary/40 font-medium">({count})</span>
        </div>
      )}

      <div>
        <p className="text-[9px] text-primary/50 tracking-[0.2em] uppercase mb-1 font-semibold">
          {submitted ? 'Rated' : 'Rate'}
        </p>

        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={submitted || submitting}
              onMouseEnter={() => !submitted && setHover(star)}
              onMouseLeave={() => !submitted && setHover(0)}
              onClick={() => !submitted && handleRate(star)}
              className="text-sm leading-none focus:outline-none transition-transform hover:scale-125 disabled:cursor-default"
              aria-label={`Rate ${star} stars`}
            >
              <span
                style={{
                  color: star <= displayRating ? 'accent' : 'primary30',
                  textShadow: star <= displayRating ? '0 0 4px rgba(255, 183, 3, 0.4)' : 'none'
                }}
              >
                ★
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-[1.5rem] overflow-hidden bg-white border border-primary/5 animate-pulse relative h-full flex flex-col shadow-sm">
      <div className="relative h-44 sm:h-48 bg-gray-200 shrink-0">
        <div className="absolute top-3 left-3 h-5 w-16 rounded-full bg-gray-200" />
        <div className="absolute top-3 right-3 h-6 w-12 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-col flex-1 p-4 sm:p-5 gap-2">
        <div className="h-5 bg-gray-200 rounded-full w-3/4" />
        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 rounded-full bg-gray-200 shrink-0" />
          <div className="h-3 bg-gray-200 rounded-full w-1/2" />
        </div>
        <div className="flex-1" />
        <div className="mt-auto pt-3 border-t border-gray-200 space-y-2">
          <div className="h-3 bg-gray-200 rounded-full w-1/4" />
          <div className="flex gap-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-4 h-4 rounded-full bg-gray-200" />
            ))}
          </div>
          <div className="h-2.5 bg-gray-200 rounded-full w-1/3" />
        </div>
      </div>
    </div>
  );
}

function SkeletonCardMobile() {
  return (
    <div className="rounded-2xl overflow-hidden bg-white border border-primary/5 animate-pulse flex shadow-sm">
      <div className="relative w-32 h-32 sm:w-40 sm:h-32 bg-gray-200 shrink-0">
        <div className="absolute top-2 left-2 h-4 w-12 rounded-full bg-gray-200" />
        <div className="absolute top-2 right-2 h-5 w-10 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-col flex-1 p-3 sm:p-4 gap-2">
        <div className="h-4 bg-gray-200 rounded-full w-3/4" />
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-gray-200 shrink-0" />
          <div className="h-3 bg-gray-200 rounded-full w-1/2" />
        </div>
        <div className="flex-1" />
        <div className="mt-auto pt-2 border-t border-gray-200 space-y-1.5">
          <div className="h-2.5 bg-gray-200 rounded-full w-1/3" />
          <div className="flex gap-0.5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-3.5 h-3.5 rounded-full bg-gray-200" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FeaturedRestaurants() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRestaurantsWithPhotos = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${BASE_URL}/api/v1/restaurant/?status=true&page_size=10`, 
          { cache: 'no-store' });
        if (!res.ok) { setRestaurants([]); return; }
        const data = await res.json();
        const restaurantList: Restaurant[] = data.results ?? [];
        const photosPromises = restaurantList.map(r => fetchCoverPhoto(r.id));
        const photos = await Promise.all(photosPromises);
        setRestaurants(restaurantList.map((r, i) => ({ ...r, coverPhotoUrl: photos[i] })));
      } catch (err) {
        console.error('Failed to fetch restaurants:', err);
        setRestaurants([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRestaurantsWithPhotos();
  }, []);

  return (
<section className="relative py-8 overflow-hidden bg-[#FDF8F0]">
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-12 lg:px-16">

        <SectionHeader
               badge="DISCOVER THE BEST • ›"
          title="Featured"
          highlight="Restaurants"
          subtitle="Handpicked places bringing you authentic flavors, warm hospitality, and unforgettable dining experiences across Nepal."
        />

        {loading ? (
          <>
            {/* Mobile Skeleton - Horizontal Cards */}
<div className="sm:hidden flex flex-col gap-2.5 mt-6">
              {[...Array(4)].map((_, i) => <SkeletonCardMobile key={i} />)}
            </div>
            <div className="hidden sm:grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 mt-8">
              {[...Array(10)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          </>
        ) : restaurants.length === 0 ? (
          <p className="text-center text-primary/40 py-10 font-light">No restaurants available at the moment</p>
        ) : (
          <>
            {/* Mobile - Horizontal Cards Vertical List */}
            <div className="sm:hidden flex flex-col gap-3 mt-8">
              {restaurants.map((restaurant, index) => {
                const photo = resolvePhoto(restaurant.coverPhotoUrl);
                return (
                  <motion.div
                    key={restaurant.id}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                  >
                    <Link
                      href={`/restaurants/${toSlug(restaurant.name)}`}
                      className="group flex rounded-2xl overflow-hidden border border-primary/10 hover:border-accent/50 bg-white shadow-sm hover:shadow-md transition-all duration-300"
                    >
                      {/* Image Section */}
<div className="relative w-28 h-28 shrink-0 overflow-hidden bg-primary/5">
                        {photo ? (
                          <Image
                            src={photo}
                            alt={restaurant.name}
                            fill
                            sizes="128px"
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <span className="text-3xl opacity-30">🍽️</span>
                          </div>
                        )}
                        
                      {restaurant.view_count > 0 && (
                          <span className="absolute top-3 right-3 bg-secondary text-white text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 z-10 shadow-sm">
                            <Eye className="w-2.5 h-2.5" />
                            {restaurant.view_count >= 1000
                              ? `${(restaurant.view_count / 1000).toFixed(1)}k`
                              : restaurant.view_count}
                          </span>
                        )}
                        {restaurant.venue_type === 'hotel' && (
                          <span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm text-primary text-[9px] font-bold px-2 py-0.5 rounded-full z-10 shadow-sm">
                            🏨 Hotel
                          </span>
                        )}
                      </div>

                      {/* Content Section */}
<div className="flex flex-col flex-1 p-2.5 gap-1">
<h3 className="font-semibold text-primary text-xs leading-tight line-clamp-1 group-hover:text-secondary transition-colors">
                          {restaurant.name}
                        </h3>
                        <div className="flex items-center gap-1">
<MapPin className="w-2.5 h-2.5 shrink-0 text-accent" />
                          <p className="text-[10px] font-medium text-primary/60 truncate">{restaurant.city}</p>
                        </div>
                        <div className="flex-1" />
                        <StarRating restaurantId={restaurant.id} />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>

            {/* Desktop/Tablet - Grid Layout */}
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
              className="hidden sm:grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 mt-8"
            >
              {restaurants.map((restaurant) => {
                const photo = resolvePhoto(restaurant.coverPhotoUrl);
                return (
                  <motion.div
                    key={restaurant.id}
                    variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } } }}
                  >
                    <Link
                      href={`/restaurants/${toSlug(restaurant.name)}`}
                      className="group flex flex-col rounded-[1.5rem] overflow-hidden border border-primary/10 hover:border-accent/50 bg-white shadow-sm hover:shadow-lg hover:shadow-accent/5 transition-all duration-300 h-full"
                    >
                      <div className="relative h-44 sm:h-40 overflow-hidden bg-primary/5 shrink-0">
                        {photo ? (
                          <Image
                            src={photo}
                            alt={restaurant.name}
                            fill
                            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            className="object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full bg-gradient-to-br from-accent/10 to-secondary/10">
                            <span className="text-5xl opacity-30">🍽️</span>
                          </div>
                        )}

                        {restaurant.availability && !/^\d{4}-\d{2}-\d{2}/.test(restaurant.availability) && (
                          <span className="absolute top-3 left-3 bg-accent text-primary text-[9px] font-bold px-2.5 py-1 rounded-full tracking-[0.15em] uppercase z-10 shadow-sm">
                            {restaurant.availability}
                          </span>
                        )}

                       {restaurant.view_count > 0 && (
                          <span className="absolute top-3 right-3 bg-secondary text-white text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 z-10 shadow-sm">
                            <Eye className="w-3 h-3" />
                            {restaurant.view_count >= 1000
                              ? `${(restaurant.view_count / 1000).toFixed(1)}k`
                              : restaurant.view_count}
                          </span>
                        )}
                        {restaurant.venue_type === 'hotel' && (
                          <span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm text-primary text-[9px] font-bold px-2 py-0.5 rounded-full z-10 shadow-sm">
                            🏨 Hotel
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col flex-1 p-4 sm:p-5 gap-2">
                        <h3 className="font-semibold text-primary text-base sm:text-lg leading-snug line-clamp-1 group-hover:text-secondary transition-colors">
                          {restaurant.name}
                        </h3>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-accent" />
                          <p className="text-xs font-medium text-primary/70 truncate">{restaurant.city}</p>
                        </div>
                        <StarRating restaurantId={restaurant.id} />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
        <div className="flex justify-center mt-8">
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-2 text-sm font-semibold border rounded-xl px-4 py-2 transition-all  text-red-600 border-secondary duration-300 shadow-lg hover:shadow-xl"
          >
            View All Restaurants
          </Link>
        </div>
          </>
        )}
      </div>
    </section>
  );
}