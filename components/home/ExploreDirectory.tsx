import Link from 'next/link';
import { MapPin, ArrowRight } from 'lucide-react';

import SectionHeader from '@/components/layout/SectionHeader';
import { DISHES } from '@/lib/dishes';
import { getCityList } from '@/lib/directory';

/**
 * Homepage entry point for the two demand-driven landing pages:
 *
 *   /dishes/[dish]          — "momo near me" / "best chowmein"
 *   /restaurants-in/[city]  — "restaurants in Kathmandu"
 *
 * Those pages were only reachable from the sitemap and by bouncing between
 * each other, so regular visitors could not discover them. This section links
 * both directly from the homepage with real, server-rendered anchors (no client
 * fetch), which also feeds the internal-link graph the landing pages rely on.
 *
 * Dishes are the curated, static list (so the wording stays controlled); cities
 * come from real restaurant data, ranked by how many venues each has.
 */

const MAX_CITIES = 10;

function DishCard({ dish }: { dish: (typeof DISHES)[number] }) {
  return (
    <Link
      href={`/dishes/${dish.slug}`}
      className="group flex items-start gap-3 rounded-2xl border border-primary/10 bg-white p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-lg hover:shadow-secondary/5 sm:p-4"
    >
      <span
        aria-hidden
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-xl transition-transform duration-300 group-hover:scale-110 sm:h-12 sm:w-12 sm:text-2xl"
      >
        {dish.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-primary transition-colors group-hover:text-secondary sm:text-base">
          {dish.name}
        </div>
        <div className="mt-0.5 text-[11px] leading-relaxed text-primary/50 line-clamp-2 sm:text-xs">
          {dish.blurb}
        </div>
      </div>
      <ArrowRight
        aria-hidden
        className="mt-1 hidden h-4 w-4 shrink-0 text-primary/20 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-secondary sm:block"
      />
    </Link>
  );
}

function CityCard({ city }: { city: { name: string; slug: string; count: number } }) {
  return (
    <Link
      href={`/restaurants-in/${city.slug}`}
      className="group flex items-center justify-between gap-2 rounded-xl border border-primary/10 bg-white px-3.5 py-2.5 transition-all duration-300 hover:border-secondary/40 hover:bg-secondary/5"
    >
      <span className="flex min-w-0 items-center gap-2">
        <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0 text-secondary" />
        <span className="truncate text-sm font-medium text-primary transition-colors group-hover:text-secondary">
          {city.name}
        </span>
      </span>
      <span className="shrink-0 text-[11px] text-primary/45">
        {city.count} {city.count === 1 ? 'place' : 'places'}
      </span>
    </Link>
  );
}

export default async function ExploreDirectory() {
  const cities = (await getCityList()).slice(0, MAX_CITIES);

  return (
    <section className="relative overflow-hidden bg-cream py-10 sm:py-14">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-accent/10 blur-[100px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-secondary/10 blur-[100px]"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
        <SectionHeader
          badge="🧭 Explore"
          title="Browse by"
          highlight="Dish & City"
          subtitle="Jump straight to a dish or a city — each page is built from real menus and restaurant listings."
          linkText="All venues"
          linkHref="/restaurants"
        />

        {/* Dishes */}
        <div className="mt-8">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary/60">
            Popular dishes
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {DISHES.map((dish) => (
              <DishCard key={dish.slug} dish={dish} />
            ))}
          </div>
        </div>

        {/* Cities */}
        {cities.length > 0 && (
          <div className="mt-10">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary/60">
              Browse by city
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              {cities.map((city) => (
                <CityCard key={city.slug} city={city} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
