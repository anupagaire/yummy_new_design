'use client';

import { motion } from 'framer-motion';
import { Users, Compass, Star, Heart, Quote, QrCode, Zap, IdCard, LucideIcon } from 'lucide-react';
import Image from 'next/image';

const iconMap: Record<string, LucideIcon> = {
  users: Users,
  compass: Compass,
  star: Star,
};

const experienceIcons: LucideIcon[] = [QrCode, Users, Zap, IdCard];

interface Benefit { id: number; icon: string; text: string; }
interface ImgItem { id: number; alt: string; image: string; }

export interface AboutSectionsData {
  commitment_section: {
    title: string;
    highlight_text: string;
    description: string;
    experience_title: string;
    experience_points: string[];
    bottom_text: string;
    images: ImgItem[];
  };
  why_choose_us_section: {
    title: string;
    description: string;
    benefits: Benefit[];
    bottom_text: string;
  };
}

const FALLBACK_IMAGES = ['/2.jpg', '/4.jpg', '/3.jpg', '/1.jpg'];
const COMMITMENT_ILLUSTRATION = '/illu.png';

const STORE_IMAGE = '/cafe4.png';
const LEAF_IMAGE = '/leaff.png';
const BENEFIT_IMAGES = [
  '/order_confirmed.png',  
  '/globe.png',      
  '/couple.png',    
  '/star.jpg',     
];

interface Props {
  initialData: AboutSectionsData;
}

// ── Enhanced Skeleton Component ─────────────────────────────
function SectionsSkeleton() {
  return (
    <div className="bg-[#FDF8F0]">
      {/* Commitment Section Skeleton */}
      <section className="relative bg-[#FDF8F0] overflow-hidden py-14 lg:py-20">
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-20 items-center animate-pulse">
            
            {/* Text Content Skeleton */}
            <div className="min-w-0 order-2 lg:order-1 lg:pl-8 space-y-4">
              <div className="h-3 w-20 bg-gray-300 rounded-full" />
              <div className="space-y-2">
                <div className="h-10 w-64 bg-gray-300 rounded" />
                <div className="h-10 w-48 bg-gray-300 rounded" />
              </div>
              <div className="h-1 w-14 bg-gray-300 rounded-full mt-4" />
              <div className="space-y-2 mt-6">
                <div className="h-4 w-full bg-gray-200 rounded" />
                <div className="h-4 w-5/6 bg-gray-200 rounded" />
                <div className="h-4 w-4/6 bg-gray-200 rounded" />
              </div>
            </div>

            {/* Circular Images Skeleton */}
            <div className="order-1 lg:order-2 relative hidden lg:flex justify-center items-center min-h-175">
              <div className="absolute w-150 h-150 border border-gray-300 rounded-full" />
              <div className="absolute w-120 h-120 border border-dashed border-gray-300 rounded-full" />
              <div className="relative w-85 h-85 rounded-full bg-gray-300 z-10" />
              <div className="absolute top-8 right-8 w-54 h-44 rounded-full bg-gray-300 z-30" />
              <div className="absolute bottom-8 left-8 w-46 h-36 rounded-full bg-gray-300 z-30" />
              <div className="absolute top-1/2 -translate-y-1/2 -left-6 w-28 h-38 rounded-full bg-gray-300 z-10" />
            </div>
          </div>

          {/* Mobile Images Skeleton */}
          <div className="lg:hidden mt-4 mb-10 animate-pulse">
            <div className="flex gap-6 px-1 overflow-hidden pb-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="shrink-0 w-56 h-46 sm:w-44 sm:h-44 rounded-full bg-gray-300" />
              ))}
            </div>
          </div>

          {/* Experience Box + Quote Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5 animate-pulse">
            <div className="min-w-0 bg-white rounded-2xl border border-gray-200 p-6 lg:p-7">
              <div className="h-3 w-32 bg-gray-300 rounded-full mb-5" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="shrink-0 w-10 h-10 rounded-full bg-gray-300" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-8 bg-gray-300 rounded" />
                      <div className="h-4 w-full bg-gray-200 rounded" />
                      <div className="h-4 w-3/4 bg-gray-200 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-w-0 bg-gray-300 rounded-2xl p-6 lg:p-7 flex flex-col justify-center">
              <div className="h-6 w-6 bg-gray-400 rounded mb-3" />
              <div className="space-y-2">
                <div className="h-4 w-full bg-gray-400 rounded" />
                <div className="h-4 w-5/6 bg-gray-400 rounded" />
                <div className="h-4 w-4/6 bg-gray-400 rounded" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us Section Skeleton */}
      <section className="relative overflow-hidden py-16 lg:py-20 bg-[#FDF8F0]">
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12 animate-pulse">
          
          {/* Header Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 mb-14 lg:mb-16 items-center">
            <div className="order-first lg:order-2 relative aspect-16/10 lg:aspect-4/3 w-full max-w-sm mx-auto lg:max-w-none rounded-3xl bg-gray-300" />
            
            <div className="min-w-0 lg:order-1 space-y-4">
              <div className="h-3 w-28 bg-gray-300 rounded-full" />
              <div className="h-10 w-64 bg-gray-300 rounded" />
              <div className="h-1 w-14 bg-gray-300 rounded-full" />
              <div className="space-y-2">
                <div className="h-4 w-full bg-gray-200 rounded" />
                <div className="h-4 w-5/6 bg-gray-200 rounded" />
                <div className="h-4 w-4/6 bg-gray-200 rounded" />
              </div>
            </div>
          </div>

          {/* Benefits Grid Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="p-5 lg:p-6 bg-white rounded-2xl border border-gray-200">
                <div className="w-12 h-12 rounded-full bg-gray-300 mb-5" />
                <div className="space-y-2 mb-6">
                  <div className="h-4 w-full bg-gray-200 rounded" />
                  <div className="h-4 w-3/4 bg-gray-200 rounded" />
                </div>
                <div className="h-32 w-full max-w-[180px] mx-auto bg-gray-200 rounded" />
              </div>
            ))}
          </div>

          {/* Bottom Quote Strip Skeleton */}
          <div className="relative mt-10 lg:mt-14 flex items-center gap-5 bg-white rounded-2xl border border-gray-200 px-6 py-6 lg:px-10 lg:py-8">
            <div className="shrink-0 w-11 h-11 rounded-full bg-gray-300" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-full bg-gray-200 rounded" />
              <div className="h-4 w-5/6 bg-gray-200 rounded" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}


