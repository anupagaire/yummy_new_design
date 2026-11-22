'use client';

import { sanitizeHTML } from '@/lib/sanitize';
import {
  QrCode,
  Menu,
  UtensilsCrossed,
  LucideIcon,
  ShieldCheck,
  Leaf,
  Heart,
  Sparkles,
} from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import Image from 'next/image';
import type { HowItWorksData } from '@/lib/homeData';

const iconMap: Record<string, LucideIcon> = {
  qr_code: QrCode,
  menu: Menu,
  utensils_crossed: UtensilsCrossed,
};

// Static supporting highlights — decorative, not part of the API payload.
const highlights: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: ShieldCheck, title: 'Quick and easy', description: 'Skip the wait' },
  { icon: Leaf, title: 'Contactless', description: 'Safe and hygienic' },
  { icon: Heart, title: 'Delicious experience', description: 'Focus on the food' },
  { icon: Sparkles, title: 'Made for you', description: 'Personal and convenient' },
];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] } },
};

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.15 } },
};

export default function HowItWorks({ data }: { data: HowItWorksData | null }) {
  const steps = data?.how_it_works_section?.steps ?? [];
  const title = data?.how_it_works_section?.title;
  const description = data?.how_it_works_section?.description;

  return (
    <section
      aria-label="How to find and order from restaurants in Nepal"
      className="relative overflow-hidden bg-[#FDF8F0] py-14 sm:py-5"
    >
      {/* ── Background layers ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full"
        style={{ background: 'radial-gradient(ellipse, rgba(249,115,22,0.1) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(180,130,40,0.2) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(ellipse 60% 50% at 50% 55%, black 10%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 50% at 50% 55%, black 10%, transparent 100%)',
        }}
      />

      {/* Dining photo fading in from the right (desktop only) */}
      <div
        aria-hidden="true"
        className="hidden xl:block pointer-events-none absolute top-0 right-0 h-full w-[26%] opacity-60"
        style={{
          maskImage: 'linear-gradient(to left, black 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to left, black 0%, transparent 100%)',
        }}
      >
        <Image src="/how it work.avif" alt="" fill sizes="26vw" className="object-cover" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        {/* ── Header ── */}
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.4 }}
          className="text-center max-w-2xl mx-auto mb-12 sm:mb-16"
        >
          

          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 leading-[1.1] mb-4"
          >
            {title || 'How it '}
            <span className="relative inline-block text-red-500 italic">
              
              <svg
                aria-hidden="true"
                viewBox="0 0 120 12"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-0 w-full h-3 text-orange-300"
              >
                <path d="M2 8 Q 30 2, 60 7 T 118 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
          </motion.h2>

          <motion.div
            variants={fadeUp}
            className="text-sm sm:text-base text-neutral-500 leading-relaxed ql-content"
            dangerouslySetInnerHTML={{
              __html: sanitizeHTML(description || 'Just 3 simple steps to enjoy your meal'),
            }}
          />
        </motion.div>

        {/* ── Steps ── */}
        {steps.length > 0 && (
          <div className="relative">
            {/* Connector line + traveling dot (desktop) */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-8 h-0"
              style={{
                left: `calc(100% / ${steps.length * 2})`,
                right: `calc(100% / ${steps.length * 2})`,
              }}
            >
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
                className="absolute inset-x-0 top-0 border-t-2 border-dashed border-red-200 origin-left"
              />
              <span className="travel-dot absolute -top-[5px] w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.15)]" />
            </div>

            <motion.ol
              variants={stagger}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.2 }}
              className="steps-grid relative grid grid-cols-1 gap-5 sm:gap-6 md:gap-8"
            >
              {steps.map((step, index) => {
                const Icon = iconMap[step.icon] ?? QrCode;
                return (
                  <motion.li
                    key={step.id}
                    variants={fadeUp}
                    className="group relative flex md:flex-col items-start md:items-center gap-4 md:gap-0 md:text-center"
                  >
                    {/* Mobile vertical connector */}
                    {index < steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="md:hidden absolute left-8 top-16 bottom-[-1.25rem] border-l-2 border-dashed border-red-200"
                      />
                    )}

                    {/* Icon tile */}
                    <div className="relative shrink-0 md:mb-6">
                      <div className="w-16 h-16 rounded-2xl bg-white border border-black/5 shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex items-center justify-center rotate-[-6deg] transition-all duration-500 group-hover:rotate-0 group-hover:shadow-[0_12px_28px_rgba(220,38,38,0.18)]">
                        <div className="w-11 h-11 rounded-xl bg-red-500 text-white flex items-center justify-center transition-transform duration-500 group-hover:scale-110">
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                      <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900 text-white text-[11px] font-bold flex items-center justify-center ring-4 ring-[#FDF8F0]">
                        {index + 1}
                      </span>
                    </div>

                    {/* Card */}
                    <div className="flex-1 w-full rounded-2xl bg-white/80 backdrop-blur border border-black/5 p-5 sm:p-6 transition-all duration-300 group-hover:bg-white group-hover:-translate-y-1 group-hover:shadow-[0_12px_32px_rgba(220,38,38,0.08)]">
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1.5 leading-snug">
                        {step.title}
                      </h3>
                      <div
                        className="text-sm text-neutral-500 leading-relaxed ql-content"
                        dangerouslySetInnerHTML={{ __html: sanitizeHTML(step.description) }}
                      />
                    </div>
                  </motion.li>
                );
              })}
            </motion.ol>
          </div>
        )}
      </div>

      <style>{`
        @media (min-width: 768px) {
          .steps-grid {
            grid-template-columns: repeat(${Math.max(steps.length, 1)}, minmax(0, 1fr));
          }
        }
        @keyframes travel { 0% { left: 0%; opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { left: 100%; opacity: 0; } }
        .travel-dot { animation: travel 3.5s ease-in-out 1.5s infinite; }
        @media (prefers-reduced-motion: reduce) { .travel-dot { animation: none; display: none; } }
      `}</style>
    </section>
  );
}