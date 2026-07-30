'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { 
  QrCode, 
  Star, 
  BarChart2, 
  Smartphone, 
  ArrowRight,
  Sparkles,
  ChevronRight,
  
} from 'lucide-react';

import Image from "next/image";
const customerImages = [
  "/1.jpg",
  "/2.jpg",
  "/3.jpg",
  "/4.jpg",
];

const BENEFITS = [
  {
    icon: <QrCode className="w-4 h-4 sm:w-5 sm:h-5" />,
    title: 'QR Menu — No App Needed',
    desc: 'Customers scan, browse, and order directly from their phone.',
    color: 'bg-orange-100 text-orange-600',
  },
  {
    icon: <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />,
    title: 'Digital Menu in Minutes',
    desc: 'Add your menu items, photos, and categories in one place.',
    color: 'bg-yellow-100 text-yellow-600',
  },
  {
    icon: <Star className="w-4 h-4 sm:w-5 sm:h-5" />,
    title: 'Reviews & Ratings',
    desc: 'Build trust with real customer feedback on your profile.',
    color: 'bg-green-100 text-green-600',
  },
  {
    icon: <BarChart2 className="w-4 h-4 sm:w-5 sm:h-5" />,
    title: 'Order Management',
    desc: 'Track table and online orders from a single dashboard.',
    color: 'bg-blue-100 text-blue-600',
  },
];

const CHECKLIST = [
  { icon: '💰', text: 'Free to list your restaurant' },
  { icon: '📱', text: 'No hardware required' },
  { icon: '📲', text: 'Works on any smartphone' },
  { icon: '⚡', text: 'Setup in under 10 minutes' },
];

// ── Skeleton Loaders ────────────────────────────────────────
function SkeletonHeader() {
  return (
    <div className="text-center mb-8 sm:mb-14 space-y-3 sm:space-y-4">
      <div className="h-8 sm:h-12 w-48 sm:w-64 bg-gray-300 rounded-lg animate-pulse mx-auto" />
      <div className="h-3 sm:h-4 w-72 sm:w-96 bg-gray-200 rounded-full animate-pulse mx-auto" />
      <div className="h-3 sm:h-4 w-60 sm:w-80 bg-gray-200 rounded-full animate-pulse mx-auto" />
    </div>
  );
}

