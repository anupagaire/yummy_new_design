"use client";

import React, { useEffect, useState } from "react";
import Carousel from "react-multi-carousel";
import "react-multi-carousel/lib/styles.css";
import Image from "next/image";
import { sanitizeHTML } from "@/lib/sanitize";
import { motion, Variants } from "framer-motion";
import AdBanner from "@/components/home/AdBanner";
import { Sparkles, Search, QrCode, ShoppingBag, Heart, Store, 
  ClipboardList, BarChart3, Settings, Star, Headphones } from "lucide-react";
import Link from "next/link";
import PromoMarquee from '@/components/PromoMarquee'; 
import type { PromoData, AdBannerData } from '@/lib/homeData';
import HelpCard from '@/components/HelpCard';

const fadeUp: Variants = {
  hidden: {
    opacity: 0,
    y: 32,
  },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.75,
      ease: [0.25, 0.1, 0.25, 1],
    },
  },
};

const stagger: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface HeroData {
  title: string;
  subtitle: string;
  image: string;
  overlay?: boolean;
}

interface IntroData {
  heading: string;
  subHeading: string;
  paragraphs: string[];
  image: string;
}

interface VisionSide {
  title: string;
  content: string[];
}

interface VisionData {
  left: VisionSide;
  right: VisionSide;
}

interface VibesData {
  title: string;
  images: string[];
}

interface Feature {
  title: string;
  description: string;
  image?: string;
}

export interface AboutContent {
  hero: HeroData;
  introSection: IntroData;
  visionSection: VisionData;
  vibes: VibesData;
  features: Feature[];
}

