'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  Coffee,
  Pizza,
  MapPin,
  Star,
  Sparkles,
  Award,
  Heart,
} from 'lucide-react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface MenuItem {
  id: number;
  restaurant: number;
  name: string;
  price: string;
  rating_average: string;
  rating_count: number;
  photos: { photo_url: string }[];
  status: boolean;
}

interface RestaurantInfo {
  id: number;
  name: string;
  city: string;
  cover_photo: { photo_url: string } | null;
  seo: { slug: string };
}

interface MoodCardData {
  query: string;
  headline: string;
  sub: string;
  cta: string;
  icon: React.ReactNode;
  staticPhoto?: string;
}

const MOODS: MoodCardData[] = [
  {
    query: 'coffee',
    headline: 'Some Conversations Need the Right Cup',
    sub: 'Cafés worth lingering in',
    cta: 'Find a café',
    icon: <Coffee className="w-6 h-6" />,
    staticPhoto: '/coffee.jpg',
  },
  {
    query: 'pizza',
    headline: 'Every Great Evening Starts with a Slice',
    sub: 'The best pizzas, ranked',
    cta: 'See pizza spots',
    icon: <Pizza className="w-6 h-6" />,
    staticPhoto: '/pizza.jpg',
  },
];

const TRUST_ITEMS = [
  {
    icon: Star,
    title: 'Curated with Care',
    subtitle: 'Handpicked places by locals',
    color: 'rose',
  },
  {
    icon: MapPin,
    title: 'Local & Trusted',
    subtitle: 'Real reviews from real people',
    color: 'orange',
  },
  {
    icon: Award,
    title: "Quality You'll Love",
    subtitle: 'Top-rated for taste, ambience & service',
    color: 'emerald',
  },
  {
    icon: Heart,
    title: 'Places for Every Mood',
    subtitle: 'Cafés, bites, dinners and everything in between',
    color: 'indigo',
  },
];

const trustColorClasses: Record<string, string> = {
  rose: 'bg-rose-50 text-rose-500',
  orange: 'bg-orange-50 text-orange-500',
  emerald: 'bg-emerald-50 text-emerald-500',
  indigo: 'bg-indigo-50 text-indigo-500',
};

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL?.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

