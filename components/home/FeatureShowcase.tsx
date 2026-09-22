'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Globe, Search, BarChart3, Package, Users, Printer, Cctv,
  Smartphone, Check, ArrowRight, TrendingUp,
  LayoutDashboard, Zap, Play, Rocket, ShieldCheck, Clock, Heart, Sparkles,
} from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';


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
        priority
        sizes="(max-width: 1024px) 320px, 380px"
        className={`object-cover object-top transition-opacity duration-700 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}

export default function RestaurantOSFeatures() {
  return (
    <section className="relative py-2 sm:py-18 bg-[#FDF8F0] overflow-hidden">
      {/* Soft ambient color, kept subtle against the cream base */}
      <div className="absolute top-10 -left-40 w-[420px] h-[420px] bg-emerald-200/30 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-0 -right-40 w-[420px] h-[420px] bg-amber-200/40 rounded-full blur-[130px] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-20"> */}
          
 <SectionHeader
          title="Everything you need."
          highlight="Nothing you don&apos;t."
          subtitle="From QR ordering to full analytics — YummyNepal replaces a dozen tools
            with one platform built for modern restaurants."
        />

        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-10 lg:gap-16 items-start mb-20 sm:mb-28">

          <div className="relative mx-auto lg:mx-0 lg:sticky lg:top-24 w-full max-w-[300px]">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-300/30 via-amber-200/20 to-rose-200/20 blur-3xl rounded-full opacity-80" />

            <div className="relative">
              <div className="relative bg-gray-900 rounded-[2.75rem] p-2.5 shadow-2xl shadow-gray-900/20 ring-1 ring-gray-900/10">
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-24 h-5 bg-gray-900 rounded-b-2xl z-20" />
                <div className="relative w-full aspect-[9/19] bg-white rounded-[2.25rem] overflow-hidden">
                  <PhoneScreen />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/10" />
                </div>
              </div>

            
              <div className="hidden lg:flex absolute -right-8 bottom-24 bg-white rounded-2xl shadow-lg border border-gray-900/5 px-3.5 py-2.5 items-center gap-2.5 animate-float-delayed">
                <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 font-medium leading-none">Today&apos;s sales</p>
                  <p className="text-xs font-bold text-gray-900 mt-0.5">Rs 48,200</p>
                </div>
              </div>
            </div>
          </div>

          {/* ── RIGHT: COMPACT FEATURE GRID (3×3, minimal scroll) ── */}
          <div>
            <div className="mb-6 sm:mb-8">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700 mb-3">
                <span className="w-6 h-px bg-emerald-600" />
                What&apos;s inside
              </div>
              <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 tracking-tight leading-tight mb-3">
                One dashboard.{' '}
                <span className="text-gray-400">Your whole restaurant.</span>
              </h3>
              <p className="text-gray-500 text-sm sm:text-base leading-relaxed max-w-xl">
                Every tool runs on the same data — so inventory, kitchen, staff
                and analytics always stay in sync.
              </p>
            </div>

            {/* Feature grid — compact cards, 2 cols mobile / 3 cols desktop */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="group relative rounded-2xl border border-gray-900/5 bg-white p-3.5 sm:p-4 hover:border-amber-300/60 hover:shadow-lg hover:shadow-amber-100/60 hover:-translate-y-0.5 transition-all duration-300"
                  >
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-50 border border-amber-200/50 flex items-center justify-center mb-2.5 group-hover:bg-gray-900 group-hover:border-gray-900 transition-all duration-300 group-hover:scale-105">
                      <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-700 group-hover:text-white transition-colors duration-300" strokeWidth={2.2} />
                    </div>
                    <h4 className="font-semibold text-gray-900 text-xs sm:text-sm mb-0.5">{f.title}</h4>
                    <p className="text-[11px] sm:text-xs text-gray-500 leading-snug">{f.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* CTA links */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="/register"
                className="inline-flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-emerald-700 transition-colors group"
              >
                See full feature list
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>
              <span className="hidden sm:inline text-gray-300">·</span>
              <a
                href="/demo"
                className="hidden sm:inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Watch 2-min demo
              </a>
            </div>
          </div>
        </div>

        <div className="mb-2 sm:mb-18">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 tracking-tight leading-tight mb-3">
              Built to be trusted,{' '}
              <span className="text-gray-400">not just tried.</span>
            </h3>
            <p className="text-gray-500 text-sm sm:text-base leading-relaxed max-w-xl mx-auto">
              Software is easy to promise. Here&apos;s what actually holds up once
              you&apos;re running a full house on a Friday night.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group relative p-4 sm:p-5 lg:p-6 bg-white rounded-2xl border border-gray-900/5 hover:border-amber-300/60 hover:shadow-2xl hover:shadow-amber-100/60 transition-all duration-500 overflow-hidden"
                >
                  <div className="relative z-10">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-50 border border-amber-200/60 flex items-center justify-center mb-4 sm:mb-5 overflow-hidden group-hover:bg-gray-900 group-hover:border-gray-900 transition-all duration-300 group-hover:scale-110">
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-amber-700 group-hover:text-white transition-colors duration-300" />
                    </div>

                    <h4 className="font-semibold text-gray-900 text-xs sm:text-sm mb-1">{item.title}</h4>
                    <p className="text-gray-500 font-light text-[11px] sm:text-sm leading-relaxed">
                      {item.desc}
                    </p>

                    <div className="mt-4 sm:mt-6 flex justify-center">
                      <Image
                        src={item.image}
                        alt=""
                        width={200}
                        height={200}
                        aria-hidden="true"
                        className="w-full max-w-[140px] sm:max-w-45 h-auto object-contain opacity-80 group-hover:opacity-100 transition-opacity duration-300"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── DARK CTA CARD (pop of contrast against cream) ── */}
        <div className="relative rounded-3xl bg-gray-900 overflow-hidden shadow-2xl shadow-gray-900/20">
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/20 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/20 rounded-full blur-[100px]" />

          <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 p-8 sm:p-12 lg:p-14">
            <div>
             
              <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight leading-tight mb-5">
                Ready to put your restaurant on autopilot?
              </h3>
              <p className="text-gray-300 text-sm sm:text-base leading-relaxed mb-8 max-w-md">
                Join 500+ Nepali restaurants already running smarter with
                YummyNepal. Free setup, no credit card required.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold transition-all hover:scale-105 shadow-xl shadow-amber-500/30"
                >
                  Get started free
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition-colors"
                >
                View a Demo
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-center">
              <ul className="space-y-3">
                {[
                  'Own domain + SEO website included',
                  'Free menu migration & setup',
                  'Works on any device',
                  'Local Nepali support team',
                ].map((h) => (
                  <li key={h} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-amber-400" strokeWidth={3} />
                    </div>
                    <span className="text-gray-200 text-sm sm:text-base leading-relaxed">
                      {h}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Animations */}
      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes float-delayed {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(8px); }
        }
        @keyframes shimmer {
          100% { transform: translateX(100%); }
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }
        .animate-float-delayed {
          animation: float-delayed 3.5s ease-in-out infinite;
        }
        .animate-shimmer {
          animation: shimmer 1.6s infinite;
        }
      `}</style>
    </section>
  );
}