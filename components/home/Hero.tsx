"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

const POPULAR_SEARCHES = ["Momo", "Chowmein", "Pasta", "Coffee", "Newari Khaja", "Pizza"];

const STATS = [
  { label: "Venues", value: "500+", icon: "🏮" },
  { label: "Happy Diners", value: "12K+", icon: "👥" },
  { label: "Cuisines", value: "75+", icon: "🍲" },
  { label: "Avg Ratings", value: "4.9★", icon: "⭐" },
];

const TRUST_BADGES = [
  { title: "Authentic Local Flavors", sub: "Curated with Love", icon: "🍃" },
  { title: "Verified Restaurants", sub: "Quality You Can Trust", icon: "✅" },
  { title: "Secure Payments", sub: "Safe & Hassle-free", icon: "💳" },
  { title: "24/7 Customer Support", sub: "We're Always Here", icon: "🎧" },
];

function formatCity(city: string) {
  return city.charAt(0).toUpperCase() + city.slice(1).toLowerCase();
}



export default function HeroSection() {
  // ── search state (UNCHANGED logic — still drives /menusearch?q=) ──
  const [query, setQuery] = useState("");
  // Optional, purely additive — only appended to the URL if the user fills it in,
  // so your existing /menusearch?q= handling keeps working exactly as before.
  const [location, setLocation] = useState("");

  const [entered, setEntered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setEntered(true), 80);
    return () => clearTimeout(t);
  }, []);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    const city = location.trim();

    if (!q && !city) return; // दुबै खाली भए केही नगर्ने

    if (q) {
      const params = new URLSearchParams({ q });
      if (city) params.set("city", formatCity(city));
      window.location.href = `/menusearch?${params.toString()}`;
    } else {
      // dish छैन, location मात्र — restaurant listing मा city filter सहित जाने
      window.location.href = `/restaurants?city=${encodeURIComponent(formatCity(city))}`;
    }
  };

  return (
    <section className="relative min-h-screen overflow-x-hidden flex flex-col font-sans">
      {/* ── Background image ── */}
      <div className="absolute inset-0 z-0">
        <Image
  src="/homebg.jpeg"
   width={200}
            height={200}
  alt="Best Restaurants in Nepal"
  className="absolute inset-0 w-full h-full object-cover object-[center_60%]"
/>
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/55 to-black/80" />
        <div
          className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
            backgroundSize: "180px",
          }}
        />
      </div>

    
      <div className="relative z-10 flex-1 flex flex-col items-center lg:items-start justify-center text-center lg:text-left px-5 sm:px-8 lg:px-16 pb-10 py-20">
        <div className="w-full max-w-3xl lg:max-w-2xl mx-auto lg:mx-0 flex flex-col items-center lg:items-start">
          {/* Eyebrow / badge */}
          <p
            className={`inline-flex items-center gap-2 text-xs font-medium tracking-wide uppercase text-white bg-secondary rounded-full px-4 py-1.5 mb-6 transition-all duration-700 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <span aria-hidden>🍴</span> Taste the Tradition
          </p>

          {/* Headline */}
          <h1
            className={`font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[0.95] text-[#F2E8D5] transition-all duration-700 delay-100 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            Nepal&apos;s Culinary  <span className="text-accent italic font-light"> <br /> Heritage </span>
           
           Delivered
          </h1>

          {/* Subtext */}
          <p
            className={`mt-5 max-w-xl text-sm sm:text-base font-light text-[#F2E8D5]/75 leading-relaxed transition-all duration-700 delay-150 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            From the misty mountains to the vibrant streets of Kathmandu, explore
            authentic flavors, heritage venues, and the warm hospitality of the
            Himalayas.
          </p>

          {/* ── Search card ── */}
          <div
            className={`w-full max-w-xl mt-8 transition-all duration-700 delay-200 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <form
              onSubmit={handleSearch}
              className="w-full bg-[#F2E8D5] rounded-2xl shadow-xl p-2 flex flex-col sm:flex-row gap-2"
            >
              <div className="flex items-center gap-3 flex-1 px-4 py-3 border-b sm:border-b-0 sm:border-r border-[#1A0D06]/10">
                <span className="text-[#1A0D06]/50" aria-hidden>🔍</span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cuisine or Restaurant"
                  className="w-full bg-transparent outline-none text-sm text-[#1A0D06] placeholder:text-[#1A0D06]/40"
                />
              </div>

              <div className="flex items-center gap-2 flex-1 px-1 py-3">
                <span className="text-primary" aria-hidden>📍</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Location in Nepal"
                  className="w-full bg-transparent outline-none text-sm text-[#1A0D06] placeholder:text-[#1A0D06]/40"
                />
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-2 bg-secondary hover:bg-[#c9303c] text-white text-sm font-semibold px-6 py-3 rounded-xl transition-colors whitespace-nowrap"
              >
                Search <span aria-hidden>→</span>
              </button>
            </form>

            {/* Popular search pills */}
            <div className="flex flex-wrap justify-center lg:justify-start gap-2 mt-4">
              {POPULAR_SEARCHES.map((tag) => (
                <button
                  key={tag}
                  onClick={() => {
                    setQuery(tag);
                    window.location.href = `/menusearch?q=${encodeURIComponent(tag)}`;
                  }}
                  className="text-xs tracking-wide text-[#F2E8D5]/70 border border-[#F2E8D5]/20 rounded px-3 py-1.5 hover:text-accent hover:border-accent/50 hover:bg-accent/5 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* ── Stats row ── */}
          <div
            className={`flex flex-wrap items-center justify-center lg:justify-start gap-x-8 gap-y-4 mt-10 transition-all duration-700 delay-300 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            {STATS.map((s) => (
              <div key={s.label} className="flex items-center gap-2 text-[#F2E8D5]">
                <span className="text-lg" aria-hidden>{s.icon}</span>
                <div className="text-left leading-tight">
                  <div className="text-sm sm:text-base font-semibold">{s.value}</div>
                  <div className="text-[10px] sm:text-xs text-[#F2E8D5]/60">{s.label}</div>
                </div>
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div
            className={`flex flex-wrap items-center justify-center lg:justify-start gap-4 mt-8 transition-all duration-700 delay-500 ${
              entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-2 bg-secondary hover:bg-[#c9303c] text-white text-xs font-medium tracking-[0.2em] uppercase px-8 py-4 rounded transition-colors"
            >
              Browse Restaurants <span aria-hidden>→</span>
            </Link>
            <Link
              href="/menusearch"
              className="inline-flex items-center gap-2 border border-[#F2E8D5]/30 hover:border-[#F2E8D5]/60 hover:bg-[#F2E8D5]/5 text-[#F2E8D5] text-xs font-medium tracking-[0.2em] uppercase px-8 py-4 rounded transition-colors"
            >
              Compare Menus
            </Link>
          </div>
        </div>
      </div>

      {/* ── Trust badges strip ── */}
      <div className="relative z-10 hidden md:flex items-center justify-center gap-10 bg-black/30 backdrop-blur-sm py-4 px-1">
        {TRUST_BADGES.map((b) => (
          <div key={b.title} className="flex items-center gap-8 text-[#F2E8D5]">
            <span className="text-base" aria-hidden>{b.icon}</span>
            <div className="text-left leading-tight">
              <div className="text-xs font-medium">{b.title}</div>
              <div className="text-sm text-[#F2E8D5]/55">{b.sub}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}