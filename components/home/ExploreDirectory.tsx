import Link from 'next/link';
import { MapPin, ArrowRight, ArrowUpRight } from 'lucide-react';

import SectionHeader from '@/components/layout/SectionHeader';
import { DISHES } from '@/lib/dishes';
import { getCityList } from '@/lib/directory';

const MAX_CITIES = 10;

function MenuRow({ dish, index }: { dish: (typeof DISHES)[number]; index: number }) {
  return (
    <Link
      href={`/dishes/${dish.slug}`}
      title={dish.blurb}
      className="menu-rise group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-red-50/70"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <span aria-hidden className="dish-emoji inline-block text-lg leading-none">
        {dish.emoji}
      </span>
      <span className="truncate text-sm font-bold text-gray-800 transition-colors group-hover:text-red-600">
        {dish.name}
      </span>
      <span
        aria-hidden
        className="mx-1 flex-1 translate-y-1 border-b-2 border-dotted border-gray-200 transition-colors group-hover:border-red-200"
      />
      <ArrowRight
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 text-gray-600 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-red-500"
      />
    </Link>
  );
}

export default async function ExploreDirectory() {
  const cities = (await getCityList()).slice(0, MAX_CITIES);

  return (
    <section className="relative overflow-hidden bg-[#FDF8F0] py-10 sm:py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(234,179,8,0.12) 0%, transparent 70%)' }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-8">
        <SectionHeader
          badge="🧭 Explore"
          title="Browse by"
          highlight="Dish & City"
          subtitle="Jump straight to a dish or a city — each page is built from real menus and restaurant listings."
          linkText="All venues"
          linkHref="/restaurants"
        />

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-5">
          {/* ── Menu card (dishes) ── */}
          <div className="menu-paper relative rounded-t-3xl bg-white px-4 pb-8 pt-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:px-6">
            <div className="mb-3 flex items-center justify-center gap-3">
              <span aria-hidden className="h-px w-8 bg-gray-200" />
              <h3 className="font-serif text-lg italic text-gray-900">Popular dishes</h3>
              <span aria-hidden className="h-px w-8 bg-gray-200" />
            </div>

            <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {DISHES.map((dish, i) => (
                <MenuRow key={dish.slug} dish={dish} index={i} />
              ))}
            </div>
          </div>

          {/* ── Cities ── */}
          {cities.length > 0 && (
            <div className="relative flex flex-col overflow-hidden rounded-3xl bg-gray-900 p-5 sm:p-6">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.12]"
                style={{
                  backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
                  backgroundSize: '16px 16px',
                  maskImage: 'radial-gradient(ellipse 80% 80% at 100% 0%, black 0%, transparent 80%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 100% 0%, black 0%, transparent 80%)',
                }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full"
                style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.35) 0%, transparent 70%)' }}
              />

              <div className="relative mb-4 flex items-center gap-2.5">
                <span className="relative grid h-8 w-8 place-items-center">
                  <span aria-hidden className="absolute h-4 w-4 animate-ping rounded-full bg-red-500/60" />
                  <span className="relative grid h-8 w-8 place-items-center rounded-full bg-red-500 text-white">
                    <MapPin aria-hidden className="h-4 w-4" />
                  </span>
                </span>
                <h3 className="text-base font-bold text-white">Browse by city</h3>
              </div>

              <div className="relative flex flex-wrap gap-2">
                {cities.map((city, i) => (
                  <Link
                    key={city.slug}
                    href={`/restaurants-in/${city.slug}`}
                    className="menu-rise group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[13px] font-medium text-white transition-all duration-200 hover:border-white hover:bg-white hover:text-gray-900"
                    style={{ animationDelay: `${150 + i * 40}ms` }}
                  >
                    {city.name}
                    <span className="text-[11px] text-white/45 transition-colors group-hover:text-red-500">
                      {city.count}
                    </span>
                  </Link>
                ))}
              </div>

              <Link
                href="/restaurants"
                className="group relative mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-white/70 transition-colors hover:text-white"
              >
                See all venues
                <ArrowUpRight
                  aria-hidden
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .menu-paper {
          -webkit-mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 18px 100%;
                  mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 18px 100%;
        }
        @keyframes menuRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .menu-rise { animation: menuRise 0.45s ease-out both; }
        @keyframes wiggle { 0%, 100% { transform: rotate(0) scale(1.15); } 25% { transform: rotate(-12deg) scale(1.15); } 75% { transform: rotate(12deg) scale(1.15); } }
        .group:hover .dish-emoji { animation: wiggle 0.5s ease-in-out; }
        @media (prefers-reduced-motion: reduce) {
          .menu-rise, .dish-emoji { animation: none !important; }
        }
      `}</style>
    </section>
  );
}