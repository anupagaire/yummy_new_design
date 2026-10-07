'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  Globe, Search, BarChart3, Package, Users, Printer, Cctv,
  Smartphone, Check, ArrowRight, TrendingUp,
  LayoutDashboard, Zap, Play, Rocket, ShieldCheck, Clock, Heart, Sparkles,
  Star, Leaf,
} from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';

// ─────────────────────────────────────────────────────────────────────────────
// STATIC DATA
// ─────────────────────────────────────────────────────────────────────────────

const STORE_IMAGE = '/cafe4.png';

const BENEFIT_IMAGES = [
  '/order_confirmed.png',  
  '/globe.png',      
  '/couple.png',    
  '/star.jpg',     
];


// iconMap for dynamic benefit icons
const iconMap: Record<string, any> = {
  globe: Globe,
  search: Search,
  chart: BarChart3,
  package: Package,
  users: Users,
  printer: Printer,
  cctv: Cctv,
  phone: Smartphone,
  dashboard: LayoutDashboard,
  zap: Zap,
  rocket: Rocket,
  shield: ShieldCheck,
  clock: Clock,
  heart: Heart,
  star: Star,
  sparkles: Sparkles,
};

// Basic HTML sanitizer — strips scripts and inline event handlers
function sanitizeHTML(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/g, '')
    .replace(/on\w+='[^']*'/g, '');
}

// Content object — replace with API data or props as needed
const w = {
  title: 'Why Choose Yummy Nepal',
  description:
    '<p>Everything you need to run your restaurant smoothly — QR ordering, live dashboards, inventory, analytics, and more. All in one simple platform built for Nepal.</p>',
  benefits: [
    { id: 1, icon: 'globe', text: 'Reach more customers with an SEO-optimized digital presence.' },
    { id: 2, icon: 'rocket', text: 'Appeals to both local and international guests' },
    { id: 3, icon: 'shield', text: 'Suitable for both local users and international visitors' },
    { id: 4, icon: 'heart', text: 'Built for Nepali restaurants, hotels, and cafes.' },
  ],
  bottom_text:
    'This diversity ensures every guest finds something enjoyable, regardless of taste preference.',
};

