"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import SectionHeader from '@/components/layout/SectionHeader';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

const CUISINES = [
  { label: "Momo",     query: "momo",     tagline: "Best Momo in Town",      fallbackImage: "/momo.jpg" },
  { label: "Pizza",    query: "pizza",    tagline: "Best Pizza Near You",    fallbackImage: "/pizza.jpg" },
  { label: "Burger",   query: "burger",   tagline: "Top Burgers Ranked",     fallbackImage: "/burger.jpg" },
  { label: "Ice-cream", query: "icecream", tagline: "Best Ice-Cream Spots",    fallbackImage: "/icecream.jpg" },
  { label: "Coffee",   query: "coffee",   tagline: "Best Coffee Near You",   fallbackImage: "/coffeee.jpg" },
  { label: "Sekuwa",   query: "sekuwa",   tagline: "Top Sekuwa Places",      fallbackImage: "/sekuwa.jpg" },
];

interface TopItem {
  id: number;
  name: string;
  price: number;
  rating: number;
  ratingCount: number;
  restaurantName: string;
  restaurantCity: string;
  photo: string | null;
  restaurantSlug: string;
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const base = BASE_URL?.endsWith("/") ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function fetchTopForCuisine(query: string): Promise<TopItem | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/menu/search/?search=${encodeURIComponent(query)}&page_size=50`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();

    const menus = (data.results ?? []).filter(
      (m: any) =>
        m.status &&
        m.name.toLowerCase().includes(query.toLowerCase()) &&
        parseFloat(m.rating_average) > 0
    );
    if (!menus.length) return null;

    const top = menus.sort(
      (a: any, b: any) => parseFloat(b.rating_average) - parseFloat(a.rating_average)
    )[0];

    let restaurantName = `Restaurant #${top.restaurant}`;
    let restaurantCity = "";
    let restaurantSlug = "";
    let coverPhoto: string | null = null;

    try {
      const rRes = await fetch(`${BASE_URL}/api/v1/restaurant/${top.restaurant}/`, {
        cache: "no-store",
      });
      if (rRes.ok) {
        const rData = await rRes.json();
        restaurantName = rData.name ?? restaurantName;
        restaurantCity = rData.city ?? "";
        restaurantSlug = toSlug(rData.name ?? "");
        coverPhoto = resolvePhoto(rData.cover_photo?.photo_url);
      }
    } catch {}

    const menuPhoto = resolvePhoto(top.photos?.[0]?.photo_url);

    return {
      id: top.id,
      name: top.name,
      price: parseFloat(top.price) || 0,
      rating: parseFloat(top.rating_average) || 0,
      ratingCount: top.rating_count ?? 0,
      restaurantName,
      restaurantCity,
      photo: menuPhoto ?? coverPhoto,
      restaurantSlug,
    };
  } catch {
    return null;
  }
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <span
          key={s}
          className="text-xs"
          style={{ 
            color: "#FFB703", 
            opacity: s <= Math.round(rating) ? 1 : 0.2 
          }}
        >
          ★
        </span>
      ))}
    </span>
  );
}

// ── Skeleton Card ─────────────────────────────────────────────
function SkeletonCuisineCard() {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#0D1B2A]/5 bg-white shadow-sm animate-pulse">
      <div className="relative h-36 w-full bg-[#0D1B2A]/5" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="h-3 w-2/3 bg-[#FFB703]/20 rounded-full" />
        <div className="h-4 w-full bg-[#0D1B2A]/10 rounded-full" />
        <div className="h-3 w-4/5 bg-[#0D1B2A]/10 rounded-full" />
        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex gap-1">
            <div className="w-3 h-3 rounded-full bg-[#FFB703]/30" />
            <div className="w-10 h-3 bg-[#0D1B2A]/10 rounded-full" />
          </div>
          <div className="w-12 h-3 bg-[#E63946]/20 rounded-full" />
        </div>
      </div>
      <div className="border-t border-[#0D1B2A]/5 px-4 py-2.5 flex items-center justify-between bg-[#0D1B2A]/[0.02]">
        <div className="w-16 h-3 bg-[#E63946]/20 rounded-full" />
        <div className="w-4 h-3 bg-[#E63946]/20 rounded-full" />
      </div>
    </div>
  );
}