const responsiveVibes = {
  superLargeDesktop: { breakpoint: { max: 4000, min: 1536 }, items: 4 },
  desktop: { breakpoint: { max: 1536, min: 1024 }, items: 3 },
  tablet: { breakpoint: { max: 1024, min: 640 }, items: 2 },
  mobile: { breakpoint: { max: 640, min: 0 }, items: 1 },
};

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-200 rounded ${className}`} />;
}

function HeroSkeleton() {
  return (
    <section className="relative py-8 md:py-16 bg-[#fdf9f4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-6 lg:gap-12 items-center">
          <Skeleton className="h-80 md:h-96 w-full rounded-[2rem]" />
          <div className="space-y-4">
            <Skeleton className="h-5 w-40 rounded-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-px w-12" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/5" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function IntroSectionSkeleton() {
  return (
    <section className="relative py-2 bg-[#faf7f0] overflow-hidden">
      <div className="relative z-10 max-w-8xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          <div className="lg:col-span-5 order-2 lg:order-1">
            <Skeleton className="h-80 md:h-120 w-full rounded-[3rem]" />
          </div>
          <div className="lg:col-span-1 hidden lg:block" />
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <Skeleton className="h-3 w-24 mb-3" />
            <Skeleton className="h-10 w-3/4 mb-3" />
            <Skeleton className="h-1 w-10" />
            <div className="space-y-4">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function VisionSectionSkeleton() {
  return (
    <section className="relative py-2 md:py-6 bg-[#faf7f0] overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
          <div className="pr-0 lg:pr-12 pb-2 lg:pb-0 border-b lg:border-b-0 lg:border-r border-accent/25">
            <Skeleton className="h-6 w-40 mb-4" />
            <div className="space-y-3">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
          <div className="pt-8 lg:pt-0 lg:pl-12">
            <Skeleton className="h-6 w-40 mb-4" />
            <div className="space-y-3">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function VibesSectionSkeleton() {
  return (
    <section className="py-2 bg-background overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-3 w-72" />
      </div>
      <div className="px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-64 md:h-80 rounded-[1.5rem]" />
          ))}
        </div>
      </div>
    </section>
  );
}

function PlatformSectionSkeleton() {
  return (
    <section className="py-8 md:py-16 bg-[#fdf9f4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <Skeleton className="h-4 w-32 mx-auto mb-3 rounded-full" />
          <Skeleton className="h-10 w-3/4 mx-auto mb-3" />
          <Skeleton className="h-4 w-2/3 mx-auto" />
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSectionSkeleton() {
  return (
    <section className="relative py-2 md:py-6 bg-[#faf7f0] overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-6 w-48 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="group relative flex flex-col rounded-[1.75rem] bg-white border border-accent/15 p-6 md:p-8">
              <Skeleton className="w-12 h-12 rounded-2xl mb-4" />
              <Skeleton className="h-5 w-3/4 mb-2" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Static data for platform section
const customerFeatures = [
  {
    icon: Search,
    title: "Discover Restaurants",
    description: "Explore multiple restaurants near you in one place.",
  },
  {
    icon: QrCode,
    title: "Scan QR & Browse Menu",
    description: "Instantly access digital menus by scanning QR codes.",
  },
  {
    icon: ShoppingBag,
    title: "Order Instantly",
    description: "Place your order quickly and seamlessly with just a few taps.",
  },
  {
    icon: Heart,
    title: "Track & Review",
    description: "Track your order in real-time and share your experience.",
  },
];

const restaurantFeatures = [
  {
    icon: QrCode,
    title: "QR Menu System",
    description: "Create and manage your digital menus with QR codes.",
  },
  {
    icon: ClipboardList,
    title: "Receive & Manage Orders",
    description: "Receive orders in real-time and manage them efficiently.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    description: "Track sales, popular items and customer insights.",
  },
  {
    icon: Settings,
    title: "Easy Dashboard",
    description: "All your restaurant operations in one simple dashboard.",
  },
];

const stats = [
  { icon: Store, value: "500+", label: "Restaurants", sublabel: "Across Nepal" },
  { icon: ShoppingBag, value: "10K+", label: "Orders Delivered", sublabel: "Every Month" },
  { icon: Star, value: "4.9★", label: "Average Rating", sublabel: "From Happy Customers" },
  { icon: Headphones, value: "24/7", label: "Customer Support", sublabel: "We're Always Here" },
];

interface AboutProps {
  promos: PromoData[];
  ads: AdBannerData[];
  aboutContent?: AboutContent | null;
  whyMultiCuisineSlot?: React.ReactNode;
}

export default function About({ promos, ads, aboutContent, whyMultiCuisineSlot }: AboutProps) {
  // The parent server component fetches this, so the copy is part of the
  // initial HTML. The client fetch below stays as a fallback for the case where
  // that server fetch failed (API down) — it is no longer the primary path.
  const [data, setData] = useState<AboutContent | null>(aboutContent ?? null);
  const [loading, setLoading] = useState(aboutContent == null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (aboutContent) return;
    const fetchContent = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/about-page/`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Failed to fetch about page (${res.status})`);
        const json = await res.json();
        setData(json.aboutPageContent ?? json);
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to load page content.");
      } finally {
        setLoading(false);
      }
    };
    fetchContent();
  }, [aboutContent]);

  if (loading)
    return (
      <div className="min-h-screen bg-[#fdf9f4]">
        <HeroSkeleton />
        <IntroSectionSkeleton />
        <VisionSectionSkeleton />
        <PromoMarquee promos={promos} />
        <PlatformSectionSkeleton />
        <AdBanner ads={ads} />
        <VibesSectionSkeleton />
        <FeaturesSectionSkeleton />
      </div>
    );

  if (error || !data)
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fdf9f4]">
        <p className="text-red-400 text-center font-light">{error || "Content unavailable."}</p>
      </div>
    );

  const { introSection, vibes, features } = data;

  return (
    <>
      <main className="min-h-screen w-full bg-[#fdf9f4] font-light overflow-x-hidden">
        <section className="relative py-8  bg-[#fdf9f4] overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-6 lg:gap-12 items-center">
              {/* Image */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.85, ease: "easeOut" }}
                className="order-2 lg:order-1"
              >
                <div className="relative h-64 md:h-80 lg:h-96 rounded-[2rem] overflow-hidden shadow-[0_30px_80px_rgba(59,28,50,0.12)]">
                  <Image
                    src={introSection.image || "/abc.png"}
                    fill
                    sizes="(max-width: 1024px) 100vw, 45vw"
                    className="object-cover"
                    alt={introSection.heading}
                  />
                </div>
              </motion.div>

              {/* Content */}
              <motion.div
                variants={stagger}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="order-1 lg:order-2 space-y-4 py-14"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-2 sm:mb-3 bg-amber-50 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border border-amber-200">
                    <Sparkles size={11} className="sm:w-[13px] sm:h-[13px] text-amber-600" />
                    THE MODERN WAY TO DINE
                  </span>

                  <h1 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-3 leading-tight">
                   About {" "}
                    <span className="text-red-500 italic relative">Us</span>
                  </h1>

                  <p className="text-xs sm:text-sm lg:text-base font-light text-gray-600 max-w-md">
                    The Restaurant Experience
                  </p>
                </div>

                <div className="w-12 sm:w-16 h-0.5 bg-amber-500 relative">
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 sm:w-2 h-1.5 sm:h-2 bg-amber-500 rounded-full" />
                </div>

                <motion.div variants={fadeUp} className="space-y-3 sm:space-y-4">
                 {introSection.paragraphs.map((p, i) => (
  <div 
    key={i} 
    className="text-sm sm:text-base lg:text-lg font-light leading-relaxed text-gray-700 prose prose-sm max-w-none"
    dangerouslySetInnerHTML={{ __html: sanitizeHTML(p) }}
  />
))}
                </motion.div>

                {/* Feature Cards */}
                <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 pt-2 sm:pt-3">
                  {[
                    { icon: Store, title: "Multiple Restaurants", desc: "Explore menus from various restaurants in one place." },
                    { icon: QrCode, title: "QR-Based Ordering", desc: "Scan, browse, and order directly from your table." },
                    { icon: "🚀", title: "Fast & Easy", desc: "Quick ordering experience with real-time updates." },
                    { icon: "🛡️", title: "Trusted & Secure", desc: "Reliable system for a safe and seamless experience." },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-xl border border-gray-100 p-3 sm:p-4 hover:shadow-lg transition-shadow duration-300"
                    >
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-amber-50 flex items-center justify-center mb-2 sm:mb-3 text-xl sm:text-2xl">
                        {typeof item.icon === "string" ? item.icon : <item.icon size={20} className="sm:w-[24px] sm:h-[24px] text-amber-700" />}
                      </div>
                      <h4 className="font-bold text-gray-900 text-xs sm:text-sm mb-0.5 sm:mb-1">{item.title}</h4>
                      <p className="text-[10px] sm:text-xs text-gray-500 font-light leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </motion.div>
              </motion.div>
            </div>

            {/* CTA Bar */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-2 rounded-2xl border border-amber-100 bg-amber-50/50 p-4 "
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                {/* Text */}
                <div className="text-center md:text-left">
                  <h3 className="text-base sm:text-xl font-bold text-gray-900">
                    Hungry? Let&apos;s get you started!
                  </h3>
                  <p className="mt-1 sm:mt-2 text-xs sm:text-sm font-light text-gray-600">
                    Find your favorite food and enjoy a seamless dining experience.
                  </p>
                </div>

                {/* Buttons */}
                <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row">
                  <Link
                    href="/restaurants"
                    className="w-full rounded-full bg-red-500 px-4 sm:px-6 py-2.5 sm:py-3 text-center font-medium text-white transition-colors hover:bg-red-600 md:w-auto text-sm sm:text-base"
                  >
                    Explore Restaurants →
                  </Link>

                  <Link
                    href="/register"
                    className="w-full rounded-full border border-red-200 bg-white px-4 sm:px-6 py-2.5 sm:py-3 text-center font-medium text-red-500 transition-colors hover:bg-gray-50 md:w-auto text-sm sm:text-base"
                  >
                    Register Your Venue
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Platform Section - The Digital Dining Experience (Static) */}
        <section className="py-6  bg-[#fdf9f4] overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-6 md:mb-10">
              <span className="inline-flex items-center gap-1.5 text-amber-700 text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-2">
                <Sparkles size={11} className="sm:w-[13px] sm:h-[13px] text-amber-600" />
                OUR PLATFORM
              </span>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-3">
                The <span className="text-red-500 italic">Digital Dining</span> Experience
              </h2>
              <p className="text-sm sm:text-base lg:text-lg font-light text-gray-500 max-w-2xl mx-auto">
                A smarter way for customers to order. A better way for restaurants to grow.
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
              {/* For Customers Card */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7 }}
                className="bg-white rounded-2xl border border-gray-100 p-6 md:p-8 lg:p-10 shadow-sm"
              >
                <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-red-50 flex items-center justify-center">
                    <Search size={20} className="sm:w-[24px] sm:h-[24px] text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900">For Customers</h3>
                    <p className="text-xs sm:text-sm text-gray-500 font-light">Simple. Fast. Convenient.</p>
                  </div>
                </div>

                <div className="space-y-4 sm:space-y-6">
                  {customerFeatures.map((feature, i) => (
                    <div key={i} className="flex items-start gap-3 sm:gap-4">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                        <feature.icon size={18} className="sm:w-[22px] sm:h-[22px] text-amber-700" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm sm:text-base mb-0.5 sm:mb-1">{feature.title}</h4>
                        <p className="text-xs sm:text-sm text-gray-500 font-light leading-relaxed">{feature.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                
                <Link href="/restaurants" className="text-red-500 font-medium text-xs sm:text-sm mt-4 sm:mt-6 inline-block hover:underline">
                  View all partner restaurants →
                </Link>

                <div className="mt-6 sm:mt-8 flex justify-center">
                  <div className="relative w-48 sm:w-56 md:w-64 h-72 sm:h-80 md:h-96 bg-gray-900 rounded-[2rem] p-3 shadow-2xl">
                    <div className="w-full h-full bg-white rounded-[1.5rem] overflow-hidden relative">
                      <Image
                        src="/abc_phone.png"
                        fill
                        alt="Restaurant"
                        sizes="(max-width: 640px) 192px, (max-width: 768px) 224px, 256px"
                        className="object-cover"
                        priority
                      />
                      <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 bg-red-500 text-white text-center py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium">
                        Scan QR to Order
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* For Restaurants Card */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.15 }}
                className="bg-white rounded-2xl border border-gray-100 p-6 md:p-8 lg:p-10 shadow-sm"
              >
                <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-red-50 flex items-center justify-center">
                    <Store size={20} className="sm:w-[24px] sm:h-[24px] text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900">For Restaurants</h3>
                    <p className="text-xs sm:text-sm text-gray-500 font-light">Manage. Grow. Succeed.</p>
                  </div>
                </div>

                <div className="space-y-4 sm:space-y-6">
                  {restaurantFeatures.map((feature, i) => (
                    <div key={i} className="flex items-start gap-3 sm:gap-4">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                        <feature.icon size={18} className="sm:w-[22px] sm:h-[22px] text-amber-700" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm sm:text-base mb-0.5 sm:mb-1">{feature.title}</h4>
                        <p className="text-xs sm:text-sm text-gray-500 font-light leading-relaxed">{feature.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Dashboard Mockup */}
                <div className="mt-6 sm:mt-8 flex justify-center">
                  <div className="relative w-full max-w-xs sm:max-w-sm bg-white rounded-xl border border-gray-200 p-3 sm:p-4 shadow-lg">
                    <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-400" />
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-amber-400" />
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-green-400" />
                    </div>
                    <div className="text-[10px] sm:text-xs font-bold text-gray-700 mb-2 sm:mb-3">Restaurant Dashboard</div>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                      <div className="bg-gray-50 rounded p-1.5 sm:p-2">
                        <div className="text-[8px] sm:text-[10px] text-gray-500">Total Orders</div>
                        <div className="text-xs sm:text-sm font-bold text-gray-900">320</div>
                      </div>
                      <div className="bg-gray-50 rounded p-1.5 sm:p-2">
                        <div className="text-[8px] sm:text-[10px] text-gray-500">Revenue</div>
                        <div className="text-xs sm:text-sm font-bold text-gray-900">Rs. 24,560</div>
                      </div>
                      <div className="bg-gray-50 rounded p-1.5 sm:p-2">
                        <div className="text-[8px] sm:text-[10px] text-gray-500">Pending</div>
                        <div className="text-xs sm:text-sm font-bold text-gray-900">18</div>
                      </div>
                    </div>
                    <div className="h-12 sm:h-16 bg-gray-50 rounded flex items-end px-1 sm:px-2 gap-0.5 sm:gap-1">
                      {[40, 60, 45, 70, 55, 80, 65, 90, 75, 85].map((h, i) => (
                        <div key={i} className="flex-1 bg-red-400 rounded-t" style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Stats Bar */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-6 sm:mt-8 lg:mt-12 bg-white rounded-2xl border border-gray-100 p-4 sm:p-6 md:p-8 lg:p-10 shadow-sm"
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
                {stats.map((stat, i) => (
                  <div key={i} className="flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                      <stat.icon size={18} className="sm:w-[22px] sm:h-[22px] lg:w-[24px] lg:h-[24px] text-amber-700" />
                    </div>
                    <div>
                      <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{stat.value}</div>
                      <div className="text-[10px] sm:text-sm font-medium text-gray-700">{stat.label}</div>
                      <div className="text-[8px] sm:text-xs text-gray-500 font-light">{stat.sublabel}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ✅ WhyMultiCuisine passed as slot from Server Component */}
        {whyMultiCuisineSlot}

        <AdBanner ads={ads} />

        {/* Vibes Section */}
        {vibes.images && vibes.images.length > 0 && (
          <section aria-labelledby="vibes-heading" className="py-4 sm:py-6 bg-[#fdf9f4] overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4 sm:mb-6">
              <div className="mb-6 sm:mb-8 lg:mb-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-4 sm:gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-2 sm:mb-3">
                    Discover the Best
                    <Sparkles size={11} className="sm:w-[13px] sm:h-[13px] text-amber-600" />
                  </span>

                  <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-3">
                    {vibes.title.includes("Restaurant") ? vibes.title.split("Restaurant")[0] : vibes.title}
                    <span className="text-red-500 italic relative">Restaurant</span>
                  </h2>

                  <p className="text-xs sm:text-sm lg:text-base font-light text-gray-500 max-w-md">
                    Discover curated collections of the best dining experiences across Nepal, 
                    supporting the digital vision of the{" "}
                    <a href="https://www.tourism.gov.np/" target="_blank" rel="noopener noreferrer" className="text-amber-700 hover:underline font-medium">
                      Nepal Ministry of Tourism
                    </a>.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-6 md:px-8">
              <Carousel
                responsive={responsiveVibes}
                infinite
                autoPlay
                autoPlaySpeed={3200}
                keyBoardControl
                customTransition="transform 600ms cubic-bezier(0.4,0,0.2,1)"
                transitionDuration={600}
                containerClass="carousel-container"
                removeArrowOnDeviceType={["tablet", "mobile"]}
                itemClass="px-1.5 sm:px-2"
              >
                {vibes.images.map((src, index) => (
                  <div
                    key={index}
                    className="relative overflow-hidden rounded-[1.5rem] group cursor-pointer h-48 sm:h-56 md:h-64 lg:h-70"
                  >
                    <Image
                      src={src}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      alt={`${vibes.title} ${index + 1}`}
                      width={200}
                      height={200}
                      loading="lazy"
                    />
                  </div>
                ))}
              </Carousel>
            </div>
          </section>
        )}

        <HelpCard
          variant="compact"
          videoId="x9RMbKLDQfM"
          title="Want your restaurant here?"
          subtitle="Watch demo or read guide"
          helpLabel="Learn More"
        />

        {/* Features Section */}
        {features && features.length > 0 && (
          <section aria-labelledby="features-heading" className="relative py-4 sm:py-6 md:py-8 bg-[#faf7f0] overflow-hidden">
            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="mb-6 sm:mb-8 lg:mb-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-4 sm:gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-1.5 sm:mb-2">
                    Features
                    <Sparkles size={11} className="sm:w-[13px] sm:h-[13px] text-amber-600" />
                  </span>

                  <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-1 sm:mb-2">
                    Everything you need,
                    <span className="text-red-500 italic relative"> in one place</span>
                  </h2>
                </div>
              </div>
              <motion.div
                variants={stagger}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-5"
              >

{features.map((feature, index) => (
  <motion.article
    key={index}
    variants={fadeUp}
    className="group relative flex flex-col rounded-[1.5rem] sm:rounded-[1.75rem] bg-white border border-amber-100 hover:border-amber-300 p-5 sm:p-6 lg:p-8 transition-all duration-500 overflow-hidden min-w-0"
  >
    <div className="mb-3 sm:mb-4 w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center overflow-hidden group-hover:bg-amber-100 transition-colors duration-400">
      {feature.image ? (
        <Image
          src={feature.image}
          alt={feature.title}
          width={32}
          height={32}
          className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 object-contain"
        />
      ) : (
        <span className="text-xl sm:text-2xl">🍽️</span>
      )}
    </div>

    <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-900 mb-2 sm:mb-3 leading-snug break-words">
      {feature.title}
    </h3>

    <div 
      className="text-sm sm:text-base text-gray-600 font-light leading-relaxed flex-1 prose prose-sm max-w-none break-words"
      dangerouslySetInnerHTML={{ __html: sanitizeHTML(feature.description || '') }}
    />

    <div className="mt-4 sm:mt-6 h-px w-0 group-hover:w-full bg-amber-400 transition-all duration-500 ease-out" />
  </motion.article>
))}
              </motion.div>
            </div>
          </section>
        )}
      </main>
    </>
  );
}