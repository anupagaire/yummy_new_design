'use client';

import Link from 'next/link';
import Image from 'next/image';
import { motion, Variants } from 'framer-motion';
import {
  QrCode,
  Star,
  BarChart2,
  Smartphone,
  ArrowRight,
  Check,
  Bell,
} from 'lucide-react';

const customerImages = ['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg'];

const CHECKLIST = [
  'Free to list your restaurant',
  'No hardware required',
  'Works on any smartphone',
  'Setup in under 10 minutes',
];

const SMALL_BENEFITS = [
  {
    icon: Smartphone,
    title: 'Digital menu in minutes',
    desc: 'Add items, photos, and categories in one place.',
    tint: 'bg-amber-50 text-amber-600',
  },
  {
    icon: Star,
    title: 'Reviews and ratings',
    desc: 'Build trust with real customer feedback.',
    tint: 'bg-emerald-50 text-emerald-600',
  },
];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] } },
};

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
};

export default function ListYourRestaurant() {
  return (
    <section className="relative overflow-hidden bg-[#FDF8F0] py-14 sm:py-5">
      {/* ── Background layers ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 w-[460px] h-[460px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.12) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-32 w-[460px] h-[460px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(220,38,38,0.08) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(180,130,40,0.2) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(ellipse 60% 60% at 75% 50%, black 10%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 60% at 75% 50%, black 10%, transparent 100%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* ── LEFT ── */}
          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.3 }}
            className="lg:col-span-5"
          >
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-1.5 bg-red-50 text-red-600 border border-red-100 text-xs font-medium px-3 py-1 rounded-full mb-5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              For restaurant owners
            </motion.span>

            <motion.h2
              variants={fadeUp}
              className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 leading-[1.1] mb-4"
            >
              Grow your restaurant{' '}
              <span className="relative inline-block text-red-500 italic">
                with us
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 12"
                  className="absolute -bottom-2 left-0 w-full h-3 text-orange-300"
                  preserveAspectRatio="none"
                >
                  <path d="M2 8 Q 30 2, 60 7 T 118 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </motion.h2>

            <motion.p variants={fadeUp} className="text-sm sm:text-base text-neutral-500 leading-relaxed max-w-md mb-7">
              Take orders, manage menus, and connect with customers — all from one simple dashboard
              built for restaurants across Nepal.
            </motion.p>

            {/* Checklist chips */}
            <motion.ul variants={fadeUp} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-8">
              {CHECKLIST.map((text) => (
                <li
                  key={text}
                  className="flex items-center gap-2.5 rounded-xl bg-white/80 backdrop-blur border border-black/5 px-3 py-2.5 text-xs sm:text-sm text-gray-700 font-medium"
                >
                  <span className="shrink-0 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  {text}
                </li>
              ))}
            </motion.ul>

            {/* Buttons */}
            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3 mb-8">
              <Link
                href="/register"
                className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold bg-gray-900 text-white transition-all duration-300 hover:bg-red-600 hover:shadow-lg hover:shadow-red-500/25 hover:-translate-y-0.5"
              >
                List your restaurant
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center px-7 py-3.5 rounded-full text-sm font-semibold bg-white text-gray-700 border border-black/10 transition-all duration-300 hover:border-red-200 hover:text-red-600"
              >
                Talk to us first
              </Link>
            </motion.div>

            {/* Social proof */}
            <motion.div variants={fadeUp} className="flex items-center gap-3">
              <div className="flex -space-x-2.5">
                {customerImages.map((src, i) => (
                  <div key={src} className="relative w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#FDF8F0]">
                    <Image src={src} alt={`Restaurant owner ${i + 1}`} fill className="object-cover" />
                  </div>
                ))}
              </div>
              <p className="text-xs sm:text-sm text-neutral-500 leading-tight">
                <span className="font-semibold text-gray-900">500+ restaurants</span>
                <br />
                already on the platform
              </p>
            </motion.div>
          </motion.div>

          {/* ── RIGHT: bento grid ── */}
          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {/* Big QR card */}
            <motion.div
              variants={fadeUp}
              className="group relative sm:row-span-2 rounded-3xl bg-gray-900 text-white p-6 sm:p-7 overflow-hidden min-h-[320px] flex flex-col"
            >
              <div
                aria-hidden="true"
                className="absolute -top-20 -right-20 w-64 h-64 rounded-full"
                style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.35) 0%, transparent 70%)' }}
              />

              <div className="relative w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="relative text-lg sm:text-xl font-bold mb-1.5">QR menu, no app needed</h3>
              <p className="relative text-sm text-white/60 leading-relaxed max-w-[260px]">
                Customers scan, browse, and order straight from their phone.
              </p>

              {/* QR scan visual */}
              <div className="relative mt-auto pt-8 flex justify-center">
                <div className="relative w-36 h-36 rounded-2xl bg-white p-3 shadow-2xl shadow-red-500/20 rotate-[-4deg] transition-transform duration-500 group-hover:rotate-0 group-hover:scale-105">
                  <QrCode className="w-full h-full text-gray-900" strokeWidth={1.25} />
                  <div className="qr-scanline absolute left-2 right-2 h-0.5 rounded-full bg-red-500 shadow-[0_0_12px_2px_rgba(239,68,68,0.6)]" />
                  {/* corner brackets */}
                  {['top-0 left-0 border-t-2 border-l-2 rounded-tl-lg', 'top-0 right-0 border-t-2 border-r-2 rounded-tr-lg', 'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-lg', 'bottom-0 right-0 border-b-2 border-r-2 rounded-br-lg'].map((c) => (
                    <span key={c} aria-hidden="true" className={`absolute w-5 h-5 -m-1.5 border-red-500 ${c}`} />
                  ))}
                </div>

                {/* floating order toast */}
                <div className="absolute -bottom-1 right-0 sm:-right-2 flex items-center gap-2 rounded-xl bg-white text-gray-900 px-3 py-2 shadow-xl float-toast">
                  <span className="w-7 h-7 rounded-lg bg-red-50 text-red-500 flex items-center justify-center">
                    <Bell className="w-3.5 h-3.5" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-[11px] font-semibold">New order</p>
                    <p className="text-[10px] text-neutral-500">Table 4 · Rs. 850</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Small cards */}
            {SMALL_BENEFITS.map(({ icon: Icon, title, desc, tint }) => (
              <motion.div
                key={title}
                variants={fadeUp}
                className="group rounded-3xl bg-white border border-black/5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(220,38,38,0.08)]"
              >
                <div className={`w-11 h-11 rounded-xl ${tint} flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-1">{title}</h3>
                <p className="text-sm text-neutral-500 leading-relaxed">{desc}</p>
              </motion.div>
            ))}

            {/* Wide order-management card */}
            <motion.div
              variants={fadeUp}
              className="group sm:col-span-2 rounded-3xl bg-white border border-black/5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] p-6 flex flex-col sm:flex-row sm:items-center gap-5 transition-all duration-300 hover:shadow-[0_12px_32px_rgba(220,38,38,0.08)]"
            >
              <div className="flex-1">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <BarChart2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-1">Order management</h3>
                <p className="text-sm text-neutral-500 leading-relaxed">
                  Track table and online orders from a single dashboard.
                </p>
              </div>

              {/* mini bar chart */}
              <div aria-hidden="true" className="flex items-end gap-1.5 h-20 sm:w-44">
                {[40, 65, 45, 80, 60, 95, 70].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-md origin-bottom bar-grow ${i === 5 ? 'bg-red-500' : 'bg-red-100 group-hover:bg-red-200'} transition-colors`}
                    style={{ height: `${h}%`, animationDelay: `${i * 0.08}s` }}
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>

      <style>{`
        @keyframes scan { 0%, 100% { top: 10%; } 50% { top: 88%; } }
        .qr-scanline { animation: scan 2.4s ease-in-out infinite; }
        @keyframes floatToast { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        .float-toast { animation: floatToast 3.5s ease-in-out infinite; }
        @keyframes barGrow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        .bar-grow { animation: barGrow 0.7s cubic-bezier(0.25, 0.1, 0.25, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          .qr-scanline, .float-toast, .bar-grow { animation: none !important; }
        }
      `}</style>
    </section>
  );
}