'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { MapPin, Eye } from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';
// 👇 1. Import shared captcha service
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";
import type { FeaturedRestaurant } from '@/lib/homeData';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const ACCENT = '#FFB703';
const MUTED_STAR = '#E0D5C7';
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
  const base = process.env.NEXT_PUBLIC_API_URL;
  const cleanBase = base?.endsWith('/') ? base.slice(0, -1) : base;
  return `${cleanBase}${url.startsWith('/') ? '' : '/'}${url}`;
}

// ── Star Rating ──────────────────────────────────────────────
// Data comes pre-rendered from the server; this only handles the user's
// own quick-rating interaction (no per-restaurant review fetches on load).
//
// Picking a star opens the rating dialog rather than submitting on the spot:
// the dialog is where the visible CAPTCHA widget lives, because a card in a
// 4–5 column grid is nowhere near the ~300px a Turnstile box needs.
function StarRating({
  existingRating,
  onPick,
}: {
  existingRating: number;
  onPick: (stars: number) => void;
}) {
  const [hover, setHover] = useState(0);
  const submitted = existingRating > 0;
  const displayRating = hover || existingRating;

  return (
    <div onClick={(e) => e.preventDefault()} className="mt-auto pt-2 border-t border-primary/10">
      <div>
        <p className="text-[9px] text-primary/50 tracking-[0.2em] uppercase mb-1 font-semibold">
          {submitted ? 'Rated' : 'Rate'}
        </p>

        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={submitted}
              onMouseEnter={() => !submitted && setHover(star)}
              onMouseLeave={() => !submitted && setHover(0)}
              onClick={() => !submitted && onPick(star)}
              className="text-sm leading-none focus:outline-none transition-transform hover:scale-125 disabled:cursor-default"
              aria-label={submitted ? `Rated ${existingRating} star(s)` : `Rate ${star} stars`}
            >
              <span
                style={{
                  color: star <= displayRating ? ACCENT : MUTED_STAR,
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

// ── Rating dialog ────────────────────────────────────────────
// One dialog for the whole section, so exactly one `quick_rating` widget is
// mounted at a time (the captcha service keys widgets by action). Solving the
// widget hands its token to the `getCaptchaToken('quick_rating')` call below.
interface RatingTarget {
  id: number;
  name: string;
  city: string;
  stars: number;
}

function RatingDialog({
  target,
  onClose,
  onRated,
}: {
  target: RatingTarget;
  onClose: () => void;
  onRated: (restaurantId: number, stars: number) => void;
}) {
  const [rating, setRating] = useState(target.stars);
  const [hover, setHover] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');

    const payload = JSON.stringify({
      restaurant: target.id,
      rating,
      review: '[Quick rating]',
      is_published: true,
    });

    const executeRequest = async (token: string) => {
      return fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant-reviews/`, {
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
        onRated(target.id, rating);
      } else {
        setError('Could not save your rating. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary/60 flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-sm p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-primary/50 hover:text-secondary text-xl leading-none transition-colors"
        >
          ✕
        </button>

        <h3 className="text-lg font-bold text-primary pr-6">Rate {target.name}</h3>
        <p className="text-sm text-primary/60 mt-1">📍 {target.city}</p>

        <div className="flex gap-1 mt-4 mb-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHover(star)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(star)}
              className="text-3xl leading-none focus:outline-none transition-transform hover:scale-110"
              aria-label={`Rate ${star} stars`}
            >
              <span style={{ color: star <= (hover || rating) ? ACCENT : MUTED_STAR }}>★</span>
            </button>
          ))}
        </div>

        {/* Visible widget for the captcha this submit actually sends. */}
        <div className="flex justify-center mt-3">
          <CaptchaField action="quick_rating" />
        </div>

        {error && <p className="text-xs text-red-500 mt-3">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={!rating || submitting}
          className="w-full mt-4 bg-secondary text-white py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 hover:bg-[#c62d39] transition-colors"
        >
          {submitting ? 'Saving...' : 'Submit Rating'}
        </button>

        <p className="text-[10px] text-gray-400 text-center mt-3 leading-relaxed">
          Protected by reCAPTCHA —{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Privacy</a>{' '}
          &amp;{' '}
          <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Terms</a> apply.
        </p>
      </div>
    </div>
  );
}

export default function FeaturedRestaurants({ restaurants }: { restaurants: FeaturedRestaurant[] }) {
  // Ratings submitted in this session, keyed by restaurant id, so the card
  // shows "Rated" while the dialog is the only place a rating is submitted.
  const [rated, setRated] = useState<Record<number, number>>({});
  const [target, setTarget] = useState<RatingTarget | null>(null);

  const openRating = (restaurant: FeaturedRestaurant, stars: number) =>
    setTarget({ id: restaurant.id, name: restaurant.name, city: restaurant.city, stars });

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

        {restaurants.length === 0 ? (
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
                        <StarRating
                          existingRating={rated[restaurant.id] ?? 0}
                          onPick={(stars) => openRating(restaurant, stars)}
                        />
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
                        <StarRating
                          existingRating={rated[restaurant.id] ?? 0}
                          onPick={(stars) => openRating(restaurant, stars)}
                        />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
        {target && (
          <RatingDialog
            key={target.id}
            target={target}
            onClose={() => setTarget(null)}
            onRated={(restaurantId, stars) => {
              setRated((prev) => ({ ...prev, [restaurantId]: stars }));
              setTarget(null);
            }}
          />
        )}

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