async function fetchMoodData(query: string): Promise<{
  photo: string | null;
  topRestaurant: string;
  city: string;
  count: number;
  slug: string;
  avgRating: number;
}> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/menu/search/?search=${encodeURIComponent(query)}&page_size=50`,
      { cache: 'no-store' }
    );
    if (!res.ok) return { photo: null, topRestaurant: '', city: '', count: 0, slug: '', avgRating: 0 };
    const data = await res.json();

    const items: MenuItem[] = (data.results ?? []).filter(
      (m: MenuItem) => m.status && m.name.toLowerCase().includes(query.toLowerCase())
    );

    if (!items.length) return { photo: null, topRestaurant: '', city: '', count: 0, slug: '', avgRating: 0 };

    const top = [...items].sort(
      (a, b) => parseFloat(b.rating_average) - parseFloat(a.rating_average)
    )[0];

    let name = '', city = '', slug = '';
    let rPhoto: string | null = null;

    try {
      const rRes = await fetch(`${BASE_URL}/api/v1/restaurant/${top.restaurant}/`, {
        cache: 'no-store',
      });
      if (rRes.ok) {
        const r: RestaurantInfo = await rRes.json();
        name = r.name;
        city = r.city;
        slug = r.seo?.slug ?? toSlug(r.name);
        rPhoto = resolvePhoto(r.cover_photo?.photo_url);
      }
    } catch {}

    const menuPhoto = resolvePhoto(top.photos?.[0]?.photo_url);
    const uniqueRestaurants = new Set(items.map((i) => i.restaurant)).size;

    return {
      photo: menuPhoto ?? rPhoto,
      topRestaurant: name,
      city,
      count: uniqueRestaurants,
      slug,
      avgRating: parseFloat(top.rating_average) || 0,
    };
  } catch {
    return { photo: null, topRestaurant: '', city: '', count: 0, slug: '', avgRating: 0 };
  }
}

// ── Star Rating Display ──────────────────────────────────────
function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className="w-4 h-4"
            style={{
              fill: star <= Math.round(rating) ? 'accent' : 'rgba(255,255,255,0.2)',
              color: star <= Math.round(rating) ? 'accent' : 'rgba(255,255,255,0.2)',
            }}
          />
        ))}
      </div>
      {rating > 0 && (
        <span className="text-sm text-white/90 font-semibold">{rating.toFixed(1)}</span>
      )}
    </div>
  );
}

// ── Skeleton Mood Card ──────────────────────────────────────
function SkeletonMoodCard() {
  return (
    <div className="relative flex-1 min-h-80 sm:min-h-100 h-[50vh] sm:h-[60vh] max-h-150 rounded-3xl overflow-hidden bg-gray-300 border border-white/5 animate-pulse shadow-xl">
      <div className="relative h-full flex flex-col justify-between p-6 sm:p-8 lg:p-10">
        <div className="flex items-start justify-between">
          <div className="w-14 h-14 rounded-2xl bg-white/10" />
          <div className="w-20 h-6 rounded-full bg-white/10" />
        </div>

        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-0.5 bg-white/20" />
            <div className="w-24 h-3 bg-white/10 rounded-full" />
          </div>

          <div className="space-y-2">
            <div className="h-8 bg-white/10 rounded-lg w-full max-w-xs" />
            <div className="h-8 bg-white/10 rounded-lg w-3/4 max-w-xs" />
          </div>

          <div className="space-y-2">
            <div className="h-4 bg-white/10 rounded-full w-1/2" />
            <div className="flex gap-1">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="w-4 h-4 rounded-full bg-white/10" />
              ))}
            </div>
          </div>

          <div className="h-14 w-40 rounded-2xl bg-secondary/30" />
        </div>
      </div>
    </div>
  );
}

// ── Mood Card ─────────────────────────────────────────────
function MoodCard({ mood, index }: { mood: MoodCardData; index: number }) {
  const [photo, setPhoto] = useState<string | null>(mood.staticPhoto ?? null);
  const [meta, setMeta] = useState({
    topRestaurant: '',
    city: '',
    count: 0,
    slug: '',
    avgRating: 0,
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetchMoodData(mood.query).then((d) => {
      setPhoto(d.photo || mood.staticPhoto || null);
      setMeta({
        topRestaurant: d.topRestaurant,
        city: d.city,
        count: d.count,
        slug: d.slug,
        avgRating: d.avgRating,
      });
      setLoaded(true);
    });
  }, [mood.query, mood.staticPhoto]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.6, delay: index * 0.15, ease: 'easeOut' }}
      className="relative flex-1 min-h-80 sm:min-h-100 h-[50vh] sm:h-[60vh] max-h-150 rounded-3xl overflow-hidden shadow-2xl group border border-white/5"
    >
      {/* Background Image */}
      <div className="absolute inset-0 overflow-hidden bg-primary">
        {photo && (
          <div className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-105">
            <Image src={photo} alt={mood.query}
            width={200}
            height={200}
             className="w-full h-full object-cover" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/70 to-transparent" />
      </div>

      <div className="relative h-full flex flex-col justify-between p-5 sm:p-8 lg:p-10">
        {/* Top section */}
        <div className="flex items-start justify-between">
          {/* Mood icon */}
          <div className="relative">
            <div className="absolute inset-0 bg-accent/20 blur-2xl rounded-2xl group-hover:bg-accent/40 transition-colors duration-500" />
            <div className="relative w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-primary/60 backdrop-blur-md border border-accent/30 flex items-center justify-center text-accent shadow-lg">
              {mood.icon}
            </div>
          </div>

          {/* Badge */}
          {loaded && meta.count > 0 && (
            <motion.span
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, type: 'spring', stiffness: 200 }}
              className="text-[9px] sm:text-[10px] font-bold tracking-[0.2em] uppercase px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border bg-secondary/20 backdrop-blur-sm border-secondary/30 text-accent"
            >
              {meta.count} {meta.count === 1 ? 'place' : 'places'}
            </motion.span>
          )}
        </div>

        <div className="space-y-3 sm:space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-0.5 bg-accent" />
            <p className="text-xs font-bold tracking-[0.25em] uppercase text-accent/80">
              {mood.sub}
            </p>
          </div>

          <h3 className="text-xl sm:text-2xl lg:text-4xl font-serif font-bold text-white leading-tight max-w-md drop-shadow-lg">
            {mood.headline}
          </h3>

          {/* Restaurant info */}
          {loaded && meta.topRestaurant && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-2.5"
            >
              <div className="flex items-center gap-2.5 text-sm text-white/80">
                <MapPin className="w-4 h-4 text-secondary shrink-0" />
                <span className="font-medium text-white truncate">{meta.topRestaurant}</span>
                <span className="text-white/50 hidden sm:inline">• {meta.city}</span>
              </div>
              {meta.avgRating > 0 && <RatingStars rating={meta.avgRating} />}
            </motion.div>
          )}

          {/* CTA Button */}
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="pt-1 sm:pt-2">
            <Link
              href={`/menusearch?q=${encodeURIComponent(mood.query)}`}
              className="inline-flex items-center gap-3 px-5 sm:px-8 py-2.5 sm:py-4 rounded-2xl text-sm font-semibold transition-all duration-300 bg-secondary text-white shadow-lg shadow-secondary/20 hover:bg-[#c9303c] hover:shadow-secondary/40 group/btn"
            >
              <span>{mood.cta}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover/btn:translate-x-1.5" />
            </Link>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Trust Bar ──────────────────────────────────────────────
function TrustBar() {
  return (
    <div className="mt-10 sm:mt-12 lg:mt-14 grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-5 rounded-3xl border border-primary/8 bg-white/60 p-5 sm:p-6">
      {TRUST_ITEMS.map((item, i) => {
        const Icon = item.icon;
        return (
          <div
            key={i}
            className="flex flex-row md:flex-col lg:flex-row items-center md:items-center lg:items-start text-left md:text-center lg:text-left gap-3"
          >
            <div
              className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center ${trustColorClasses[item.color]}`}
            >
              <Icon size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-primary leading-tight">{item.title}</p>
              <p className="text-xs font-light text-primary/50 mt-0.5 leading-snug">
                {item.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────
export default function MoodCollections() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section className="py-14 sm:py-16 lg:py-20 bg-[#FDF8F0] overflow-hidden relative">
      {/* Background Blobs */}
      <div className="absolute bottom-0 left-0 w-80 sm:w-100 lg:w-125 h-80 sm:h-100 lg:h-125 bg-secondary/15 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />
      <div className="absolute top-1/2 left-1/2 w-60 sm:w-80 lg:w-100 h-60 sm:h-80 lg:h-100 bg-primary/5 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 lg:px-10">
        {/* Header */}
        <div className="mb-10 sm:mb-12 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-secondary text-xs font-bold tracking-[0.2em] uppercase mb-4">
              Discover the Best
              <Sparkles size={13} className="text-accent" />
            </span>

            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4">
              Find the Right Place,{' '}
              <span className="text-red-500 italic relative">Right Now</span>
            </h2>

            <p className="text-sm sm:text-base font-light text-primary/60 max-w-md">
              Discover curated collections of the best dining experiences
            </p>
          </div>





 




          {/* Illustration slot — desktop only */}
          <div className="hidden lg:flex items-center justify-center w-124 h-64 shrink-0">
            <Image
              src="/illa.png"
               width={200}
            height={200}
              alt="Café illustration"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 lg:gap-8">
          {loading ? (
            <>
              <SkeletonMoodCard />
              <SkeletonMoodCard />
            </>
          ) : (
            MOODS.map((mood, i) => <MoodCard key={mood.query} mood={mood} index={i} />)
          )}
        </div>

        {/* Trust Bar */}
        <TrustBar />
      </div>
    </section>
  );
}