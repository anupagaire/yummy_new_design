import type { Metadata } from 'next';
import Hero from '../components/home/Hero';
import CTASection from '@/components/home/CTASection';
import Testimonials from '../components/home/Testimonials';
import WhyMultiCusine from '../components/home/WhyMultiCuisine';
import HowItWorks from '@/components/home/HowItWorks';
import { getWebsiteContent } from '@/lib/websiteContent';
import { getAllHomeData } from '@/lib/homeData';
import NewArrivals from '@/components/home/NewArrivals';
import CTA from '@/components/home/CTA';
import TopRatedCuisines from "@/components/home/TopRatedCuisines";
import MoodCollections from "@/components/home/MoodCollections";
import AdBanner from "@/components/home/AdBanner";
import PromoMarquee from '@/components/PromoMarquee'; 

import FeaturedRestaurants from '@/components/home/FeaturedRestaurants';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

// Statically generate the homepage and revalidate every 5 minutes (ISR).
// Previously the page was fully dynamic — every visit re-ran ~13 backend API
// calls and re-rendered the whole page server-side (4-7s per request, worse
// on cold starts). With revalidation the HTML is cached and served in
// ~100ms; background revalidation keeps the data fresh.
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
       <FeaturedRestaurants restaurants={homeData.featured} />
        <PromoMarquee promos={homeData.promos} />
       <MoodCollections moods={homeData.moods} /> 
       <AdBanner ads={homeData.ads} />
       <TopRatedCuisines items={homeData.topCuisines} />
        <WhyMultiCusine />
        <PromoMarquee promos={homeData.promos} />
            <HowItWorks data={homeData.howItWorks} />  
         <CTA />
            <NewArrivals restaurants={homeData.newArrivals} />
                        <Testimonials data={content?.testimonials_section ?? null} />
                     
      <CTASection />
      </div>
    </>
  );
}
