import type { Metadata } from 'next';
import { Suspense } from 'react';
import Hero from '../components/home/Hero';
import HeroStats, { HeroStatsFallback } from '../components/home/HeroStats';
import CTASection from '@/components/home/CTASection';
import Testimonials from '../components/home/Testimonials';
import HowItWorks from '@/components/home/HowItWorks';
import FeatureShowcase from '@/components/home/FeatureShowcase';

import { getWebsiteContent } from '@/lib/websiteContent';
import { getAllHomeData } from '@/lib/homeData';
// import NewArrivals from '@/components/home/NewArrivals';
import CTA from '@/components/home/CTA';
import MoodCollections from "@/components/home/MoodCollections";
import AdBanner from "@/components/home/AdBanner";
import PromoMarquee from '@/components/PromoMarquee';
import HelpCard from '@/components/HelpCard'

import FeaturedRestaurants from '@/components/home/FeaturedRestaurants';
import ExploreDirectory from '@/components/home/ExploreDirectory';

export const metadata: Metadata = {
  title: 'Yummy Nepal — Restaurant POS & QR Menu Ordering Platform',
  description:
    'Yummy Nepal is Nepal\'s restaurant platform — browse menus and order with QR codes as a guest, or run your restaurant with our POS and management system for billing, inventory and staff.',
  keywords: [
    'restaurant POS system Nepal',
    'restaurant management system Nepal',
    'POS software for restaurants Nepal',
    'hotel management software Nepal',
    'billing software for restaurants Nepal',
    'QR menu Nepal',
    'scan and order Nepal',
    'online ordering system for restaurants Nepal',
    'kitchen display system Nepal',
    'restaurant inventory management software',
    'cafe management software Nepal',
    'restaurant POS Kathmandu',
    'point of sale system Nepal',
    'restaurants Nepal',
    'food delivery Nepal',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Yummy Nepal | QR Menus for Guests, POS for Restaurants',
    description:
      'Scan, browse and order from restaurant menus in Nepal — or run your restaurant with Yummy Nepal\'s POS and management platform.',
    type: 'website',
    url: '/',
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Yummy Nepal | QR Menus for Guests, POS for Restaurants',
    description:
      'Scan, browse and order from restaurant menus in Nepal — or run your restaurant with Yummy Nepal\'s POS and management platform.',
  },
  robots: 'index,follow',
};

export const revalidate = 300;

/**
 * The data-driven half of the homepage.
 *
 * Split out of `HomePage` so the Hero — which needs no data at all — is part
 * of the initial shell and paints immediately, instead of waiting on these two
 * fetches before the whole page can be sent.
 */
async function HomeSections() {
  const [content, homeData] = await Promise.all([
    getWebsiteContent(),
    getAllHomeData(),
  ]);

  return (
    <>
   
      <FeaturedRestaurants restaurants={homeData.featured} />
         <FeatureShowcase />
      <ExploreDirectory />
      <PromoMarquee promos={homeData.promos} />
      <MoodCollections moods={homeData.moods} />
      <AdBanner ads={homeData.ads} />
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 md:px-12 pb-16">
        <HelpCard />
      </div>
      <HowItWorks data={homeData.howItWorks} />
      <CTA />
      <Testimonials data={content?.testimonials_section ?? null} />
      <CTASection />
    </>
  );
}

/** Height-bounded placeholder so the streamed sections do not collapse the page. */
function HomeSectionsFallback() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-64 sm:h-80 bg-primary/[0.03]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-12 lg:px-16 py-8">
        <div className="h-8 w-48 mx-auto bg-black/5 rounded-full mb-8" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="rounded-[1.5rem] bg-white/60 border border-primary/10 h-56"
            />
          ))}
        </div>
      </div>
      <div className="bg-cream py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="h-10 w-56 bg-black/5 rounded-full mb-8" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-white/60 border border-primary/10 h-20" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="bg-background">
      {/* The Hero carries the LCP. It renders in the initial shell with no
          data dependency; everything below streams in once its data resolves.
          The real stat counters are their own Suspense boundary inside that
          shell, so the hero paints first and the row fills in behind it. */}
      <Hero
        statsSlot={
          <Suspense fallback={<HeroStatsFallback />}>
            <HeroStats />
          </Suspense>
        }
      />
      <Suspense fallback={<HomeSectionsFallback />}>
        <HomeSections />
      </Suspense>
    </div>
  );
}
