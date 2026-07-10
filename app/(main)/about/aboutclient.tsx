"use client";

import React, { useEffect, useState } from "react";
import Carousel from "react-multi-carousel";
import "react-multi-carousel/lib/styles.css";
import Image from "next/image";
import Head from "next/head";
import { motion, Variants } from "framer-motion";
import AdBanner from "@/components/home/AdBanner";
import { Sparkles, Search, QrCode, ShoppingBag, Heart, Store, ClipboardList, BarChart3, Settings, Star, Headphones } from "lucide-react";
import Link from "next/link";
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

interface AboutContent {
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
    <section className="relative py-16 md:py-24 bg-[#fdf9f4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <Skeleton className="h-125 md:h-100 w-full rounded-[2rem]" />
          <div className="space-y-6">
            <Skeleton className="h-6 w-48 rounded-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-3/4" />
            <Skeleton className="h-5 w-64" />
            <Skeleton className="h-px w-16" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/5" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-32 w-full rounded-xl" />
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
      <div className="relative z-10 max-w-8xl mx-auto px-6">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-5 order-2 lg:order-1">
            <Skeleton className="h-105 md:h-140 w-full rounded-[3rem]" />
          </div>
          <div className="lg:col-span-1 hidden lg:block" />
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-8">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton className="h-12 w-3/4 mb-4" />
            <Skeleton className="h-1 w-12" />
            <div className="space-y-5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function VisionSectionSkeleton() {
  return (
    <section className="relative py-2 md:py-8 bg-[#faf7f0] overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
          <div className="pr-0 lg:pr-16 pb-2 lg:pb-0 border-b lg:border-b-0 lg:border-r border-accent/25">
            <Skeleton className="h-8 w-48 mb-6" />
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
          <div className="pt-12 lg:pt-0 lg:pl-16">
            <Skeleton className="h-8 w-48 mb-6" />
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/5" />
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
      <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20 mb-14">
        <Skeleton className="h-8 w-64 mb-4" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-95 md:h-110 rounded-[1.5rem]" />
          ))}
        </div>
      </div>
    </section>
  );
}

