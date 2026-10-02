import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import ReviewSection from '@/components/home/ReviewSection';
import MenuReviewSection from '@/components/home/MenuReviewSection';

import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { siteUrl, breadcrumbsJsonLd, reviewsJsonLd } from '@/lib/seo';
import { toSlug } from '@/lib/slug';
import JsonLd from '@/components/seo/JsonLd';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface ApiReview {
  rating?: number;
  review?: string;
  created_on?: string;
  parent?: number | null;
  user?: { first_name?: string; last_name?: string } | null;
}

/** Published top-level reviews for the schema graph — never invented. */
async function getPublishedReviews(restaurantId: number): Promise<ApiReview[]> {
  try {
    const res = await fetch(
      `${API_URL}/api/v1/restaurant-reviews/?restaurant=${restaurantId}&page_size=20`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data: { results?: ApiReview[] } | ApiReview[] = await res.json();
    const rows = Array.isArray(data) ? data : data.results ?? [];
    return rows.filter((review) => (review.parent ?? null) === null && (review.rating ?? 0) > 0);
  } catch {
    return [];
  }
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);

  if (!restaurantId) {
    return {
      title: 'Restaurant Reviews Not Found',
    };
  }

  const restaurant = await getRestaurantDetail(restaurantId);

  if (!restaurant) {
    return {
      title: 'Restaurant Reviews Not Found',
    };
  }

  const seo = restaurant.seo;

  return {
    title:
      seo?.title
        ? `Reviews - ${seo.title}`
        : `Reviews | ${restaurant.name}`,

    description:
      seo?.meta_description ??
      `Read customer reviews and ratings for ${restaurant.name}`,

    keywords: seo?.keywords ?? [],

    openGraph: {
      title: `Reviews | ${restaurant.name}`,
      description:
        seo?.meta_description ??
        `Read customer reviews and ratings for ${restaurant.name}`,
      type: 'website',
      url: siteUrl(`/restaurants/${slug}/reviews`),
      siteName: restaurant.name,
    },

    twitter: {
      card: 'summary_large_image',
      title: `Reviews | ${restaurant.name}`,
      description:
        seo?.meta_description ??
        `Read customer reviews and ratings for ${restaurant.name}`,
    },

    alternates: {
      canonical: siteUrl(`/restaurants/${slug}/reviews`),
    },

    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function ReviewPage({
  params,
}: PageProps) {
  const { slug } = await params;

  const restaurantId = await getRestaurantIdBySlug(slug);

  if (!restaurantId) return notFound();

  const restaurant = await getRestaurantDetail(restaurantId);

  if (!restaurant) return notFound();

  const canonicalSlug = toSlug(restaurant.name);
  const reviewsPageUrl = siteUrl(`/restaurants/${canonicalSlug}/reviews`);
  // The entity @id is the restaurant's canonical home URL, so the ratings and
  // reviews attach to the same entity the restaurant page defines.
  const restaurantUrl = siteUrl(`/restaurants/${canonicalSlug}`);

  const publishedReviews = await getPublishedReviews(restaurantId);
  const reviewsLd = reviewsJsonLd({
    name: restaurant.name,
    url: restaurantUrl,
    ratingAverage: restaurant.rating_average,
    ratingCount: restaurant.rating_count,
    reviews: publishedReviews.map((review) => {
      const raw = review.review ?? '';
      const nameFromText = /^\[([^\]]+)\]/.exec(raw)?.[1];
      const author =
        review.user?.first_name || review.user?.last_name
          ? [review.user?.first_name, review.user?.last_name].filter(Boolean).join(' ')
          : nameFromText;
      return {
        rating: Number(review.rating) || 0,
        text: raw.replace(/^\[[^\]]+\]\s*/, '').trim(),
        author: author || null,
        date: review.created_on ? new Date(review.created_on).toISOString().slice(0, 10) : null,
      };
    }),
  });

  return (
    <div className="min-h-screen bg-[#fafafa]">
      {reviewsLd && <JsonLd data={reviewsLd} />}
      <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, reviewsPageUrl)}
      />

      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1a0f00] via-[#2d1a0a] to-[#1a0f00]">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }} />
        </div>

        <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="text-center">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20 mb-6">
              <span className="text-amber-400 text-lg">⭐</span>
              <span className="text-white/80 text-sm font-medium">Customer Reviews</span>
            </div>

            {/* Title */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white mb-4 leading-tight">
              Reviews of{' '}
              <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
                {restaurant.name}
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-white/60 text-lg md:text-xl max-w-2xl mx-auto mb-8">
              See what our customers are saying about their dining experience
            </p>

            {/* Stats */}
            <div className="flex flex-wrap items-center justify-center gap-8">
              <div className="flex items-center gap-2 text-white/80">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <span className="text-amber-400">💬</span>
                </div>
                <span className="text-sm font-medium">Honest Reviews</span>
              </div>
              <div className="flex items-center gap-2 text-white/80">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <span className="text-amber-400">⭐</span>
                </div>
                <span className="text-sm font-medium">Star Ratings</span>
              </div>
              <div className="flex items-center gap-2 text-white/80">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <span className="text-amber-400">📸</span>
                </div>
                <span className="text-sm font-medium">Photo Reviews</span>
              </div>
            </div>
          </div>
        </div>

          </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        {/* Restaurant Reviews Section */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-8 bg-gradient-to-b from-amber-400 to-orange-500 rounded-full" />
            <h2 className="text-2xl font-bold text-gray-900">Restaurant Reviews</h2>
          </div>
          <ReviewSection restaurantId={restaurantId} />
        </div>

        {/* Menu Reviews Section */}
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-8 bg-gradient-to-b from-amber-400 to-orange-500 rounded-full" />
            <h2 className="text-2xl font-bold text-gray-900">Menu Item Reviews</h2>
          </div>
          <MenuReviewSection restaurantId={restaurantId} />
        </div>
      </div>
    </div>
  );
}