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

  return {
    title: `${restaurant.name} - Gallery`,
    description: `View all photos of ${restaurant.name}`,
    openGraph: {
      title: `${restaurant.name} Gallery`,
      images: resolvedUrl ? [{ url: resolvedUrl }] : [],
    },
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
    <div className="min-h-screen bg-white">
      <div className="relative w-full h-36 sm:h-32 bg-gradient-to-br from-[#0E0B07] via-[#2B1A0A] via-40% to-[#C8914A] py-20 overflow-hidden">
        
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-8">
          <div className="max-w-7xl mx-auto">
            <Link 
              href={`/restaurants/${slug}`}
              className="text-white/70 hover:text-white flex items-center gap-2 mb-3 text-sm"
            >
              ← Back to Restaurant
            </Link>
            
            <h1 className="text-3xl sm:text-4xl font-bold text-white">
              {restaurant.name} Gallery
            </h1>
            <p className="text-white/80 mt-2 text-lg">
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