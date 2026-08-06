import { Suspense } from 'react';
import type { Metadata } from 'next';
import RestaurantsPage from './RestaurantsPage'; // your client component
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
  description:
    'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
  keywords: [
    'restaurants in Nepal',
    'restaurant listing Nepal',
    'order food online Nepal',
    'book table Nepal',
    'restaurant reviews Nepal',
  ],
  openGraph: {
    title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
    description:
      'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
    type: 'website',
    url: siteUrl('/restaurants'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Restaurants in Nepal | Browse Menus, Reviews & Book Tables',
    description:
      'Browse restaurants across Nepal, compare menus and prices, read real customer reviews, and book tables online.',
  },
  alternates: {
    canonical: siteUrl('/restaurants'),
  },
  robots: 'index,follow',
};

export default function Page() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RestaurantsPage />
    </Suspense>
  );
}