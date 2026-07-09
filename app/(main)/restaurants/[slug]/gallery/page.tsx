import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';

import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { resolveUrl } from '@/lib/utils';
import RestaurantPhotoGrid from '@/components/restaurant/RestaurantPhotoGrid';
import RestaurantCTA from '@/components/home/CTAA';

interface PageProps {
  params: Promise<{ slug: string }>;
}

// ── Gallery Skeleton ─────────────────────────────────────────
function GallerySkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Hero Skeleton */}
      <div className="relative w-full h-32 bg-gradient-to-br from-primary via-[#132842] to-primary py-24 md:py-29 overflow-hidden">
        {/* Background Blobs */}
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-secondary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />

        <div className="absolute bottom-0 left-0 right-0 px-6 pb-8">
          <div className="max-w-7xl mx-auto">
            <div className="h-10 w-64 bg-white/20 rounded-full mx-auto mb-2 animate-pulse" />
            <div className="h-10 w-32 bg-accent/30 rounded-full mx-auto mb-2 animate-pulse" />
            <div className="h-4 w-40 bg-white/10 rounded-full mx-auto mb-8 animate-pulse" />
          </div>
        </div>
      </div>

      {/* Photo Grid Skeleton */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              className="relative aspect-square rounded-2xl overflow-hidden bg-white border border-primary/5 shadow-sm animate-pulse"
            >
              <div className="absolute inset-0 bg-primary/5" />
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <div className="h-3 w-3/4 bg-primary/10 rounded-full mb-2" />
                <div className="h-2.5 w-1/2 bg-primary/5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Gallery - Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return { title: 'Gallery - Restaurant Not Found' };

  const galleryPhotos = restaurant.photos?.filter((p: any) => p.purpose === 'gallery') ?? [];
  const photoUrl = galleryPhotos[0]?.photo_url;
  const resolvedUrl = photoUrl ? resolveUrl(photoUrl) : null;

  const seo = (restaurant as any).seo;
  const pageUrl = seo?.canonical_url ? `${seo.canonical_url}gallery/` : undefined;

  return {
    title: `${restaurant.name} - Gallery`,
    description: `View all photos of ${restaurant.name}`,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: `${restaurant.name} Gallery`,
      type: 'website',
      url: pageUrl,
      images: resolvedUrl
        ? [{ url: resolvedUrl, width: 1200, height: 630, alt: `${restaurant.name} Gallery` }]
        : seo?.open_graph?.['og:image']
        ? [{ url: seo.open_graph['og:image'], width: 1200, height: 630, alt: `${restaurant.name} Gallery` }]
        : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${restaurant.name} Gallery`,
      description: `View all photos of ${restaurant.name}`,
      ...(resolvedUrl && { images: [resolvedUrl] }),
    },
    ...(pageUrl && { alternates: { canonical: pageUrl } }),
    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function RestaurantGalleryPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);

  if (!restaurantId) return notFound();

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return notFound();

  const galleryPhotos = restaurant.photos?.filter((p: any) => p.purpose === 'gallery') ?? [];

  if (galleryPhotos.length === 0) {
    return notFound();
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <Suspense fallback={<GallerySkeleton />}>
        <div className="relative w-full h-32 bg-gradient-to-br from-primary via-[#132842] to-primary py-24 md:py-29 overflow-hidden">
          {/* Background Blobs */}
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-secondary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4 pointer-events-none" />

          <div className="absolute bottom-0 left-0 right-0 px-6 pb-8">
            <div className="max-w-7xl mx-auto">
              <h1 className="text-white text-3xl sm:text-4xl md:text-5xl font-bold text-center mb-2 leading-tight">
                {restaurant.name}<br />
                <span className="text-accent">Gallery</span>
              </h1>
              <p className="text-white/70 text-sm text-center mb-8">
                {galleryPhotos.length} Beautiful Photos
              </p>
            </div>
          </div>

          {/* Bottom accent line */}
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <RestaurantPhotoGrid
            photos={galleryPhotos}
            restaurantName={restaurant.name}
            perPage={15}
          />
        </div>

        <RestaurantCTA slug={slug} />
      </Suspense>
    </div>
  );
}