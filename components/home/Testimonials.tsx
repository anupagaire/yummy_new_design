"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { Star, Heart, BarChart3, Users, ShieldCheck, Quote } from "lucide-react";
import { motion } from "framer-motion";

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
  { icon: Heart, title: "Trusted by 120+", subtitle: "Restaurants across Nepal" },
  { icon: BarChart3, title: "Smarter operations", subtitle: "Save time, reduce errors" },
  { icon: Users, title: "Happy customers", subtitle: "Better experience every time" },
  { icon: ShieldCheck, title: "Secure and reliable", subtitle: "Your data is always safe" },
];

// SSR-safe HTML strip
const stripHtml = (html: string) => (html ? html.replace(/<[^>]*>/g, "").trim() : "");

const Testimonials = ({ data }: Props) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (!data) return null;

  const section = data.testimonials_section || data;
  const title = section.title || "Loved by restaurants";
  const badge = section.badge || "Guest stories";
  const description =
    section.subtitle ||
    section.description ||
    "Join hundreds of restaurants across Nepal already using our platform to take orders, manage menus, and connect with customers — all from one simple dashboard.";

  let restaurants: Restaurant[] = section.restaurants || section.testimonials || [];

  if (data.testimonial && Array.isArray(data.testimonial) && restaurants.length > 0) {
    restaurants = restaurants.map((r: Restaurant, i: number) => ({
      ...r,
      image: data.testimonial[i] || r.image || "/placeholder.png",
    }));
  }

  const avatarPreview = restaurants.slice(0, 4);
  const avgRating = restaurants.length
    ? restaurants.reduce((sum, r) => sum + (r.rating || 5), 0) / restaurants.length
    : 5;

  // Split into two columns for the marquee; pad so each column feels full
  let pool = [...restaurants];
  while (pool.length > 0 && pool.length < 6) pool = [...pool, ...restaurants];
  const colA = pool.filter((_, i) => i % 2 === 0);
  const colB = pool.filter((_, i) => i % 2 === 1);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const cardWidth = first ? first.offsetWidth + 12 : el.clientWidth;
    setActiveIndex(Math.round(el.scrollLeft / cardWidth));
  };

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - 16, behavior: "smooth" });
    setActiveIndex(index);
  };

  return (
    <section className="relative bg-[#FDF8F0] overflow-hidden py-4 ">
      {/* ── Background layers ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 w-[420px] h-[420px] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(234,179,8,0.12) 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-32 w-[480px] h-[480px] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(220,38,38,0.08) 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: "radial-gradient(circle, rgba(180,130,40,0.2) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 70% 60% at 30% 40%, black 10%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 30% 40%, black 10%, transparent 100%)",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-14 items-center">
          {/* ── LEFT: heading ── */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            <span className="inline-flex items-center gap-1.5 bg-red-50 text-red-600 border border-red-100 text-xs font-medium px-3 py-1 rounded-full mb-5">
              <Star size={12} className="fill-red-500 text-red-500" />
              {badge}
            </span>

            <h2 className="font-primary text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.1] text-gray-900 mb-4 break-words">
              {title}
            </h2>

            <div
              className="text-sm sm:text-base font-light leading-relaxed text-neutral-500 mb-8 max-w-md break-words"
              dangerouslySetInnerHTML={{ __html: description }}
            />

            {/* Rating summary card */}
            <div className="inline-flex items-center gap-4 rounded-2xl bg-white/80 backdrop-blur border border-black/5 shadow-sm px-4 py-3">
              <div className="flex -space-x-3">
                {avatarPreview.map((r, i) => (
                  <div key={r.id ?? i} className="relative w-10 h-10 rounded-full ring-2 ring-white overflow-hidden">
                    <Image src={r.image || "/placeholder.png"} alt={r.name || "Guest"} fill className="object-cover" />
                  </div>
                ))}
                <div className="w-10 h-10 rounded-full ring-2 ring-white bg-gray-900 text-white flex items-center justify-center text-[10px] font-medium">
                  120+
                </div>
              </div>
              <div className="h-8 w-px bg-black/10" />
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-lg font-bold text-gray-900">{avgRating.toFixed(1)}</span>
                  <div className="flex">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={12} className="text-amber-400 fill-amber-400" />
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-neutral-500 leading-tight">from happy partners</p>
              </div>
            </div>
          </motion.div>

          {/* ── RIGHT: cards ── */}
          <div className="min-w-0">
            {restaurants.length > 0 ? (
              <>
                {/* Desktop / tablet: two vertical marquee columns */}
                <div
                  className="hidden sm:grid grid-cols-2 gap-4 h-[520px] overflow-hidden group/marquee"
                  style={{
                    maskImage: "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
                    WebkitMaskImage: "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
                  }}
                >
                  <MarqueeColumn items={colA} duration={32} />
                  <MarqueeColumn items={colB.length ? colB : colA} duration={40} reverse />
                </div>

                {/* Mobile: swipe carousel */}
                <div className="sm:hidden">
                  <div
                    ref={scrollerRef}
                    onScroll={handleScroll}
                    className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4"
                    style={{ scrollbarWidth: "none" }}
                  >
                    {restaurants.map((item, index) => (
                      <div key={item.id ?? index} className="snap-start shrink-0 w-[85%]">
                        <TestimonialCard item={item} />
                      </div>
                    ))}
                  </div>

                  {restaurants.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 mt-4">
                      {restaurants.map((_, i) => (
                        <button
                          key={i}
                          aria-label={`Go to testimonial ${i + 1}`}
                          onClick={() => scrollToIndex(i)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            i === activeIndex ? "w-6 bg-red-500" : "w-1.5 bg-black/15"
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
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mt-12 sm:mt-16 grid grid-cols-2 md:grid-cols-4 rounded-3xl bg-white/70 backdrop-blur border border-black/5 shadow-sm overflow-hidden"
        >
          {trustStats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div
                key={i}
                className={`group flex items-center gap-3 p-4 sm:p-5 min-w-0 transition-colors hover:bg-red-50/50
                  ${i % 2 === 0 ? "border-r border-black/5" : "md:border-r md:border-black/5"}
                  ${i < 2 ? "border-b md:border-b-0 border-black/5" : ""}
                  ${i === 3 ? "md:border-r-0" : ""}`}
              >
                <div className="shrink-0 w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-gray-900 leading-tight break-words">{stat.title}</p>
                  <p className="text-[10px] sm:text-xs text-neutral-500 mt-0.5 leading-snug break-words">{stat.subtitle}</p>
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>

      <style>{`
        @keyframes marqueeUp { from { transform: translateY(0); } to { transform: translateY(-50%); } }
        @keyframes marqueeDown { from { transform: translateY(-50%); } to { transform: translateY(0); } }
        .group\\/marquee:hover .marquee-track { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .marquee-track { animation: none !important; } }
      `}</style>
    </section>
  );
};

function MarqueeColumn({
  items,
  duration,
  reverse = false,
}: {
  items: Restaurant[];
  duration: number;
  reverse?: boolean;
}) {
  // Duplicate list so the -50% loop is seamless
  const loop = [...items, ...items];
  return (
    <div className="relative min-w-0">
      <div
        className="marquee-track flex flex-col gap-4"
        style={{ animation: `${reverse ? "marqueeDown" : "marqueeUp"} ${duration}s linear infinite` }}
      >
        {loop.map((item, i) => (
          <TestimonialCard key={`${item.id ?? "t"}-${i}`} item={item} />
        ))}
      </div>
    </div>
  );
}

function TestimonialCard({ item }: { item: Restaurant }) {
  const text = stripHtml(item.description || "");
  const rating = Math.round(item.rating || 5);

  return (
    <div className="group relative rounded-2xl bg-white border border-black/5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] p-5 sm:p-6 transition-all duration-300 hover:shadow-[0_12px_32px_rgba(220,38,38,0.1)] hover:border-red-100 hover:-translate-y-1 min-w-0">
      {/* Quote icon */}
      <div className="absolute -top-3 right-5 w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md shadow-red-500/30 transition-transform duration-300 group-hover:rotate-12">
        <Quote size={14} className="fill-white" />
      </div>

      {/* Stars */}
      <div className="flex items-center gap-0.5 mb-3">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={13}
            className={i < rating ? "text-amber-400 fill-amber-400" : "text-black/10"}
          />
        ))}
      </div>

      {/* Text */}
      <p className="text-sm leading-relaxed text-neutral-700 mb-5 line-clamp-5 break-words">
        {text}
      </p>

      {/* Author */}
      <div className="flex items-center gap-3 pt-4 border-t border-dashed border-black/10 min-w-0">
        <div className="relative w-10 h-10 shrink-0 rounded-full overflow-hidden ring-2 ring-red-100 group-hover:ring-red-300 transition-all">
          <Image src={item.image || "/placeholder.png"} alt={item.name || "Guest"} fill className="object-cover" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 leading-tight truncate">{item.name || "Happy guest"}</p>
          {item.status && <p className="text-xs text-neutral-500 mt-0.5 truncate">{item.status}</p>}
        </div>
      </div>
    </div>
  );
}

export default Testimonials;