function SkeletonChecklist() {
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-300 rounded-full animate-pulse mb-4 sm:mb-6" />
      {[...Array(4)].map((_, i) => (
        <div key={i} className="flex items-center gap-2 sm:gap-3 animate-pulse">
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gray-300" />
          <div className="h-3 sm:h-4 w-36 sm:w-48 bg-gray-200 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function SkeletonBenefitCard() {
  return (
    <div className="rounded-2xl p-4 sm:p-6 flex flex-col gap-3 sm:gap-4 bg-white border border-gray-200 shadow-sm animate-pulse">
      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gray-200" />
      <div className="space-y-1.5 sm:space-y-2">
        <div className="h-4 sm:h-5 w-3/4 bg-gray-300 rounded-full" />
        <div className="space-y-1">
          <div className="h-2.5 sm:h-3 w-full bg-gray-200 rounded-full" />
          <div className="h-2.5 sm:h-3 w-5/6 bg-gray-200 rounded-full" />
        </div>
      </div>
      <div className="mt-auto pt-2">
        <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gray-200" />
      </div>
    </div>
  );
}

function SkeletonCTACard() {
  return (
    <div className="relative rounded-2xl p-4 sm:p-6 bg-white border border-gray-200 shadow-sm animate-pulse overflow-hidden">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gray-200" />
        <div className="space-y-1.5 sm:space-y-2 flex-1">
          <div className="h-4 sm:h-5 w-32 sm:w-40 bg-gray-300 rounded-full" />
          <div className="h-2.5 sm:h-3 w-48 sm:w-64 bg-gray-200 rounded-full" />
        </div>
      </div>
      <div className="mt-3 sm:mt-4 flex flex-wrap gap-1.5 sm:gap-2">
        <div className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200 rounded-full" />
        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gray-200" />
        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gray-200" />
        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gray-200" />
        <div className="h-3 sm:h-4 w-10 sm:w-12 bg-gray-200 rounded-full" />
      </div>
    </div>
  );
}

function SkeletonButton() {
  return (
    <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-2">
      <div className="h-10 sm:h-12 w-full sm:w-48 bg-gray-300 rounded-full animate-pulse" />
      <div className="h-10 sm:h-12 w-full sm:w-36 bg-gray-200 rounded-full animate-pulse" />
    </div>
  );
}

export default function ListYourRestaurant() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section className="relative overflow-hidden py-4 sm:py-6 bg-[#FDF8F0]">
      {/* Background Decorations */}
      <div className="absolute top-0 right-0 w-64 sm:w-96 h-64 sm:h-96 bg-orange-200/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-0 w-64 sm:w-96 h-64 sm:h-96 bg-red-200/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />
      
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        {loading ? (
          <SkeletonHeader />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8 sm:mb-12 lg:mb-16"
          >
            <h1 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-4">
              Grow your restaurant{' '}
              <span className="text-red-500 italic relative">
                with us
              </span>
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed px-2 sm:px-0">
              Join hundreds of restaurants across Nepal already using our platform to take orders, manage menus, and connect with customers — all from one simple dashboard.
            </p>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 xl:gap-16">
          {/* Left Column - Checklist & CTA */}
          <div className="lg:col-span-5 space-y-6 sm:space-y-8">
            {loading ? (
              <SkeletonChecklist />
            ) : (
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="space-y-4 sm:space-y-6"
              >
                <div className="flex items-center gap-2 mb-4 sm:mb-6">
                  <div className="w-6 sm:w-8 h-px bg-orange-400" />
                  <span className="text-[10px] sm:text-sm font-semibold text-orange-500 uppercase tracking-wider">
                    Why Choose Us
                  </span>
                </div>
                
                <div className="space-y-3 sm:space-y-4">
                  {CHECKLIST.map((item, i) => (
                    <motion.div
                      key={item.text}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.4, delay: 0.3 + i * 0.1 }}
                      className="flex items-center gap-2 sm:gap-4 group cursor-pointer"
                    >
                      <span className="text-xl sm:text-2xl group-hover:scale-110 transition-transform duration-300">
                        {item.icon}
                      </span>
                      <span className="text-xs sm:text-sm lg:text-base text-gray-700 font-medium group-hover:text-gray-900 transition-colors">
                        {item.text}
                      </span>
                      <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 ml-auto opacity-0 group-hover:opacity-100 transition-all duration-300" />
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* CTA Card */}
            {loading ? (
              <SkeletonCTACard />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.7 }}
                className="relative rounded-2xl p-4 sm:p-6 bg-gradient-to-br from-red-50 to-orange-50 border border-red-100 shadow-lg overflow-hidden group hover:shadow-xl transition-shadow duration-300"
              >
                <div className="absolute top-0 right-0 w-24 sm:w-32 h-24 sm:h-32 bg-gradient-to-br from-red-200/30 to-orange-200/30 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
                
                <div className="relative flex items-start gap-3 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300">
                    <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-0.5 sm:mb-1">
                      Ready to get started?
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 mb-2 sm:mb-3">
                      Join 500+ restaurants already on the platform
                    </p>
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {customerImages.slice(0, 4).map((image, i) => (
                        <div
                          key={i}
                          className="-ml-2 first:ml-0 w-6 h-6 sm:w-8 sm:h-8 rounded-full overflow-hidden border-2 border-white shadow-sm"
                        >
                          <Image
                            src={image}
                            alt={`Customer ${i + 1}`}
                            width={32}
                            height={32}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                      <span className="text-xs sm:text-sm font-semibold text-gray-600 ml-1 sm:ml-2">
                        +500
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Buttons */}
            {loading ? (
              <SkeletonButton />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.9 }}
                className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-2 sm:pt-4"
              >
                <Link
                  href="/register-restaurant"
                  className="group inline-flex items-center justify-center gap-2 px-4 sm:px-8 py-3 sm:py-4 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg shadow-red-500/30 hover:shadow-red-500/50 hover:scale-105 active:scale-95"
                >
                  List Your Restaurant
                  <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-8 py-3 sm:py-4 bg-white text-gray-700 rounded-full text-xs sm:text-sm font-semibold transition-all duration-300 border-2 border-gray-200 hover:border-red-300 hover:text-red-600 hover:bg-red-50 active:scale-95"
                >
                  Talk to us first
                </Link>
              </motion.div>
            )}
          </div>

          {/* Right Column - Benefits Grid */}
          <div className="lg:col-span-7">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {[...Array(4)].map((_, i) => (
                  <SkeletonBenefitCard key={i} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {BENEFITS.map((benefit, i) => (
                  <motion.div
                    key={benefit.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 + i * 0.1 }}
                    // whileHover={{ y: -3, sm: { y: -5 }, transition: { duration: 0.2 } }}
                    whileHover={{ y: -4, transition: { duration: 0.2 } }}

                    className="group relative rounded-2xl p-4 sm:p-6 bg-white border border-gray-100 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden"
                  >
                    {/* Hover gradient */}
                    <div className="absolute inset-0 bg-gradient-to-br from-orange-50/50 to-red-50/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    <div className="relative">
                      {/* Icon */}
                      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${benefit.color} flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform duration-300`}>
                        {benefit.icon}
                      </div>

                      {/* Content */}
                      <h3 className="text-sm sm:text-base lg:text-lg font-bold text-gray-900 mb-1 sm:mb-2 group-hover:text-gray-900 transition-colors">
                        {benefit.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                        {benefit.desc}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}