const FEATURES = [
  {
    icon: Smartphone,
    title: 'QR Ordering',
    desc: 'Guests scan, browse, order from their phone. Zero app download, zero friction.',
  },
  {
    icon: Globe,
    title: 'Your Own Website',
    desc: 'Branded site on your custom domain. No code, no designer needed.',
  },
  {
    icon: LayoutDashboard,
    title: 'Live Dashboard',
    desc: 'Sales, orders, occupancy — real-time numbers at a glance.',
  },
  {
    icon: Search,
    title: 'SEO Optimized',
    desc: 'Rank higher on Google. Fast, mobile-first, structured data ready.',
  },
  {
    icon: Package,
    title: 'Smart Inventory',
    desc: 'Track every ingredient. Auto-deduct with recipes. Never run out.',
  },
  {
    icon: BarChart3,
    title: 'Deep Analytics',
    desc: 'Item performance, peak hours, profit — insights that matter.',
  },
  {
    icon: Users,
    title: 'Staff Management',
    desc: 'Roles, permissions, shifts — full team control in one place.',
  },
  {
    icon: Printer,
    title: 'Kitchen Printers',
    desc: 'Auto-print tickets to KOT, bar, cashier — instantly.',
  },
  {
    icon: Cctv,
    title: 'CCTV Integration',
    desc: 'Watch live camera feeds and playback from your dashboard.',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Rocket,
    title: 'Live in 30 minutes',
    desc: 'No IT team, no long onboarding — import your menu and start taking orders the same day.',
    image: '/30.png',
  },
  {
    icon: ShieldCheck,
    title: 'Your data, protected',
    desc: 'Bank-grade encryption and daily backups. Your sales and customer data never leave your control.',
    image: '/globe.png',
  },
  {
    icon: Clock,
    title: '24/7 human support',
    desc: 'Real people on call, in Nepali or English — never stuck waiting on a chatbot.',
    image: '/couple.png',
  },
  {
    icon: Heart,
    title: 'Built for Nepali restaurants',
    desc: 'Local payment methods, local pricing, and a support team who understands your service.',
    image: '/nepali.png',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// ANIMATED NUMBER
// ─────────────────────────────────────────────────────────────────────────────
function AnimatedNumber({ target, suffix = '' }: { target: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const duration = 1200;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            setCount(Math.floor(target * eased));
            if (p < 1) requestAnimationFrame(tick);
            else setCount(target);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [target]);

  return (
    <span ref={ref}>
      {count.toLocaleString()}
      {suffix}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PHONE SCREEN
// ─────────────────────────────────────────────────────────────────────────────
function PhoneScreen() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative w-full h-full">
      {!loaded && (
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-gray-100" />
          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/80 to-transparent" />
        </div>
      )}
      <Image
        src="/qr_mneu.png"
        alt="YummyNepal QR ordering menu"
        fill
        sizes="(max-width: 1024px) 320px, 380px"
        className={`object-cover object-top transition-opacity duration-700 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function RestaurantOSFeatures() {
  return (
    <>
      {/* ─────────────────────────────────────────────────────────────── */}
      {/* WHY CHOOSE US SECTION */}
      {/* ─────────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-3 sm:py-6 lg:py-4 bg-[#FDF8F0]">
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8 lg:gap-10 mb-3 sm:mb-4 lg:mb-6 items-center">
            <motion.div
              className="relative order-first lg:order-2 w-full max-w-sm mx-auto lg:max-w-none h-75 lg:h-80"
            >
              <Image
                src={STORE_IMAGE}
                alt="Restaurant illustration"
                fill
                sizes="(min-width: 1024px) 50vw, 384px"
                className="object-contain"
                priority
              />
            </motion.div>

            <div className="min-w-0 lg:order-1">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-secondary text-xs tracking-[0.3em] uppercase font-semibold mb-3"
              >
                Why Choose Us
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
                className="text-2xl sm:text-4xl lg:text-5xl font-bold text-primary tracking-tight leading-tight wrap-break-word mb-2 sm:mb-4"
              >
                {w.title}
              </motion.h2>
              <span className="block h-1 w-14 bg-accent rounded-full mb-2" />
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="text-sm sm:text-base text-primary/70 font-light leading-relaxed ql-content wrap-break-word"
                dangerouslySetInnerHTML={{ __html: sanitizeHTML(w.description) }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
            {w.benefits.map((benefit, index) => {
              const Icon = iconMap[benefit.icon] ?? Star;

              return (
                <motion.div
                  key={benefit.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="group relative p-3 sm:p-5 lg:p-6 bg-white rounded-2xl border border-primary/5 hover:border-accent/50 hover:shadow-2xl hover:shadow-accent/10 transition-all duration-500 overflow-hidden"
                >
                  <div className="relative z-10">
                    <div className="w-12 h-12 rounded-full bg-[#FFF4DC] border border-accent/30 flex items-center justify-center mb-5 overflow-hidden group-hover:bg-secondary group-hover:border-secondary transition-all duration-300 group-hover:scale-110">
                      <Icon className="w-6 h-6 text-secondary group-hover:text-white transition-colors duration-300" />
                    </div>

                    <p className="text-primary font-light text-xs sm:text-base lg:text-lg leading-relaxed wrap-break-word">
                      {benefit.text}
                    </p>

                    <div className="mt-6 flex justify-center">
                      <Image
                        src={BENEFIT_IMAGES[index] || '/placeholder.png'}
                        alt="why_yummy_nepal"
                        width={200}
                        height={200}
                        aria-hidden="true"
                        className="w-full max-w-45 h-auto object-contain opacity-80 group-hover:opacity-100 transition-opacity duration-300"
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Bottom highlighted quote strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="relative mt-10 lg:mt-4 flex items-center gap-5 bg-white rounded-2xl border border-primary/10 px-6 py-6 lg:px-10 lg:py-8 overflow-hidden"
          >
            <div className="shrink-0 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-secondary flex items-center justify-center z-10">
              <Heart className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-white" fill="white" />
            </div>
            <div
              className="min-w-0 z-10 text-xs sm:text-sm lg:text-base font-light text-primary/70 leading-relaxed ql-content wrap-break-word [&_em]:text-secondary [&_em]:italic [&_em]:font-medium"
              dangerouslySetInnerHTML={{ __html: sanitizeHTML(w.bottom_text) }}
            />
            <Leaf className="absolute -right-2 -bottom-3 w-10 sm:w-14 lg:w-16 rotate-[-10deg] opacity-30" />
          </motion.div>
        </div>
      </section>


      
    </>
  );
}