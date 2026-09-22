import type { Metadata } from 'next';
import Hero from '../components/home/Hero';
import CTASection from '@/components/home/CTASection';
import Testimonials from '../components/home/Testimonials';
import HowItWorks from '@/components/home/HowItWorks';
import FeatureShowcase from '@/components/home/FeatureShowcase';

import { getWebsiteContent } from '@/lib/websiteContent';
import { getAllHomeData } from '@/lib/homeData';
// import NewArrivals from '@/components/home/NewArrivals';
import CTA from '@/components/home/CTA';
// import TopRatedCuisines from "@/components/home/TopRatedCuisines";
import MoodCollections from "@/components/home/MoodCollections";
import AdBanner from "@/components/home/AdBanner";
import PromoMarquee from '@/components/PromoMarquee'; 
import HelpCard from '@/components/HelpCard'

import FeaturedRestaurants from '@/components/home/FeaturedRestaurants';

export const metadata: Metadata = {
  title: 'Yummy Nepal — Compare Restaurant Menus, Prices & Reviews',
  description:
    'Discover the best restaurants in Nepal. Compare menus, prices, photos, and customer reviews. Scan QR menus, order online, and find your next meal.',
  keywords: [
    'restaurants Nepal',
    'food delivery Nepal',
    'QR menu Nepal',
    'compare food prices',
    'restaurant reviews Nepal',
    'online food ordering',
    'Nepal restaurant finder',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Yummy Nepal — Compare Restaurant Menus, Prices & Reviews',
    description:
      'Discover the best restaurants in Nepal. Compare menus, prices, photos, and customer reviews.',
    type: 'website',
    url: '/',
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Yummy Nepal — Compare Restaurant Menus, Prices & Reviews',
    description:
      'Discover the best restaurants in Nepal. Compare menus, prices, photos, and customer reviews.',
  },
  robots: 'index,follow',
};

export const revalidate = 300;

export default async function HomePage() {
    const [content, homeData] = await Promise.all([
      getWebsiteContent(),
      getAllHomeData(),
    ]);

  return (
    <>
  <div className="bg-background">
    
      <Hero  />
     
          <FeatureShowcase />
       <FeaturedRestaurants restaurants={homeData.featured} />
        <PromoMarquee promos={homeData.promos} />
       <MoodCollections moods={homeData.moods} /> 
       <AdBanner ads={homeData.ads} />
       <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 md:px-12 pb-16">
        <HelpCard />
      </div>
       {/* <TopRatedCuisines items={homeData.topCuisines} /> */}
       
         
        <PromoMarquee promos={homeData.promos} />
            <HowItWorks data={homeData.howItWorks} />  
         <CTA />
            {/* <NewArrivals restaurants={homeData.newArrivals} /> */}
                        <Testimonials data={content?.testimonials_section ?? null} />
                     
      <CTASection />
      </div>
    </>
  );
}