function Leaf({ className }: { className: string }) {
  return (
    <Image
      src={LEAF_IMAGE}
      alt="why_yummy_nepal"
      aria-hidden="true"
      width={200}
      height={200}
      className={`pointer-events-none select-none object-contain opacity-70 ${className}`}
    />
  );
}

export default function WhyMultiCuisineClient({ initialData }: Props) {
  const data = initialData;
  const c = data?.commitment_section;
  const w = data?.why_choose_us_section;

  if (!c || !w) return <SectionsSkeleton />;

  const images = c.images.length > 0
    ? c.images
    : FALLBACK_IMAGES.map((img, i) => ({ image: img, alt: `Gallery ${i}`, id: i }));

  return (
    <>
      {/* ============ OUR COMMITMENT TO YOU ============ */}
      <section className="relative bg-[#FDF8F0] overflow-hidden py-14 lg:py-20">
        {/* Ambient background effects */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-accent/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-secondary/5 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

        {/* LEFT-SIDE ILLUSTRATION (Desktop only) */}
        <div
          aria-hidden="true"
          className="hidden lg:block absolute top-0 left-0 h-full w-[35%] pointer-events-none"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#FDF8F0] via-[#FDF8F0]/60 to-transparent z-10" />
          
          {/* <motion.img
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            src={COMMITMENT_ILLUSTRATION}
            alt=""
            className="w-full h-full object-contain opacity-50"
          />
           */}
          <Leaf className="absolute top-1/4 left-8 w-16 rotate-[-15deg] opacity-40 z-20" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-20 items-center">

            {/* Text Content */}
            <div className="min-w-0 order-2 lg:order-1 lg:pl-8">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-secondary text-xs tracking-[0.3em] uppercase font-semibold mb-3"
              >
                About Us
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="mb-6"
              >
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4 leading-tight wrap-break-word">


                  {c.title}
                  <br />
                  <span className="italic font-serif text-secondary">{c.highlight_text}</span>
                </h2>
                <span className="block h-1 w-14 bg-accent rounded-full mt-4" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="text-base lg:text-lg text-primary/70 font-light leading-relaxed mb-8 ql-content wrap-break-word"
                dangerouslySetInnerHTML={{ __html: c.description }}
              />
            </div>

            {/* RIGHT: Circular Images Composition (Desktop) */}
            <div className="order-1 lg:order-2 relative hidden lg:flex justify-center items-center min-h-175">
              <div className="absolute w-150 h-150 border border-accent/20 rounded-full animate-[spin_60s_linear_infinite]" />
              <div className="absolute w-120 h-120 border border-dashed border-accent/30 rounded-full" />

              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="relative w-85 h-85 rounded-full overflow-hidden shadow-2xl border-8 border-white z-10"
              >
                <Image src={images[0].image} fill className="object-cover" alt={images[0].alt ?? 'Main Ambiance'} priority />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="absolute top-8 right-8 w-54 h-44 rounded-full overflow-hidden shadow-xl border-4 border-white z-30"
              >
                <Image src={images[1].image} fill className="object-cover" alt={images[1].alt ?? 'Gallery 1'} />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: -30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.5 }}
                className="absolute bottom-8 left-8 w-46 h-36 rounded-full overflow-hidden shadow-xl border-4 border-white z-30"
              >
                <Image src={images[2].image} fill className="object-cover" alt={images[2].alt ?? 'Gallery 2'} />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: -40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.7 }}
                className="absolute top-1/2 -translate-y-1/2 -left-6 w-28 h-38 rounded-full overflow-hidden shadow-lg border-4 border-white z-10"
              >
                <Image src={images[3].image} fill className="object-cover" alt={images[3].alt ?? 'Gallery 3'} />
              </motion.div>

              <Leaf className="absolute -top-4 right-16 w-34 rotate-15 z-20" />

              <span className="absolute top-[18%] right-[6%] w-2 h-2 rounded-full bg-accent" />
              <span className="absolute bottom-[14%] left-[30%] w-2 h-2 rounded-full bg-accent" />
            </div>
          </div>

          {/* Mobile / tablet: horizontal image scroll */}
          <div className="lg:hidden mt-4 mb-10">
            <div className="relative flex justify-end pr-4 -mb-2">
              <Leaf className="w-30 sm:w-24 lg:w-30 rotate-10" />
            </div>
            <div className="flex gap-6 px-1 overflow-x-auto scrollbar-hide pb-4">
              {images.map((img, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  className="relative shrink-0 w-56 h-46 sm:w-44 sm:h-44 rounded-full overflow-hidden border-4 border-white shadow-xl"
                >
                  <Image src={img.image} fill className="object-cover" alt={img.alt ?? 'Gallery'} />
                </motion.div>
              ))}
            </div>
          </div>

          {/* Experience box + quote */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="min-w-0 bg-white rounded-2xl border border-primary/10 p-6 lg:p-7"
            >
              <p className="text-secondary text-xs tracking-[0.3em] uppercase mb-5 font-semibold">
                {c.experience_title}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                {c.experience_points.map((item, i) => {
                  const Icon = experienceIcons[i % experienceIcons.length];
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -15 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.5, delay: i * 0.1 }}
                      className="min-w-0 flex items-start gap-3 group"
                    >
                      <div className="shrink-0 w-10 h-10 rounded-full bg-[#FFF4DC] border border-accent/30 flex items-center justify-center group-hover:bg-accent group-hover:border-accent transition-all duration-300">
                        <Icon className="w-4 h-4 text-secondary group-hover:text-white transition-colors" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-secondary text-xs font-bold block mb-0.5">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <p className="text-primary/75 text-sm leading-relaxed wrap-break-word">
                          {item}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.45 }}
              className="min-w-0 bg-primary rounded-2xl p-6 lg:p-7 flex flex-col justify-center"
            >
              <Quote className="w-6 h-6 text-accent mb-3 shrink-0" />
              <div
                className="min-w-0 text-white/85 text-sm sm:text-base font-light leading-relaxed ql-content wrap-break-word [&_em]:text-accent [&_em]:not-italic [&_em]:font-medium"
                dangerouslySetInnerHTML={{ __html: c.bottom_text }}
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============ WHY CHOOSE US ============ */}
      <section className="relative overflow-hidden py-16 lg:py-20 bg-[#FDF8F0]">
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">

          {/* Header */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 mb-14 lg:mb-16 items-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="order-first lg:order-2 relative aspect-16/10 lg:aspect-4/3 w-full max-w-sm mx-auto lg:max-w-none rounded-3xl overflow-hidden"
            >
              <Image
                src={STORE_IMAGE}
                alt="Illustration of a small restaurant storefront"
                 width={200}
            height={200}
                className="object-contain lg:object-cover"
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
                className="text-4xl sm:text-5xl font-bold text-primary tracking-tight leading-tight wrap-break-word mb-4"
              >
                {w.title}
              </motion.h2>
              <span className="block h-1 w-14 bg-accent rounded-full mb-5" />

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="text-base text-primary/70 font-light leading-relaxed ql-content wrap-break-word"
                dangerouslySetInnerHTML={{ __html: w.description }}
              />
            </div>
          </div>

          {/* Benefits Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {w.benefits.map((benefit, index) => {
              const isGlobe = benefit.icon === 'globe';
              const Icon = iconMap[benefit.icon] ?? Star;
              
              return (
                <motion.div
                  key={benefit.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="group relative p-5 lg:p-6 bg-white rounded-2xl border border-primary/5 hover:border-accent/50 hover:shadow-2xl hover:shadow-accent/10 transition-all duration-500 overflow-hidden"
                >
                  <div className="relative z-10">
                    {/* Icon */}
                    <div className="w-12 h-12 rounded-full bg-[#FFF4DC] border border-accent/30 flex items-center justify-center mb-5 overflow-hidden group-hover:bg-secondary group-hover:border-secondary transition-all duration-300 group-hover:scale-110">
                      <Icon className="w-6 h-6 text-secondary group-hover:text-white transition-colors duration-300" />
                    </div>

                    {/* Text */}
                    <p className="text-primary font-light text-base lg:text-lg leading-relaxed break-words">
                      {benefit.text}
                    </p>

                    {/* Static Image below text */}
                    <div className="mt-6 flex justify-center">
                      <Image
                        src={BENEFIT_IMAGES[index] || '/placeholder.png'}
                        alt="why_yummy_nepal"
                         width={200}
            height={200}
                        aria-hidden="true"
                        className="w-full max-w-[180px] h-auto object-contain opacity-80 group-hover:opacity-100 transition-opacity duration-300"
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
            className="relative mt-10 lg:mt-14 flex items-center gap-5 bg-white rounded-2xl border border-primary/10 px-6 py-6 lg:px-10 lg:py-8 overflow-hidden"
          >
            <div className="shrink-0 w-11 h-11 rounded-full bg-secondary flex items-center justify-center z-10">
              <Heart className="w-5 h-5 text-white" fill="white" />
            </div>
            <div
              className="min-w-0 z-10 text-sm sm:text-base font-light text-primary/70 leading-relaxed ql-content break-words [&_em]:text-secondary [&_em]:italic [&_em]:font-medium"
              dangerouslySetInnerHTML={{ __html: w.bottom_text }}
            />
            <Leaf className="absolute -right-2 -bottom-3 w-14 sm:w-16 rotate-[-10deg] opacity-30" />
          </motion.div>
        </div>
      </section>
    </>
  );
}