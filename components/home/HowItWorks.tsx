'use client';
import { useEffect, useState } from 'react';
import { QrCode, Menu, UtensilsCrossed, LucideIcon, ShieldCheck, Leaf, Heart, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import Image from "next/image"

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface Step {
  id: number;
  icon: string;
  title: string;
  description: string;
}

interface HowItWorksData {
  how_it_works_section: {
    title: string;
    description: string;
    steps: Step[];
  };
}

const iconMap: Record<string, LucideIcon> = {
  qr_code: QrCode,
  menu: Menu,
  utensils_crossed: UtensilsCrossed,
};

// Static supporting highlights — purely decorative, not part of the API payload.
const highlights: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: ShieldCheck, title: 'Quick & Easy', description: 'Save time and skip the wait' },
  { icon: Leaf, title: 'Contactless', description: 'Safe, hygienic & modern' },
  { icon: Heart, title: 'Delicious Experience', description: 'Focus on what matters most' },
  { icon: Sparkles, title: 'Made for You', description: 'Personalized & convenient' },
];

function StepSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 md:gap-6 lg:gap-10 relative z-10">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col items-center text-center animate-pulse">
          <div className="relative mb-3 sm:mb-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gray-200 border border-gray-300" />
            <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-gray-300 border border-gray-300" />
          </div>
          <div className="w-full bg-white rounded-xl border border-gray-200 p-3 sm:p-5">
            <div className="h-3 sm:h-4 w-2/3 mx-auto bg-gray-200 rounded mb-2 sm:mb-3" />
            <div className="h-2.5 sm:h-3 w-full bg-gray-200 rounded mb-1.5 sm:mb-2" />
            <div className="h-2.5 sm:h-3 w-4/5 mx-auto bg-gray-200 rounded" />
            <div className="mt-3 sm:mt-4 h-px w-6 sm:w-8 bg-gray-200 mx-auto" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HowItWorks() {
  const [data, setData] = useState<HowItWorksData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/how-it-works/`);
        const json = await res.json();
        setData(json);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const steps = data?.how_it_works_section?.steps ?? [];
  const title = data?.how_it_works_section?.title;
  const description = data?.how_it_works_section?.description;

  return (
    <section
      aria-label="How to find and order from restaurants in Nepal"
      className="relative py-3 sm:py-6 lg:py-2 bg-[#FDF8F0] overflow-hidden"
    >
      {/* Ambient background sketch lines */}
      <svg
        aria-hidden="true"
        className="hidden lg:block absolute top-6 left-6 w-48 h-48 text-primary/[0.06]"
        viewBox="0 0 200 200"
        fill="none"
      >
        <path d="M20 160 L20 60 M20 60 L60 40 L100 60 L100 160" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="140" cy="30" r="18" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {/* Right-side warm dining photograph (desktop only), matching reference layout */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 right-0 h-full w-[30%] pointer-events-none"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-[#FDF8F0] via-[#FDF8F0]/70 to-transparent z-10" />
        <Image
          src="/how it work.avif"
          alt="how_yummy_nepal_works"
          width={200}
          height={200}
          className="w-full h-full object-cover opacity-80"
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-5">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-6 sm:mb-12 lg:mb-16 text-center max-w-2xl mx-auto"
        >
          <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-4">
            {loading ? (
              <span className="inline-block h-8 sm:h-10 w-40 sm:w-56 bg-gray-200 rounded animate-pulse align-middle" />
            ) : (
              'How It '
            )}
            <span className="text-red-500 italic relative text-2xl sm:text-4xl lg:text-5xl xl:text-6xl">
              Works
            </span>
          </h2>

          {loading ? (
            <div className="flex flex-col items-center gap-2 mt-2 sm:mt-3">
              <div className="h-2.5 sm:h-3 w-48 sm:w-64 bg-gray-200 rounded animate-pulse" />
            </div>
          ) : (
            <div
              className="text-xs sm:text-sm lg:text-base text-primary/60 font-light leading-relaxed ql-content"
              dangerouslySetInnerHTML={{ __html: description || 'Just 3 simple steps to enjoy your meal' }}
            />
          )}

          <div className="flex items-center justify-center gap-2 mt-3 sm:mt-5">
            <span className="h-px w-6 sm:w-8 bg-accent" />
            <span className="w-1.5 h-1.5 rotate-45 bg-accent" />
            <span className="h-px w-6 sm:w-8 bg-accent" />
          </div>
        </motion.div>

        <div className="relative">
          {loading ? (
            <StepSkeleton />
          ) : (
            <>
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-[3.75rem] left-[16.66%] right-[16.66%] h-px bg-primary/10 z-0"
              />
              <motion.div
                aria-hidden="true"
                className="hidden md:block absolute top-[3.75rem] left-[16.66%] h-px bg-accent origin-left z-0"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
                style={{ width: '66.66%' }}
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 md:gap-6 lg:gap-10 relative z-10">
                {steps.map((step, index) => {
                  const Icon = iconMap[step.icon] ?? QrCode;

                  return (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, y: 30 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.6, delay: index * 0.15, ease: 'easeOut' }}
                      className="group relative flex flex-col items-center text-center"
                    >
                      {/* Step number circle */}
                      <div className="relative mb-3 sm:mb-5">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white border border-primary/10 flex items-center justify-center group-hover:border-accent/60 group-hover:shadow-lg transition-all duration-500">
                          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-primaryflex flex-col items-center justify-center group-hover: transition-colors duration-500">
                            <span className="text-[6px] sm:text-[7px] tracking-[0.2em] text-primary uppercase font-light leading-none">
                              Step
                            </span>
                            <span className="text-base sm:text-lg font-semibold text-accent leading-none mt-0.5">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                          </div>
                        </div>

                        {/* Small icon badge */}
                        <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#FFF4DC] border border-accent/30 flex items-center justify-center group-hover:bg-accent group-hover:border-accent transition-all duration-400 shadow-sm">
                          <Icon className="w-3 h-3 sm:w-4 sm:h-4 text-secondary group-hover:text-white transition-colors duration-400" />
                        </div>
                      </div>

                      {/* Compact Card */}
                      <div className="flex-1 bg-white rounded-xl border border-primary/10 p-3 sm:p-5 hover:border-accent/40 hover:shadow-md transition-all duration-400 w-full">
                        <h3 className="text-sm sm:text-base lg:text-lg font-bold text-primary mb-1 sm:mb-2 leading-snug">
                          {step.title}
                        </h3>
                        <div
                          className="text-[10px] sm:text-xs lg:text-sm text-primary/70 font-medium leading-relaxed ql-content"
                          dangerouslySetInnerHTML={{ __html: step.description }}
                        />

                        {/* Bottom animated line */}
                        <div className="mt-2 sm:mt-4 h-px w-6 sm:w-8 group-hover:w-full bg-accent transition-all duration-500 ease-out mx-auto" />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Supporting highlights row */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-6 sm:mt-12 lg:mt-16 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6 border-t border-primary/10 pt-4 sm:pt-8"
        >
          {highlights.map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-1.5 sm:gap-2.5">
                <Icon
                  className="w-3 h-3 sm:w-4 sm:h-4 mt-0.5 shrink-0"
                  style={{ color: i % 2 === 0 ? '#E63946' : '#FFB703' }}
                />
                <div>
                  <p className="text-[10px] sm:text-xs lg:text-sm font-semibold text-primary leading-tight">
                    {item.title}
                  </p>
                  <p className="text-[9px] sm:text-[11px] lg:text-xs text-primary/50 leading-tight mt-0.5">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}