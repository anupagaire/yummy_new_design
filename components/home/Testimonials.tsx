"use client";

import React, { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { Star, Heart, BarChart3, Users, ShieldCheck } from "lucide-react";
import { motion, Variants } from "framer-motion";

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.25, 0.1, 0.25, 1] },
  },
};

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};

interface Restaurant {
  id: number;
  name: string;
  description: string;
  image: string;
  rating: number;
  status: string;
}

interface Props {
  data: any;
}

const trustStats = [
  {
    icon: Heart,
    title: "Trusted by 120+",
    subtitle: "Restaurants across Nepal",
  },
  {
    icon: BarChart3,
    title: "Smarter Operations",
    subtitle: "Save time & reduce errors",
  },
  {
    icon: Users,
    title: "Happy Customers",
    subtitle: "Better experience every time",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Reliable",
    subtitle: "Your data is always safe",
  },
];

// ✅ Helper function that doesn't use document (safe for SSR)
const stripHtml = (html: string) => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').trim();
};

const Testimonials = ({ data }: Props) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (!data) return null;

  const section = data.testimonials_section || data;
  const title = section.title || "Testimonials";
  const badge = section.badge || "Guest Stories";
  const description =
    section.subtitle ||
    section.description ||
    "Join hundreds of restaurants across Nepal already using our platform to take orders, manage menus, and connect with customers — all from one simple dashboard.";

  let restaurants: Restaurant[] = section.restaurants || section.testimonials || [];

  if (data.testimonial && Array.isArray(data.testimonial) && restaurants.length > 0) {
    restaurants = restaurants.map((restaurant: Restaurant, index: number) => ({
      ...restaurant,
      image: data.testimonial[index] || restaurant.image || "/placeholder.png",
    }));
  }

  const avatarPreview = restaurants.slice(0, 3);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild
      ? (el.firstElementChild as HTMLElement).offsetWidth + 16
      : el.clientWidth;
    const index = Math.round(el.scrollLeft / cardWidth);
    setActiveIndex(index);
  };

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.children[index] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({ left: card.offsetLeft - 24, behavior: "smooth" });
    }
    setActiveIndex(index);
  };

  return (
    <section className="relative bg-[#FDF8F0] py-4 sm:py-6 md:py-2 overflow-hidden">
      {/* Giant ghost quote mark watermark */}
      <div
        aria-hidden="true"
        className="absolute -top-8 -left-4 text-[28vw] font-primary leading-none select-none pointer-events-none"
        style={{ color: "rgba(0,0,0,0.04)", fontFamily: "Georgia, serif", lineHeight: 1 }}
      >
        &quot;
      </div>
      <div
        aria-hidden="true"
        className="absolute -bottom-8 -right-4 text-[28vw] font-primary leading-none select-none pointer-events-none rotate-180"
        style={{ color: "rgba(0,0,0,0.04)", fontFamily: "Georgia, serif", lineHeight: 1 }}
      >
        &quot;
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] xl:grid-cols-[340px_1fr] gap-6 sm:gap-8 lg:gap-12 xl:gap-16 items-start">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative lg:sticky lg:top-24"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/10 text-black text-[10px] sm:text-xs font-medium tracking-wide px-3 sm:px-4 py-1 sm:py-1.5 mb-4 sm:mb-6">
              <Star size={10} className="sm:w-[12px] sm:h-[12px] fill-black" />
              {badge}
            </span>

            <h2 className="font-primary text-2xl sm:text-4xl lg:text-5xl leading-[1.05] mb-3 sm:mb-4 text-black break-words">
              {title}
            </h2>

            <div className="w-10 sm:w-14 h-0.5 bg-black/20 mb-4 sm:mb-6" />

            <div 
              className="text-xs sm:text-sm lg:text-base font-light leading-relaxed text-black/60 mb-6 sm:mb-8 max-w-sm prose prose-sm break-words"
              dangerouslySetInnerHTML={{ __html: description }}
            />

            {/* Avatar stack */}
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex -space-x-2 sm:-space-x-3">
                {avatarPreview.map((r, i) => (
                  <div
                    key={r.id ?? i}
                    className="relative w-8 h-8 sm:w-10 sm:h-11 rounded-full ring-2 ring-white overflow-hidden"
                  >
                    <Image
                      src={r.image || "/placeholder.png"}
                      alt={r.name || "Guest"}
                      fill
                      className="object-cover"
                    />
                  </div>
                ))}
                <div className="w-8 h-8 sm:w-10 sm:h-11 rounded-full ring-2 ring-white bg-black text-white flex items-center justify-center text-[8px] sm:text-xs font-medium">
                  120+
                </div>
              </div>
              <span className="text-[10px] sm:text-sm font-light leading-tight text-black/70 break-words">
                Happy
                <br />
                Partners
              </span>
            </div>

            {/* Decorative dot grid */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute -bottom-16 -left-2 w-32 h-24 opacity-40"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(0,0,0,0.15) 1.5px, transparent 1.5px)",
                backgroundSize: "14px 14px",
              }}
            />
          </motion.div>

          {/* ── RIGHT: CARDS ── */}
          <div className="min-w-0">
            {restaurants.length > 0 ? (
              <>
                {/* Desktop / tablet grid */}
                <motion.div
                  variants={containerVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5"
                >
                  {restaurants.map((item, index) => (
                    <TestimonialCard key={item.id ?? index} item={item} index={index} />
                  ))}
                </motion.div>

                {/* Mobile carousel */}
                <div className="sm:hidden">
                  <div
                    ref={scrollerRef}
                    onScroll={handleScroll}
                    className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 no-scrollbar"
                    style={{ scrollbarWidth: "none" }}
                  >
                    {restaurants.map((item, index) => (
                      <div key={item.id ?? index} className="snap-start shrink-0 w-[85%]">
                        <TestimonialCard item={item} index={index} />
                      </div>
                    ))}
                  </div>

                  {/* Dot pagination */}
                  {restaurants.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-4 sm:mt-5">
                      {restaurants.map((_, i) => (
                        <button
                          key={i}
                          aria-label={`Go to testimonial ${i + 1}`}
                          onClick={() => scrollToIndex(i)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            i === activeIndex ? "w-5 sm:w-6 bg-black" : "w-1.5 bg-black/15"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-10 font-light text-black/50">No testimonials available</div>
            )}
          </div>
        </div>

        {/* ── TRUST BAR ── */}
        <div className="mt-8 sm:mt-14 md:mt-20 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-5 rounded-[1.5rem] border border-black/5 bg-black/[0.02] p-3 sm:p-5 md:p-6">
          {trustStats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div key={i} className="flex items-start gap-2 sm:gap-3 min-w-0">
                <div className="shrink-0 w-7 h-7 sm:w-8 sm:h-9 rounded-full bg-black/10 text-black flex items-center justify-center">
                  <Icon size={13} className="sm:w-[16px] sm:h-[16px]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-sm font-medium leading-tight text-black break-words">
                    {stat.title}
                  </p>
                  <p className="text-[9px] sm:text-xs font-light text-black/50 mt-0.5 leading-snug break-words">
                    {stat.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

function TestimonialCard({ item, index }: { item: Restaurant; index: number }) {
  const cleanDescription = stripHtml(item.description || '');
  
  return (
    <motion.div
      variants={cardVariants}
      className="group relative flex flex-col h-full rounded-[1.5rem] sm:rounded-[1.75rem] border border-black/5 bg-black/[0.02] hover:bg-black/[0.05] hover:border-black/20 transition-all duration-500 overflow-hidden p-5 sm:p-8 min-w-0"
    >
      {/* Decorative index number */}
      <span
        aria-hidden="true"
        className="absolute top-4 sm:top-6 right-5 sm:right-8 text-4xl sm:text-6xl font-primary leading-none text-black/[0.04] group-hover:text-black/10 transition-colors duration-500 select-none"
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      {/* Open quote */}
      <div className="mb-3 sm:mb-5">
        <span className="text-3xl sm:text-5xl leading-none font-serif text-black/20" aria-hidden="true">
          &quot;
        </span>
      </div>

      {/* Description - with break-words */}
      <div 
        className="text-sm sm:text-base font-light leading-relaxed italic flex-1 mb-6 sm:mb-8 prose prose-sm max-w-none break-words"
        style={{ 
          display: '-webkit-box',
          WebkitLineClamp: 5,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden'
        }}
      >
        <div 
          dangerouslySetInnerHTML={{ __html: item.description || '' }}
          className="[&>p]:mb-2 [&>p]:last:mb-0 break-words"
        />
      </div>

      {/* Rating */}
      <div className="flex items-center gap-0.5 sm:gap-1 mb-4 sm:mb-6 flex-wrap">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={11}
            className={`sm:w-[13px] sm:h-[13px] ${i < Math.round(item.rating || 5) ? "text-black" : "text-black/15"}`}
            fill={i < Math.round(item.rating || 5) ? "currentColor" : "none"}
          />
        ))}
        <span className="text-[10px] sm:text-xs text-black/30 ml-1.5 sm:ml-2 font-light">
          {(item.rating || 5).toFixed(1)}
        </span>
      </div>

      {/* Thin separator */}
      <div className="w-full h-px bg-black/5 mb-4 sm:mb-6" />

      {/* Author row */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <div className="relative w-9 h-9 sm:w-11 sm:h-11 shrink-0">
          <Image
            src={item.image || "/placeholder.png"}
            alt={item.name || "Guest"}
            fill
            className="rounded-full object-cover ring-1 ring-black/10 group-hover:ring-black/30 transition-all duration-500"
          />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-sm sm:text-base leading-tight text-black break-words">
            {item.name || "Happy Guest"}
          </p>
          {item.status && (
            <p className="text-[8px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.25em] font-light mt-0.5 text-black/50 break-words">
              {item.status}
            </p>
          )}
        </div>
      </div>

      {/* Bottom animated line */}
      <div className="absolute bottom-0 left-0 h-0.5 w-0 group-hover:w-full bg-black/30 transition-all duration-500 ease-out rounded-b-[1.5rem] sm:rounded-b-[1.75rem]" />
    </motion.div>
  );
}

export default Testimonials;