import Hero from '../components/home/Hero';
export const dynamic = "force-dynamic";
import CTASection from '@/components/home/CTASection';
import Testimonials from '../components/home/Testimonials';
import WhyMultiCusine from '../components/home/WhyMultiCuisine';
import HowItWorks from '@/components/home/HowItWorks';
import { getWebsiteContent } from '@/lib/websiteContent';
import NewArrivals from '@/components/home/NewArrivals';
import CTA from '@/components/home/CTA';
import TopRatedCuisines from "@/components/home/TopRatedCuisines";
import MoodCollections from "@/components/home/MoodCollections";
import AdBanner from "@/components/home/AdBanner";
import PromoMarquee from '@/components/PromoMarquee'; 

import FeaturedRestaurants from '@/components/home/FeaturedRestaurants';
export default async function HomePage() {
    const content = await getWebsiteContent();

  return (
    <>
  <div className="bg-background">
    
      <Hero  />
       <FeaturedRestaurants />
        <PromoMarquee />
       <MoodCollections /> 
       <AdBanner />
       <TopRatedCuisines />
        <WhyMultiCusine />
            <HowItWorks />  
         <CTA />

  
  
        
            <NewArrivals/>
                        <Testimonials data={content?.testimonials_section ?? null} />
      <CTASection />
      </div>
    </>
  );
}
