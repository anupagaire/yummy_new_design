import Link from 'next/link';
import Image from 'next/image';

import {
  ArrowRight,
  Coffee,
  Pizza,
  MapPin,
  Star,
  Award,
  Heart,
} from 'lucide-react';
import type { MoodData } from '@/lib/homeData';

const MOODS = [
  {
    query: 'coffee',
    headline: 'Some Conversations Need the Right Cup',
    sub: 'Cafés worth lingering in',
    cta: 'Find a café',
    icon: Coffee,
    staticPhoto: '/coffee.jpg',
  },
  {
    query: 'pizza',
    headline: 'Every Great Evening Starts with a Slice',
    sub: 'The best pizzas, ranked',
    cta: 'See pizza spots',
    icon: Pizza,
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

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className="w-4 h-4"
            style={{
              fill: star <= Math.round(rating) ? '#FFB703' : 'rgba(255,255,255,0.2)',
              color: star <= Math.round(rating) ? '#FFB703' : 'rgba(255,255,255,0.2)',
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

function MoodCard({ mood, data, index }: { mood: (typeof MOODS)[number]; data: MoodData; index: number }) {
  const photo = data.photo || mood.staticPhoto || null;
  const Icon = mood.icon;

  return (
    <div
      className="relative flex-1 min-h-80 sm:min-h-100 h-[50vh] sm:h-[60vh] max-h-150 rounded-3xl overflow-hidden shadow-2xl group border border-white/5"
      style={{ animation: `moodFadeUp 0.6s ease-out ${index * 0.15}s both` }}
    >
      <style>{`
        @keyframes moodFadeUp {
          from { opacity: 0; transform: translateY(40px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="moodFadeUp"] { animation: none !important; }
        }
      `}</style>
      {/* Background Image */}
      <div className="absolute inset-0 overflow-hidden bg-primary">
        {photo && (
          <div className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-105">
            <Image src={photo} alt={mood.query}
              width={200}
              height={200}
              priority
              className="w-full h-full object-cover" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/70 to-transparent" />
      </div>

      <div className="relative h-full flex flex-col justify-between p-4 sm:p-8 lg:p-10">
        {/* Top section */}
        <div className="flex items-start justify-between">
          {/* Mood icon */}
          <div className="relative">
            <div className="absolute inset-0 bg-accent/20 blur-2xl rounded-2xl group-hover:bg-accent/40 transition-colors duration-500" />
            <div className="relative w-9 h-9 sm:w-14 sm:h-14 rounded-2xl bg-primary/60 backdrop-blur-md border border-accent/30 flex items-center justify-center text-accent shadow-lg">
              <Icon className="w-6 h-6" />
            </div>
          </div>

          {/* Badge */}
          {data.count > 0 && (
            <span className="text-[9px] sm:text-[10px] font-bold tracking-[0.2em] uppercase px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border bg-secondary/20 backdrop-blur-sm border-secondary/30 text-accent">
              {data.count} {data.count === 1 ? 'place' : 'places'}
            </span>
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
          {data.topRestaurant && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-sm text-white/80">
                <MapPin className="w-4 h-4 text-secondary shrink-0" />
                <span className="font-medium text-white truncate">{data.topRestaurant}</span>
                <span className="text-white/50 hidden sm:inline">• {data.city}</span>
              </div>
              {data.avgRating > 0 && <RatingStars rating={data.avgRating} />}
            </div>
          )}

          {/* CTA Button */}
          <div className="pt-1 sm:pt-2">
            <Link
              href={`/menusearch?q=${encodeURIComponent(mood.query)}`}
              className="inline-flex items-center gap-3 px-5 sm:px-8 py-2.5 sm:py-4 rounded-2xl text-sm font-semibold transition-all duration-300 bg-secondary text-white shadow-lg shadow-secondary/20 hover:bg-[#c9303c] hover:shadow-secondary/40 group/btn hover:scale-[1.03] active:scale-[0.97]"
            >
              <span>{mood.cta}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover/btn:translate-x-1.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function TrustBar() {
  return (
    <div className=" sm:mt-2 lg:mt-4 grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-5 rounded-3xl border border-primary/8 bg-white/60 p-5 sm:p-6">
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

// Server component — mood data is fetched in parallel on the server (ISR-cached).
export default function MoodCollections({ moods }: { moods: MoodData[] }) {
  const moodDataByQuery: Record<string, MoodData> = Object.fromEntries(
    moods.map((m) => [m.query, m])
  );

  return (
    <section className="py-4 sm:py-6 lg:py-6 bg-[#FDF8F0] overflow-hidden relative">
      <div className="absolute bottom-0 left-0 w-80 sm:w-100 lg:w-125 h-80 sm:h-100 lg:h-125 bg-secondary/15 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />
      <div className="absolute top-1/2 left-1/2 w-60 sm:w-80 lg:w-100 h-60 sm:h-80 lg:h-100 bg-primary/5 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 lg:px-10">
        <div className="mb-6 sm:mb-12 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-4 sm:gap-6">
          <div>
            <span className="inline-flex items-center gap-1 text-secondary text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-2 sm:mb-4">
              Discover the Best
              <SparklesIcon />
            </span>

            <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-1 sm:mb-2">
              Find the Right Place,{' '}
              <span className="text-red-500 italic relative">Right Now</span>
            </h2>

            <p className="text-xs sm:text-sm lg:text-base font-light text-primary/60 max-w-md">
              Discover curated collections of the best dining experiences
            </p>
          </div>
          <div className="hidden lg:flex relative items-center justify-center w-[500px] h-54 shrink-0">
            <Image
              src="/illa.png"
              alt="Café illustration"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-contain scale-125"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6 lg:gap-8">
          {MOODS.map((mood, i) => (
            <MoodCard
              key={mood.query}
              mood={mood}
              data={moodDataByQuery[mood.query] ?? { query: mood.query, photo: mood.staticPhoto ?? null, topRestaurant: '', city: '', count: 0, slug: '', avgRating: 0 }}
              index={i}
            />
          ))}
        </div>

        <TrustBar />
      </div>
    </section>
  );
}

function SparklesIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFB703" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4" />
      <path d="M22 5h-4" />
    </svg>
  );
}
