"use client";

import React, { useEffect, useState } from "react";
import Carousel from "react-multi-carousel";
import "react-multi-carousel/lib/styles.css";
import Image from "next/image";
import Link from "next/link";
import { sanitizeHTML } from "@/lib/sanitize";
import {
  Sparkles, Search, QrCode, ShoppingBag, Heart, Store, ClipboardList, BarChart3,
  Settings, Star, Headphones, Rocket, ShieldCheck, ArrowRight, UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import PromoMarquee from "@/components/PromoMarquee";
import AdBanner from "@/components/home/AdBanner";
import HelpCard from "@/components/HelpCard";
import type { PromoData, AdBannerData } from "@/lib/homeData";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

/* ---------- types (unchanged) ---------- */
interface HeroData { title: string; subtitle: string; image: string; overlay?: boolean }
interface IntroData { heading: string; subHeading: string; paragraphs: string[]; image: string }
interface VisionSide { title: string; content: string[] }
interface VisionData { left: VisionSide; right: VisionSide }
interface VibesData { title: string; images: string[] }
interface Feature { title: string; description: string; image?: string }
export interface AboutContent {
  hero: HeroData; introSection: IntroData; visionSection: VisionData; vibes: VibesData; features: Feature[];
}

/* ---------- static content ---------- */
type Item = { icon: LucideIcon; title: string; description: string };

const highlights: Item[] = [
  { icon: Store, title: "Multiple restaurants", description: "Explore menus from various restaurants in one place." },
  { icon: QrCode, title: "QR-based ordering", description: "Scan, browse, and order directly from your table." },
  { icon: Rocket, title: "Fast and easy", description: "Quick ordering with real-time updates." },
  { icon: ShieldCheck, title: "Trusted and secure", description: "A reliable system for a safe, seamless experience." },
];

const customerFeatures: Item[] = [
  { icon: Search, title: "Discover restaurants", description: "Explore multiple restaurants near you in one place." },
  { icon: QrCode, title: "Scan QR and browse the menu", description: "Instantly open digital menus by scanning a QR code." },
  { icon: ShoppingBag, title: "Order instantly", description: "Place your order with just a few taps." },
  { icon: Heart, title: "Track and review", description: "Follow your order in real time and share your experience." },
];

const restaurantFeatures: Item[] = [
  { icon: QrCode, title: "QR menu system", description: "Create and manage your digital menus with QR codes." },
  { icon: ClipboardList, title: "Receive and manage orders", description: "See orders in real time and handle them efficiently." },
  { icon: BarChart3, title: "Analytics and insights", description: "Track sales, popular items and customer insights." },
  { icon: Settings, title: "Easy dashboard", description: "All your restaurant operations in one simple place." },
];

// Set to false to hide the numbers until you have verified them
const SHOW_STATS = true;
const stats = [
  { icon: Store, value: "500+", label: "Restaurants", sub: "Across Nepal" },
  { icon: ShoppingBag, value: "10K+", label: "Orders", sub: "Every month" },
  { icon: Star, value: "4.9★", label: "Average rating", sub: "From happy customers" },
  { icon: Headphones, value: "24/7", label: "Support", sub: "Always here" },
];

const responsiveVibes = {
  superLargeDesktop: { breakpoint: { max: 4000, min: 1536 }, items: 4 },
  desktop: { breakpoint: { max: 1536, min: 1024 }, items: 3 },
  tablet: { breakpoint: { max: 1024, min: 640 }, items: 2 },
  mobile: { breakpoint: { max: 640, min: 0 }, items: 1 },
};

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-[11px] font-semibold text-amber-800">
    <Sparkles size={13} className="text-amber-600" /> {children}
  </span>
);