function CuisineCard({
  cuisine,
}: {
  cuisine: (typeof CUISINES)[number];
}) {
  const [item, setItem] = useState<TopItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopForCuisine(cuisine.query).then((result) => {
      setItem(result);
      setLoading(false);
    });
  }, [cuisine.query]);

  // Use real image if available, otherwise use fallback
  const displayImage = item?.photo || cuisine.fallbackImage;

  return (
    <Link
      href={`/menusearch?q=${encodeURIComponent(cuisine.query)}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#0D1B2A]/10 bg-white shadow-sm hover:shadow-xl hover:border-[#FFB703]/40 transition-all duration-300 hover:-translate-y-1"
    >
      {/* Top photo area */}
      <div className="relative h-36 w-full overflow-hidden bg-[#0D1B2A]/5">
        {loading ? (
          <div className="h-full w-full bg-[#0D1B2A]/5 animate-pulse" />
        ) : (
          <Image
            src={displayImage}
            alt={item?.name || cuisine.label}
            fill
            className="object-cover group-hover:scale-110 transition-transform duration-500"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        )}

        {/* Overlay gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/20 via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {loading ? (
          <div className="space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded-full bg-[#FFB703]/20" />
            <div className="h-3 w-1/2 animate-pulse rounded-full bg-[#0D1B2A]/10" />
          </div>
        ) : item ? (
          <>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#FFB703]">
              {cuisine.tagline}
            </p>
            <p className="font-semibold text-[#0D1B2A] text-sm leading-tight line-clamp-1 group-hover:text-[#E63946] transition-colors">
              {item.name}
            </p>
            <p className="text-xs text-[#0D1B2A]/60 line-clamp-1 flex items-center gap-1">
              <span className="text-[#E63946]">📍</span> {item.restaurantName}
              {item.restaurantCity ? ` • ${item.restaurantCity}` : ""}
            </p>
            <div className="mt-auto flex items-center justify-between pt-3">
              <div className="flex items-center gap-1.5">
                <Stars rating={item.rating} />
                <span className="text-[10px] text-[#0D1B2A]/70 font-medium">
                  {item.rating.toFixed(1)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#FFB703]">
              {cuisine.tagline}
            </p>
            <p className="text-xs text-[#0D1B2A]/60">Tap to explore {cuisine.label} options</p>
          </>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="border-t border-[#0D1B2A]/5 px-4 py-2.5 flex items-center justify-between bg-[#0D1B2A]/[0.02] group-hover:bg-[#FFB703]/5 transition-colors">
        <span className="text-[11px] font-semibold text-[#E63946]">See all {cuisine.label}</span>
        <span className="text-sm font-bold text-[#E63946] group-hover:translate-x-1 transition-transform inline-block">
          →
        </span>
      </div>
    </Link>
  );
}

export default function TopRatedCuisines() {
  return (
    <section className="px-6 py-16 bg-[#FAF9F6] relative overflow-hidden">
      {/* Background Blobs */}
      <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-[#FFB703]/10 rounded-full blur-[100px]" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-[#E63946]/10 rounded-full blur-[100px]" />
      
      {/* Top gold rule */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FFB703]/40 to-transparent" />

      <div className="max-w-6xl mx-auto relative z-10">
        <SectionHeader
          badge="🏆 Crowd Favourites"
          title="Top Rated"
          highlight="by Cuisine"
          subtitle="The highest-rated dish in each category — based on real reviews."
          linkText="Explore all"
          linkHref="/menusearch"
        />

        {/* Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-10">
          {CUISINES.map((cuisine) => (
            <CuisineCard key={cuisine.query} cuisine={cuisine} />
          ))}
        </div>
      </div>
    </section>
  );
}