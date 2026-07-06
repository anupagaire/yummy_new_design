import { notFound } from 'next/navigation';
import Link from 'next/link';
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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Gallery - Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return { title: 'Gallery - Restaurant Not Found' };

  const galleryPhotos = restaurant.photos?.filter((p: any) => p.purpose === 'gallery') ?? [];
  const photoUrl = galleryPhotos[0]?.photo_url;
  const resolvedUrl = photoUrl ? resolveUrl(photoUrl) : null;

  // Reuse restaurant-level SEO where available, so gallery page benefits
  // from the same canonical/robots/keywords settings as the main page.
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

  // Gallery purpose matra filter garne
  const galleryPhotos = restaurant.photos?.filter((p: any) => p.purpose === 'gallery') ?? [];

  if (galleryPhotos.length === 0) {
    return notFound();
  }

  return (
    <div className="min-h-screen ">
      <div className="relative w-full h-32   bg-gradient-to-br from-primary via-[#132842] to-primary py-24 md:py-29 overflow-hidden">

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
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <RestaurantPhotoGrid
          photos={galleryPhotos}
          restaurantName={restaurant.name}
          perPage={15}
        />
      </div>
      <RestaurantCTA slug={slug} />
    </div>
  );
}