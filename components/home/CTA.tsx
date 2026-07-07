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
  ChevronRight
} from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';

const BENEFITS = [
  {
    icon: <QrCode className="w-5 h-5" />,
    title: 'QR Menu — No App Needed',
    desc: 'Customers scan, browse, and order directly from their phone.',
  },
  {
    icon: <Smartphone className="w-5 h-5" />,
    title: 'Digital Menu in Minutes',
    desc: 'Add your menu items, photos, and categories in one place.',
  },
  {
    icon: <Star className="w-5 h-5" />,
    title: 'Reviews & Ratings',
    desc: 'Build trust with real customer feedback on your profile.',
  },
  {
    icon: <BarChart2 className="w-5 h-5" />,
    title: 'Order Management',
    desc: 'Track table and online orders from a single dashboard.',
  },
];

const CHECKLIST = [
  { icon: '💰', text: 'Free to list your restaurant' },
  { icon: '📱', text: 'No hardware required' },
  { icon: '📲', text: 'Works on any smartphone' },
  { icon: '⚡', text: 'Setup in under 10 minutes' },
];

// ── Skeleton Loaders ────────────────────────────────────────
function SkeletonChecklist() {
  return (
    <div className="space-y-3">
      <div className="h-3 w-24 bg-gray-300 rounded-full animate-pulse mb-4" />
      {[...Array(4)].map((_, i) => (
        <div key={i} className="flex items-center gap-3 animate-pulse">
          <div className="w-8 h-8 rounded-full bg-gray-300" />
          <div className="h-4 w-48 bg-gray-300 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function SkeletonBenefitCard() {
  return (
    <div className="rounded-2xl p-5 flex flex-col gap-3 bg-white border border-primary/5 shadow-sm animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-accent/20" />
      <div className="h-4 w-3/4 bg-primary/10 rounded-full" />
      <div className="space-y-2">
        <div className="h-3 w-full bg-primary/5 rounded-full" />
        <div className="h-3 w-5/6 bg-primary/5 rounded-full" />
      </div>
    </div>
  );
}

function SkeletonCTACard() {
  return (
    <div className="relative rounded-2xl p-5 bg-white border border-gray-600 shadow-sm animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-secondary/20" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-32 bg-primary/10 rounded-full" />
          <div className="h-3 w-48 bg-primary/5 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export default function ListYourRestaurant() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate a quick load to show off the beautiful skeleton layout
    const timer = setTimeout(() => setLoading(false), 700);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section className="relative overflow-hidden py-16 sm:py-20 bg-[#FAF9F6]">
      {/* Background Blobs */}
      <div className="absolute top-0 right-0 w-125 h-125 bg-accent/15 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-0 w-125 h-125 bg-secondary/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />
      
      {/* Subtle pattern */}
      <div className="absolute inset-0 opacity-[0.02] bg-[radial-gradient(circle_at_center,_#0D1B2A_1px,_transparent_1px)] bg-[size:40px_40px]" />

      {/* Accent lines */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/20 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 lg:px-16">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <SectionHeader
            title="Grow your restaurant"
            highlight="with us"
            subtitle="Join hundreds of restaurants across Nepal already using our platform to take orders, manage menus, and connect with customers — all from one simple dashboard."
          />
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-start">
          {/* ── LEFT: Features ── */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="space-y-8"
          >
            {loading ? (
              <SkeletonChecklist />
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-accent tracking-wider uppercase mb-4 flex items-center gap-2">
                  <span className="w-8 h-px bg-accent" />
                  ✦ Why choose us
                </p>
                {CHECKLIST.map((item, i) => (
                  <motion.div
                    key={item.text}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.1 }}
                    className="flex items-center gap-3 group"
                  >
                    <span className="text-lg">{item.icon}</span>
                    <span className="text-primary/70 group-hover:text-primary transition-colors duration-300 text-sm font-medium">
                      {item.text}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Bottom CTA card */}
            {loading ? (
              <SkeletonCTACard />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.5 }}
                className="relative rounded-2xl p-5 bg-white border border-primary/10 shadow-sm overflow-hidden group hover:border-accent/40 transition-colors duration-300"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-accent/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary group-hover:scale-110 transition-transform duration-300">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-primary">
                        Ready to get started?
                      </p>
                      <p className="text-xs font-light text-primary/50">
                        Join 500+ restaurants already on the platform
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* CTA Buttons */}
            {!loading && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.5 }}
                className="flex flex-wrap gap-3 pt-2"
              >
                <Link
                  href="/register-restaurant"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold transition-all duration-300 bg-secondary text-white shadow-lg shadow-secondary/20 hover:bg-[#c9303c] hover:shadow-secondary/40 hover:-translate-y-0.5"
                >
                  List Your Restaurant
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-primary rounded-full text-sm font-medium transition-all duration-300 border border-primary/15 hover:text-primary hover:border-primary/30 hover:bg-primary/5"
                >
                  Talk to us first
                </Link>
              </motion.div>
            )}
          </motion.div>

          {/* ── RIGHT: Benefits Grid ── */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {loading ? (
              <>
                <SkeletonBenefitCard />
                <SkeletonBenefitCard />
                <SkeletonBenefitCard />
                <SkeletonBenefitCard />
              </>
            ) : (
              BENEFITS.map((b, i) => (
                <motion.div
                  key={b.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.2 + i * 0.08 }}
                  whileHover={{ 
                    y: -4,
                    transition: { duration: 0.2 }
                  }}
                  className="group relative rounded-2xl p-5 flex flex-col gap-3 transition-all duration-300 bg-white border border-primary/5 shadow-sm hover:shadow-lg hover:border-accent/40"
                >
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  <div className="relative">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-accent/10 border border-accent/20 group-hover:scale-110 group-hover:bg-accent/20 transition-all duration-300">
                      <div className="text-accent">
                        {b.icon}
                      </div>
                    </div>
                  </div>

                  <div className="relative">
                    <p className="text-sm font-semibold text-primary group-hover:text-primary transition-colors duration-300">
                      {b.title}
                    </p>
                    <p className="text-xs font-light leading-relaxed text-primary/50 group-hover:text-primary/70 transition-colors duration-300 mt-1">
                      {b.desc}
                    </p>
                  </div>

                  <div className="relative mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <ChevronRight className="w-4 h-4 text-secondary" />
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}