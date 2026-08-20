import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

import ReviewSection from '@/components/home/ReviewSection';

import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { siteUrl, breadcrumbsJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';

interface PageProps {
  params: { slug: string };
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

  return (

<div className="min-h-screen ">
     <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, siteUrl(`/restaurants/${slug}/reviews`))}
      />
     <div className="relative w-full h-32   bg-gradient-to-br from-primary via-[#132842] to-primary py-24 md:py-32 overflow-hidden">

        <div className="absolute bottom-0 left-0 right-0 px-6 pb-8">
       <div className="max-w-7xl mx-auto">
            

        <h1 className="text-white text-3xl sm:text-4xl md:text-5xl font-bold text-center mb-2 leading-tight">
            Reviews of <br />
            <span className="text-accent">{restaurant.name}</span>
          </h1>
         
            
         
      <p className="text-white/70 text-xl text-center mb-8">
                ⭐ Customer Reviews
                 <span className="block text-base text-secondary mt-0.5">
                What people are saying
              </span>
             </p>

          </div>
   </div>
      </div> 

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        

      
        <ReviewSection restaurantId={restaurantId} />

      </div>
    </div>
  );
}