const Pulse = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse rounded-xl bg-gray-200 ${className}`} />
);

interface AboutProps {
  promos: PromoData[];
  ads: AdBannerData[];
  aboutContent?: AboutContent | null;
  whyMultiCuisineSlot?: React.ReactNode;
}

export default function About({ promos, ads, aboutContent, whyMultiCuisineSlot }: AboutProps) {
  const [data, setData] = useState<AboutContent | null>(aboutContent ?? null);
  const [loading, setLoading] = useState(aboutContent == null);
  const [error, setError] = useState("");
  const [audience, setAudience] = useState<"customers" | "restaurants">("customers");

  useEffect(() => {
    if (aboutContent) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/about-page/`, { cache: "no-store" });
        if (!res.ok) throw new Error(`Failed to fetch about page (${res.status})`);
        const json = await res.json();
        setData(json.aboutPageContent ?? json);
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to load page content.");
      } finally {
        setLoading(false);
      }
    })();
  }, [aboutContent]);

  if (loading)
    return (
      <div className="min-h-screen bg-[#fdf9f4]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Pulse className="h-80 w-full rounded-[2rem]" />
          <div className="space-y-4">
            <Pulse className="h-6 w-48" /><Pulse className="h-14 w-3/4" />
            <Pulse className="h-4 w-full" /><Pulse className="h-4 w-5/6" /><Pulse className="h-4 w-4/5" />
            <div className="grid grid-cols-2 gap-3 pt-3">{[1, 2, 3, 4].map((i) => <Pulse key={i} className="h-28" />)}</div>
          </div>
        </div>
        <PromoMarquee promos={promos} />
        <AdBanner ads={ads} />
      </div>
    );

  if (error || !data)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fdf9f4]">
        <p className="text-center text-red-400">{error || "Content unavailable."}</p>
      </div>
    );

  const { introSection, vibes, features } = data;
  const list = audience === "customers" ? customerFeatures : restaurantFeatures;

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdf9f4]">
      {/* Keeps pasted/CMS HTML from overflowing its column */}
      <style>{`
        .yn-rich,.yn-rich *{white-space:normal!important;max-width:100%!important;overflow-wrap:anywhere;word-break:normal;margin-inline:0}
        .yn-rich p{margin:0 0 .9em}.yn-rich p:last-child{margin-bottom:0}
        .yn-rich a{color:#dc2626;text-decoration:underline}
        .yn-rich ul{list-style:disc;padding-left:1.25rem}.yn-rich ol{list-style:decimal;padding-left:1.25rem}
        @keyframes ynIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
        .yn-in{animation:ynIn .7s ease-out both}
        @media (prefers-reduced-motion:reduce){.yn-in{animation:none}}
      `}</style>

      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden py-24 lg:py-22">
        <div className="absolute -right-24 top-0 h-80 w-80 rounded-full bg-amber-200/40 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-red-200/30 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
            {/* image */}
            <div className="yn-in relative order-2 min-w-0 lg:order-1">
              <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] border-2 border-amber-300" />
              <div className="relative h-72 overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_70px_rgba(60,30,20,0.15)] sm:h-96 lg:h-[30rem]">
                <Image
                  src={introSection.image || "/abc.png"}
                  fill priority
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  className="object-cover"
                  alt={introSection.heading || "Diners enjoying a meal"}
                />
              </div>
              <div className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl sm:left-8">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-red-50">
                  <QrCode size={20} className="text-red-500" />
                </span>
              </div>
            </div>

            {/* text */}
            <div className="yn-in order-1 min-w-0 lg:order-2" style={{ animationDelay: ".1s" }}>
              <Eyebrow>The modern way to dine</Eyebrow>
              <h1 className="text-4xl font-bold leading-[1.05] text-gray-900 sm:text-5xl lg:text-6xl">
                About <span className="italic text-red-500">Us</span>
              </h1>
              <p className="mt-3 text-base text-gray-500 sm:text-lg">The Restaurant Experience</p>
              <div className="mt-5 h-1 w-14 rounded-full bg-amber-500" />

              <div className="mt-6 min-w-0 space-y-3 text-base leading-relaxed text-gray-700 sm:text-lg">
                {introSection.paragraphs.map((p, i) => (
                  <div key={i} className="yn-rich" dangerouslySetInnerHTML={{ __html: sanitizeHTML(p) }} />
                ))}
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {highlights.map(({ icon: I, title, description }) => (
                  <div key={title} className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-white p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-50">
                      <I size={18} className="text-amber-700" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CTA band */}
          <div className="relative mt-14 overflow-hidden rounded-3xl bg-gray-900 px-6 py-8 sm:px-10">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-red-500/30 blur-3xl" />
            <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="text-center md:text-left">
                <h2 className="text-xl font-bold text-white sm:text-2xl">Hungry? Let&apos;s get you started!</h2>
                <p className="mt-1 text-sm text-white/65">Find your favorite food and enjoy a seamless dining experience.</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href="/restaurants" className="inline-flex items-center justify-center gap-2 rounded-full bg-red-500 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-600">
                  Explore restaurants <ArrowRight size={16} />
                </Link>
                <Link href="/register" className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10">
                  Register your venue
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ PLATFORM (toggle) ============ */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <Eyebrow>Our platform</Eyebrow>
            <h2 className="text-3xl font-bold text-gray-900 sm:text-5xl">
              The <span className="italic text-red-500">digital dining</span> experience
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-gray-500">
              A smarter way for customers to order. A better way for restaurants to grow.
            </p>

            <div role="tablist" className="mx-auto mt-6 inline-flex rounded-full border border-amber-200 bg-white p-1">
              {([["customers", "For customers", Search], ["restaurants", "For restaurants", Store]] as const).map(([id, label, I]) => (
                <button
                  key={id} role="tab" aria-selected={audience === id}
                  onClick={() => setAudience(id)}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors ${
                    audience === id ? "bg-red-500 text-white shadow" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <I size={15} /> {label}
                </button>
              ))}
            </div>
          </div>

          <div key={audience} className="yn-in grid items-center gap-6 rounded-3xl border border-amber-100 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-2 lg:gap-12 lg:p-10">
            <div className="min-w-0">
              <h3 className="text-2xl font-bold text-gray-900">
                {audience === "customers" ? "Simple. Fast. Convenient." : "Manage. Grow. Succeed."}
              </h3>
              <ul className="mt-6 space-y-5">
                {list.map(({ icon: I, title, description }) => (
                  <li key={title} className="flex items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-50">
                      <I size={20} className="text-amber-700" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-gray-900">{title}</h4>
                      <p className="mt-0.5 text-sm leading-relaxed text-gray-500">{description}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {audience === "customers" ? (
                <Link href="/restaurants" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-red-500 hover:underline">
                  View all partner restaurants <ArrowRight size={15} />
                </Link>
              ) : (
                <Link href="/yummy-pos" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-red-500 hover:underline">
                  See everything Yummy POS can do <ArrowRight size={15} />
                </Link>
              )}
            </div>

            <div className="flex min-w-0 justify-center rounded-2xl bg-gradient-to-br from-amber-50 to-red-50 p-6 sm:p-10">
              {audience === "customers" ? (
                <div className="relative h-80 w-52 rounded-[2rem] bg-gray-900 p-2.5 shadow-2xl sm:h-96 sm:w-60">
                  <div className="relative h-full w-full overflow-hidden rounded-[1.5rem] bg-white">
                    <Image src="/abc_phone.png" fill alt="Restaurant menu on a phone" sizes="240px" className="object-cover" />
                    <div className="absolute inset-x-3 bottom-3 rounded-lg bg-red-500 py-2 text-center text-xs font-medium text-white">
                      Scan QR to order
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-sm self-center rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
                  <div className="mb-3 flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                    <span className="ml-auto text-[10px] text-gray-400">Sample data</span>
                  </div>
                  <p className="mb-3 text-xs font-bold text-gray-700">Restaurant dashboard</p>
                  <div className="mb-3 grid grid-cols-3 gap-2">
                    {[["Orders", "320"], ["Revenue", "Rs. 24,560"], ["Pending", "18"]].map(([l, v]) => (
                      <div key={l} className="rounded bg-gray-50 p-2">
                        <div className="text-[10px] text-gray-500">{l}</div>
                        <div className="text-sm font-bold text-gray-900">{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex h-20 items-end gap-1 rounded bg-gray-50 px-2">
                    {[40, 60, 45, 70, 55, 80, 65, 90, 75, 85].map((h, i) => (
                      <div key={i} className="flex-1 rounded-t bg-red-400" style={{ height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {SHOW_STATS && (
            <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-amber-100 bg-amber-100 md:grid-cols-4">
              {stats.map(({ icon: I, value, label, sub }) => (
                <div key={label} className="flex items-center gap-3 bg-white p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-50">
                    <I size={20} className="text-amber-700" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-2xl font-bold leading-none text-gray-900">{value}</div>
                    <div className="mt-1 text-sm font-medium text-gray-700">{label}</div>
                    <div className="text-xs text-gray-500">{sub}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {whyMultiCuisineSlot}

      <AdBanner ads={ads} />

      {/* ============ VIBES ============ */}
      {vibes.images && vibes.images.length > 0 && (
        <section aria-labelledby="vibes-heading" className="overflow-hidden py-10 sm:py-14">
          <div className="mx-auto mb-8 max-w-7xl px-4 sm:px-6 lg:px-8">
            <Eyebrow>Discover the best</Eyebrow>
            <h2 id="vibes-heading" className="text-3xl font-bold text-gray-900 sm:text-5xl">
              {vibes.title.includes("Restaurant") ? vibes.title.split("Restaurant")[0] : vibes.title}
              <span className="italic text-red-500">Restaurant</span>
            </h2>
            <p className="mt-3 max-w-md text-gray-500">
              Curated collections of the best dining experiences across Nepal.
            </p>
          </div>

          <div className="px-4 sm:px-6 md:px-8">
            <Carousel
              responsive={responsiveVibes} infinite autoPlay autoPlaySpeed={3200} keyBoardControl
              customTransition="transform 600ms cubic-bezier(0.4,0,0.2,1)" transitionDuration={600}
              containerClass="carousel-container" removeArrowOnDeviceType={["tablet", "mobile"]}
              itemClass="px-1.5 sm:px-2"
            >
              {vibes.images.map((src, i) => (
                <div key={i} className="group relative h-56 overflow-hidden rounded-3xl sm:h-64 lg:h-72">
                  <Image
                    src={src} fill loading="lazy"
                    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw"
                    alt={`${vibes.title} ${i + 1}`}
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      <HelpCard
        variant="compact"
        videoId="x9RMbKLDQfM"
        title="Want your restaurant here?"
        subtitle="Watch demo or read guide"
        helpLabel="Learn More"
      />

      {/* ============ FEATURES ============ */}
      {features && features.length > 0 && (
        <section aria-labelledby="features-heading" className="bg-[#faf7f0] py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <Eyebrow>Features</Eyebrow>
              <h2 id="features-heading" className="text-3xl font-bold text-gray-900 sm:text-5xl">
                Everything you need, <span className="italic text-red-500">in one place</span>
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f, i) => (
                <article
                  key={i}
                  className="group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-amber-100 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg lg:p-8"
                >
                  <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-amber-100 bg-amber-50 transition-colors group-hover:bg-amber-100">
                    {f.image ? (
                      <Image src={f.image} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
                    ) : (
                      <UtensilsCrossed size={24} className="text-amber-700" />
                    )}
                  </div>
                  <h3 className="mb-2 text-lg font-bold leading-snug text-gray-900 lg:text-xl">{f.title}</h3>
                  <div
                    className="yn-rich flex-1 text-sm leading-relaxed text-gray-600 sm:text-base"
                    dangerouslySetInnerHTML={{ __html: sanitizeHTML(f.description || "") }}
                  />
                  <div className="mt-5 h-0.5 w-0 bg-amber-400 transition-all duration-500 ease-out group-hover:w-full" />
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}