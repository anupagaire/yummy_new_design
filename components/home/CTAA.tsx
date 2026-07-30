"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle,
  ChevronRight,
  Clock,
  Gift,
  Shield,
} from "lucide-react";

interface RestaurantCTAProps {
  slug: string;
}

export default function RestaurantCTA({ slug }: RestaurantCTAProps) {
  return (
    <section className="relative overflow-hidden py-12 sm:py-20">
      {/* Background Gradient */}
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#0B0B0B_0%,#1A120A_25%,#3A2411_55%,#7A552A_80%,#C8914A_100%)]" />

      {/* Glow Effects */}
      <div className="absolute -top-40 -left-32 h-105 w-105 rounded-full bg-[#C8914A]/20 blur-[120px]" />
      <div className="absolute -bottom-40 -right-32 h-95 w-95 rounded-full bg-yellow-400/10 blur-[120px]" />
      <div className="absolute left-1/2 top-1/2 h-162.5 w-162.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/5 blur-[150px]" />

      {/* Decorative Borders - Hidden on mobile */}
      <div className="hidden sm:block absolute top-8 left-8 h-24 w-24 rounded-full border border-white/10" />
      <div className="hidden sm:block absolute bottom-8 right-8 h-40 w-40 rounded-full border border-white/5" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 md:px-12 text-center">
        {/* Badge */}
        <div className="mb-6 sm:mb-8 inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-white/10 px-3 sm:px-5 py-1.5 sm:py-2 backdrop-blur-xl">
          <Gift className="h-3 w-3 sm:h-4 sm:w-4 text-[#C8914A]" />
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white/80">
            Ready To Experience
          </span>
        </div>

        {/* Heading */}
        <h2 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold leading-tight text-white">
          Reserve Your
          <span className="block bg-gradient-to-r from-[#C8914A] via-yellow-300 to-white bg-clip-text text-transparent">
            Perfect Dining Experience
          </span>
        </h2>

        {/* Description */}
        <p className="mx-auto mt-4 sm:mt-6 max-w-2xl text-sm sm:text-base lg:text-lg font-light leading-6 sm:leading-8 text-white/70">
          Whether it&apos;s a romantic dinner, birthday celebration, family gathering
          or corporate event, we&apos;re here to make every moment unforgettable with
          exceptional food and warm hospitality.
        </p>

        {/* Features */}
        <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-6 lg:gap-8">
          <div className="flex items-center gap-1.5 sm:gap-2 text-white/80">
            <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-400" />
            <span className="text-xs sm:text-sm">Instant Booking</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 text-white/80">
            <Award className="h-4 w-4 sm:h-5 sm:w-5 text-[#C8914A]" />
            <span className="text-xs sm:text-sm">Premium Service</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 text-white/80">
            <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-sky-400" />
            <span className="text-xs sm:text-sm">Quick Response</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="mt-8 sm:mt-12 flex flex-wrap justify-center gap-3 sm:gap-5">
          <Link
            href={`/restaurants/${slug}/contact`}
            className="group inline-flex items-center gap-2 sm:gap-3 rounded-full bg-white px-5 sm:px-8 py-3 sm:py-4 text-sm sm:text-base font-semibold text-primary shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:scale-105"
          >
            Get in Touch
            <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>

          <Link
            href={`/restaurants/${slug}`}
            className="group inline-flex items-center gap-2 sm:gap-3 rounded-full border border-white/20 bg-white/5 px-5 sm:px-8 py-3 sm:py-4 text-sm sm:text-base font-medium text-white backdrop-blur-md transition-all duration-300 hover:border-[#C8914A] hover:bg-white/10"
          >
            <Shield className="h-3 w-3 sm:h-4 sm:w-4 text-[#C8914A]" />
            Back to Restaurant
            <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}