function PlatformSectionSkeleton() {
  return (
    <section className="py-16 md:py-24 bg-[#fdf9f4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
        <div className="text-center mb-12">
          <Skeleton className="h-5 w-40 mx-auto mb-4 rounded-full" />
          <Skeleton className="h-14 w-3/4 mx-auto mb-4" />
          <Skeleton className="h-5 w-2/3 mx-auto" />
        </div>
        <div className="grid lg:grid-cols-2 gap-8">
          <Skeleton className="h-100 w-full rounded-2xl" />
          <Skeleton className="h-100 w-full rounded-2xl" />
        </div>
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSectionSkeleton() {
  return (
    <section className="relative py-2 md:py-8 bg-[#faf7f0] overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
        <Skeleton className="h-8 w-64 mb-10" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="group relative flex flex-col rounded-[1.75rem] bg-white border border-accent/15 p-8 md:p-10">
              <Skeleton className="w-16 h-16 rounded-2xl mb-6" />
              <Skeleton className="h-6 w-3/4 mb-3" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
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

export default function About() {
  const [data, setData] = useState<AboutContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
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
  }, []);

  if (loading)
    return (
      <div className="min-h-screen bg-[#fdf9f4]">
        <HeroSkeleton />
        <IntroSectionSkeleton />
        <VisionSectionSkeleton />
        <PlatformSectionSkeleton />
        <AdBanner />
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

  const { hero, introSection, visionSection, vibes, features } = data;

  return (
    <>
      <Head>
        <title>{hero.title} | About Us</title>
        <meta name="description" content={hero.subtitle} />
        <meta property="og:title" content={hero.title} />
        <meta property="og:description" content={hero.subtitle} />
        {hero.image && <meta property="og:image" content={hero.image} />}
        <meta name="robots" content="index, follow" />
      </Head>

      <main className="min-h-screen w-full bg-[#fdf9f4] font-light overflow-x-hidden">
        {/* Hero Section - Welcome to Restaurant Platform */}
        <section className="relative py-16 md:py-24 bg-[#fdf9f4] overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
            <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
              {/* Image */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.85, ease: "easeOut" }}
                className="order-2 lg:order-1"
              >
                <div className="relative h-100 md:h-100 rounded-[2rem] overflow-hidden shadow-[0_30px_80px_rgba(59,28,50,0.12)]">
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
                className="order-1 lg:order-2 space-y-6"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-xs font-bold tracking-[0.2em] uppercase mb-4 bg-amber-50 px-4 py-2 rounded-full border border-amber-200">
                    <Sparkles size={13} className="text-amber-600" />
                    THE MODERN WAY TO DINE
                  </span>

                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4 leading-tight">
                   About {" "}
                    <span className="text-red-500 italic relative">Us</span>
                  </h1>

                  <p className="text-sm sm:text-base font-light text-gray-600 max-w-md">
                    The Restaurant Experience
                  </p>
                </div>

                <div className="w-16 h-0.5 bg-amber-500 relative">
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-amber-500 rounded-full" />
                </div>

                <motion.div variants={fadeUp} className="space-y-5">
                  {introSection.paragraphs.map((p, i) => (
                    <p key={i} className="text-base md:text-lg font-light leading-relaxed text-gray-700">
                      {p}
                    </p>
                  ))}
                </motion.div>

                {/* Feature Cards */}
               
              </motion.div>
            </div>
 <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
                  {[
                    { icon: Store, title: "Multiple Restaurants", desc: "Explore menus from various restaurants in one place." },
                    { icon: QrCode, title: "QR-Based Ordering", desc: "Scan, browse, and order directly from your table." },
                    { icon: "🚀", title: "Fast & Easy", desc: "Quick ordering experience with real-time updates." },
                    { icon: "🛡️", title: "Trusted & Secure", desc: "Reliable system for a safe and seamless experience." },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-lg transition-shadow duration-300"
                    >
                      <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center mb-3 text-2xl">
                        {typeof item.icon === "string" ? item.icon : <item.icon size={24} className="text-amber-700" />}
                      </div>
                      <h4 className="font-bold text-gray-900 text-sm mb-1">{item.title}</h4>
                      <p className="text-xs text-gray-500 font-light leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </motion.div>
            {/* CTA Bar */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-16 bg-amber-50/50 rounded-2xl border border-amber-100 p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6"
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-white border border-amber-200 flex items-center justify-center text-3xl">
                  
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Hungry? Let&apos;s get you started!</h3>
                  <p className="text-sm text-gray-600 font-light">Find your favorite food and enjoy a seamless dining experience.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <Link href="/restaurants" className="bg-red-500 hover:bg-red-600 text-white px-8 py-3 rounded-full font-medium transition-colors flex items-center gap-2 cursor-pointer">
  Explore Restaurants →
</Link>
                <Link href="/register-restaurant" className="bg-white hover:bg-gray-50 text-red-500 border border-red-200 px-8 py-3 rounded-full font-medium transition-colors flex items-center gap-2 cursor-pointer">
 Register Your Venue
</Link>
              </div>
            </motion.div>
          </div>
        </section>

       

  
      

        {/* Platform Section - The Digital Dining Experience (Static) */}
        <section className="py-16 md:py-24 bg-[#fdf9f4] overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
            <div className="text-center mb-12 md:mb-16">
              <span className="inline-flex items-center gap-1.5 text-amber-700 text-xs font-bold tracking-[0.2em] uppercase mb-4">
                <Sparkles size={13} className="text-amber-600" />
                OUR PLATFORM
              </span>
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4">
                The <span className="text-red-500 italic">Digital Dining</span> Experience
              </h2>
              <p className="text-base md:text-lg font-light text-gray-500 max-w-2xl mx-auto">
                A smarter way for customers to order. A better way for restaurants to grow.
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              {/* For Customers Card */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7 }}
                className="bg-white rounded-2xl border border-gray-100 p-8 md:p-10 shadow-sm"
              >
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
                    <Search size={24} className="text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">For Customers</h3>
                    <p className="text-sm text-gray-500 font-light">Simple. Fast. Convenient.</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {customerFeatures.map((feature, i) => (
                    <div key={i} className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                        <feature.icon size={22} className="text-amber-700" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 mb-1">{feature.title}</h4>
                        <p className="text-sm text-gray-500 font-light leading-relaxed">{feature.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
<Link href="/restaurants" className="text-red-500 font-medium text-sm mt-6 inline-block hover:underline">
  View all partner restaurants →
</Link>
                {/* Phone Mockup */}
                <div className="mt-8 flex justify-center">
                  <div className="relative w-64 h-96 bg-gray-900 rounded-[2rem] p-3 shadow-2xl">
                    <div className="w-full h-full bg-white rounded-[1.5rem] overflow-hidden relative">
                      <Image
                        src="/abc_phone.png"
                        fill
                        className="object-cover"
                        alt="App screenshot"
                      />
                      <div className="absolute bottom-4 left-4 right-4 bg-red-500 text-white text-center py-2 rounded-lg text-sm font-medium">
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
                className="bg-white rounded-2xl border border-gray-100 p-8 md:p-10 shadow-sm"
              >
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
                    <Store size={24} className="text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">For Restaurants</h3>
                    <p className="text-sm text-gray-500 font-light">Manage. Grow. Succeed.</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {restaurantFeatures.map((feature, i) => (
                    <div key={i} className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                        <feature.icon size={22} className="text-amber-700" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 mb-1">{feature.title}</h4>
                        <p className="text-sm text-gray-500 font-light leading-relaxed">{feature.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Dashboard Mockup */}
                <div className="mt-8 flex justify-center">
                  <div className="relative w-full max-w-sm bg-white rounded-xl border border-gray-200 p-4 shadow-lg">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full bg-red-400" />
                      <div className="w-3 h-3 rounded-full bg-amber-400" />
                      <div className="w-3 h-3 rounded-full bg-green-400" />
                    </div>
                    <div className="text-xs font-bold text-gray-700 mb-3">Restaurant Dashboard</div>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div className="bg-gray-50 rounded p-2">
                        <div className="text-[10px] text-gray-500">Total Orders</div>
                        <div className="text-sm font-bold text-gray-900">320</div>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <div className="text-[10px] text-gray-500">Revenue</div>
                        <div className="text-sm font-bold text-gray-900">Rs. 24,560</div>
                      </div>
                      <div className="bg-gray-50 rounded p-2">
                        <div className="text-[10px] text-gray-500">Pending</div>
                        <div className="text-sm font-bold text-gray-900">18</div>
                      </div>
                    </div>
                    <div className="h-16 bg-gray-50 rounded flex items-end px-2 gap-1">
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
              className="mt-12 bg-white rounded-2xl border border-gray-100 p-8 md:p-10 shadow-sm"
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                {stats.map((stat, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                      <stat.icon size={24} className="text-amber-700" />
                    </div>
                    <div>
                      <div className="text-2xl md:text-3xl font-bold text-gray-900">{stat.value}</div>
                      <div className="text-sm font-medium text-gray-700">{stat.label}</div>
                      <div className="text-xs text-gray-500 font-light">{stat.sublabel}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        <AdBanner />

        {/* Vibes Section */}
        {vibes.images && vibes.images.length > 0 && (
          <section aria-labelledby="vibes-heading" className="py-16 bg-[#fdf9f4] overflow-hidden">
            <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-20 mb-14">
              <div className="mb-10 sm:mb-12 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-xs font-bold tracking-[0.2em] uppercase mb-4">
                    Discover the Best
                    <Sparkles size={13} className="text-amber-600" />
                  </span>

                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4">
                    {vibes.title.includes("Restaurant") ? vibes.title.split("Restaurant")[0] : vibes.title}
                    <span className="text-red-500 italic relative">Restaurant</span>
                  </h2>

                  <p className="text-sm sm:text-base font-light text-gray-500 max-w-md">
  Discover curated collections of the best dining experiences across Nepal, 
  supporting the digital vision of the{" "}
  <a href="https://www.tourism.gov.np/" target="_blank" rel="noopener noreferrer" className="text-amber-700 hover:underline font-medium">
    Nepal Ministry of Tourism
  </a>.
</p>
                </div>
              </div>
            </div>

            <div className="px-6 md:px-12">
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
                itemClass="px-2"
              >
                {vibes.images.map((src, index) => (
                  <div
                    key={index}
                    className="relative overflow-hidden rounded-[1.5rem] group cursor-pointer h-95 md:h-110"
                  >
                    <Image
                      src={src}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      alt={`${vibes.title} ${index + 1}`}
                      width={200}
                      height={200}
                      loading="lazy"
                    />
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-500" />
                  </div>
                ))}
              </Carousel>
            </div>
          </section>
        )}

        {/* Features Section */}
        {features && features.length > 0 && (
          <section aria-labelledby="features-heading" className="relative py-16 md:py-24 bg-[#faf7f0] overflow-hidden">
            <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 lg:px-20">
              <div className="mb-10 sm:mb-12 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 text-xs font-bold tracking-[0.2em] uppercase mb-4">
                    Features
                    <Sparkles size={13} className="text-amber-600" />
                  </span>

                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4">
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
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {features.map((feature, index) => (
                  <motion.article
                    key={index}
                    variants={fadeUp}
                    className="group relative flex flex-col rounded-[1.75rem] bg-white border border-amber-100 hover:border-amber-300 p-8 md:p-10 transition-all duration-500 overflow-hidden"
                  >
                    <div className="mb-6 w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center overflow-hidden group-hover:bg-amber-100 transition-colors duration-400">
                      {feature.image ? (
                        <Image
                          src={feature.image}
                          alt={feature.title}
                          width={40}
                          height={40}
                          className="w-10 h-10 object-contain"
                        />
                      ) : (
                        <span className="text-2xl">🍽️</span>
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-gray-900 mb-3 leading-snug">
                      {feature.title}
                    </h3>

                    <p className="text-gray-600 text-base font-light leading-relaxed flex-1">
                      {feature.description}
                    </p>

                    <div className="mt-6 h-px w-0 group-hover:w-full bg-amber-400 transition-all duration-500 ease-out" />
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