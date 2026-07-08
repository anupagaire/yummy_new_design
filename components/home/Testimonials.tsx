"use client";

import React, { useRef, useState } from "react";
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
    <section className="relative bg-[#FDF8F0] text-primary py-16 md:py-24 overflow-hidden">
      {/* Giant ghost quote mark watermark */}
      <div
        aria-hidden="true"
        className="absolute -top-8 -left-4 text-[28vw] font-primary leading-none select-none pointer-events-none"
        style={{ color: "rgba(212,183,143,0.06)", fontFamily: "Georgia, serif", lineHeight: 1 }}
      >
        &quot;
      </div>
      <div
        aria-hidden="true"
        className="absolute -bottom-8 -right-4 text-[28vw] font-primary leading-none select-none pointer-events-none rotate-180"
        style={{ color: "rgba(212,183,143,0.06)", fontFamily: "Georgia, serif", lineHeight: 1 }}
      >
        &quot;
      </div>

      <div className="relative z-10 max-w-screen-xl mx-auto px-6 sm:px-12 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-10 lg:gap-16 items-start">
          {/* ── LEFT: STICKY HEADER ── */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative lg:sticky lg:top-24"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 text-accent text-xs font-medium tracking-wide px-4 py-1.5 mb-6">
              <Star size={12} fill="currentColor" />
              {badge}
            </span>

            <h2 className="font-primary text-4xl sm:text-5xl leading-[1.05] mb-4">
              {title}
            </h2>

            <div className="w-14 h-0.5 bg-accent mb-6" />

            <p className="text-sm sm:text-base font-light leading-relaxed text-primary/60 mb-8 max-w-sm">
              {description}
            </p>

            {/* Avatar stack */}
            <div className="flex items-center gap-3">
              <div className="flex -space-x-3">
                {avatarPreview.map((r, i) => (
                  <div
                    key={r.id ?? i}
                    className="relative w-11 h-11 rounded-full ring-2 ring-[var(--surface,#faf7f0)] overflow-hidden"
                  >
                    <Image
                      src={r.image || "/placeholder.png"}
                      alt={r.name || "Guest"}
                      fill
                      className="object-cover"
                    />
                  </div>
                ))}
                <div className="w-11 h-11 rounded-full ring-2 ring-[var(--surface,#faf7f0)] bg-primary text-white flex items-center justify-center text-xs font-medium">
                  120+
                </div>
              </div>
              <span className="text-sm font-light leading-tight text-primary/70">
                Happy
                <br />
                Partners
              </span>
            </div>

            {/* Decorative dot grid, desktop only */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute -bottom-16 -left-2 w-32 h-24 opacity-40"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(212,183,143,0.7) 1.5px, transparent 1.5px)",
                backgroundSize: "14px 14px",
              }}
            />
          </motion.div>

          {/* ── RIGHT: CARDS ── */}
          <div>
            {restaurants.length > 0 ? (
              <>
                {/* Desktop / tablet grid */}
                <motion.div
                  variants={containerVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-5"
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
                    className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-6 px-6 no-scrollbar"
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
                    <div className="flex items-center justify-center gap-2 mt-5">
                      {restaurants.map((_, i) => (
                        <button
                          key={i}
                          aria-label={`Go to testimonial ${i + 1}`}
                          onClick={() => scrollToIndex(i)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            i === activeIndex ? "w-6 bg-accent" : "w-1.5 bg-primary/15"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-10 font-light">No testimonials available</div>
            )}
          </div>
        </div>

        {/* ── TRUST BAR ── */}
        <div className="mt-14 md:mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 rounded-[1.5rem] border border-primary/8 bg-primary/[0.03] p-5 md:p-6">
          {trustStats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div key={i} className="flex items-start gap-3">
                <div className="shrink-0 w-9 h-9 rounded-full bg-accent/15 text-accent flex items-center justify-center">
                  <Icon size={16} />
                </div>
                <div>
                  <p className="text-sm font-medium leading-tight">{stat.title}</p>
                  <p className="text-xs font-light text-primary/50 mt-0.5 leading-snug">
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
  return (
    <motion.div
      variants={cardVariants}
      className="group relative flex flex-col h-full rounded-[1.75rem] border border-primary/8 bg-primary/[0.04] hover:bg-primary/[0.08] hover:border-accent/30 transition-all duration-500 overflow-hidden p-8"
    >
      {/* Decorative index number */}
      <span
        aria-hidden="true"
        className="absolute top-6 right-8 text-6xl font-primary leading-none text-primary/[0.04] group-hover:text-primary/10 transition-colors duration-500 select-none"
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      {/* Open quote */}
      <div className="mb-5">
        <span className="text-5xl leading-none font-serif" aria-hidden="true">
          &quot;
        </span>
      </div>

      {/* Review text */}
      <p className="text-base font-light leading-relaxed italic flex-1 mb-8 line-clamp-5">
        {item.description}
      </p>

      {/* Stars */}
      <div className="flex items-center gap-1 mb-6">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={13}
            fill={i < Math.round(item.rating || 5) ? "currentColor" : "none"}
            className={i < Math.round(item.rating || 5) ? "text-primary" : "text-primary/15"}
          />
        ))}
        <span className="text-xs text-primary/30 ml-2 font-light">
          {(item.rating || 5).toFixed(1)}
        </span>
      </div>

      {/* Thin separator */}
      <div className="w-full h-px bg-primary/8 mb-6" />

      {/* Author row */}
      <div className="flex items-center gap-4">
        <div className="relative w-11 h-11 shrink-0">
          <Image
            src={item.image || "/placeholder.png"}
            alt={item.name || "Guest"}
            fill
            className="rounded-full object-cover ring-1 ring-accent/30 group-hover:ring-accent/60 transition-all duration-500"
          />
        </div>
        <div>
          <p className="font-medium text-base leading-tight">{item.name || "Happy Guest"}</p>
          {item.status && (
            <p className="text-[10px] uppercase tracking-[0.25em] font-light mt-0.5">
              {item.status}
            </p>
          )}
        </div>
      </div>

      {/* Bottom animated gold line */}
      <div className="absolute bottom-0 left-0 h-0.5 w-0 group-hover:w-full bg-accent/50 transition-all duration-500 ease-out rounded-b-[1.75rem]" />
    </motion.div>
  );
}

export default Testimonials;