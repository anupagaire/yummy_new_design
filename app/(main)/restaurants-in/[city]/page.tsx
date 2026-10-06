import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound, permanentRedirect } from 'next/navigation';

import JsonLd from '@/components/seo/JsonLd';
import { getCityList, getRestaurantsInCity, resolveCitySlug } from '@/lib/directory';
import { DISHES } from '@/lib/dishes';
import { itemListJsonLd, siteUrl } from '@/lib/seo';
import { toSlug } from '@/lib/slug';

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ city: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { city } = await params;
  const entry = await resolveCitySlug(city);
  if (!entry) {
    return {
      title: 'City Not Found | Yummy Nepal',
      robots: { index: false, follow: true },
    };
  }

  const url = siteUrl(`/restaurants-in/${entry.slug}`);
  const count = entry.count;
  const title = `Restaurants in ${entry.name} — Menus, Prices & Reviews | Yummy Nepal`;
  const description = `Browse ${count} restaurant${count === 1 ? '' : 's'} in ${entry.name}, Nepal. Compare menus and prices, read real customer reviews, and order online — all in one place.`;

  return {
    title,
    description,
    alternates: { canonical: url },
    // An empty list is a thin page — let it render, but keep it out of the index.
    robots: count > 0 ? 'index,follow' : { index: false, follow: true },
    openGraph: {
      title,
      description,
      type: 'website',
      url,
      siteName: 'Yummy Nepal',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function CityPage({ params }: PageProps) {
  const { city } = await params;
  const entry = await resolveCitySlug(city);
  if (!entry) notFound();

  // Legacy/odd-cased slug → canonical slug, permanently.
  if (entry.slug !== city) permanentRedirect(`/restaurants-in/${entry.slug}`);

  const [restaurants, allCities] = await Promise.all([
    getRestaurantsInCity(entry.name),
    getCityList(),
  ]);

  const pageUrl = siteUrl(`/restaurants-in/${entry.slug}`);
  const itemList = itemListJsonLd({
    url: pageUrl,
    name: `Restaurants in ${entry.name}`,
    items: restaurants.map((restaurant) => ({
      name: restaurant.name,
      url: siteUrl(`/restaurants/${toSlug(restaurant.name)}`),
    })),
  });

  const otherCities = allCities.filter((c) => c.slug !== entry.slug).slice(0, 12);

  return (
    <div className="min-h-screen bg-[#fafafa] py-8 sm:py-12">
      {itemList && <JsonLd data={itemList} />}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-17 md:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-primary/50">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-secondary">Home</Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href="/restaurants" className="hover:text-secondary">Restaurants</Link>
            </li>
            <li aria-hidden>/</li>
            <li className="text-primary/80 font-medium">{entry.name}</li>
          </ol>
        </nav>

        <header className="mb-8 sm:mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-secondary mb-3">
            {entry.count} venue{entry.count === 1 ? '' : 's'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900">
            Restaurants in {entry.name}
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-primary/60 leading-relaxed">
            Compare menus and prices, read real customer reviews, and order online
            from the best places to eat in {entry.name}, Nepal.
          </p>
        </header>

        {restaurants.length === 0 ? (
          <div className="rounded-2xl bg-white border border-primary/10 p-8 text-center">
            <p className="text-primary/60 text-sm">
              No restaurants in {entry.name} yet. Try{' '}
              <Link href="/restaurants" className="text-secondary font-medium hover:underline">
                browsing all restaurants
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {restaurants.map((restaurant) => {
              const href = `/restaurants/${toSlug(restaurant.name)}`;
              return (
                <li key={restaurant.id}>
                  <Link
                    href={href}
                    className="group block h-full overflow-hidden rounded-2xl bg-white border border-primary/10 hover:border-secondary/40 hover:shadow-lg transition-all"
                  >
                    <div className="relative h-40 bg-primary/5">
                      {restaurant.coverPhotoUrl ? (
                        <Image
                          src={restaurant.coverPhotoUrl}
                          alt={`${restaurant.name} in ${entry.name}`}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-3xl opacity-40">
                          🍽️
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h2 className="font-semibold text-primary group-hover:text-secondary transition-colors line-clamp-1">
                        {restaurant.name}
                      </h2>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-primary/50">
                        {restaurant.venue_type === 'hotel' && (
                          <span className="rounded-full bg-primary/5 px-2 py-0.5">Hotel</span>
                        )}
                        {typeof restaurant.rating_count === 'number' &&
                          restaurant.rating_count > 0 &&
                          typeof restaurant.rating_average === 'number' &&
                          restaurant.rating_average > 0 && (
                            <span className="text-secondary font-medium">
                              ★ {restaurant.rating_average.toFixed(1)}
                              <span className="text-primary/40"> ({restaurant.rating_count})</span>
                            </span>
                          )}
                      </div>
                      <p className="mt-3 text-xs font-medium text-secondary">
                        View menu & prices →
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {/* Internal links: dish demand clusters + sibling city pages. */}
        <section className="mt-12 border-t border-primary/10 pt-8">
          <h2 className="text-sm font-semibold text-primary mb-3">Popular dishes</h2>
          <div className="flex flex-wrap gap-2">
            {DISHES.map((dish) => (
              <Link
                key={dish.slug}
                href={`/dishes/${dish.slug}`}
                className="rounded-full border border-primary/15 bg-white px-3 py-1.5 text-xs text-primary/70 hover:border-secondary/50 hover:text-secondary transition-colors"
              >
                {dish.emoji} {dish.name}
              </Link>
            ))}
          </div>

          {otherCities.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-primary mt-8 mb-3">Other cities</h2>
              <div className="flex flex-wrap gap-2">
                {otherCities.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/restaurants-in/${c.slug}`}
                    className="rounded-full border border-primary/15 bg-white px-3 py-1.5 text-xs text-primary/70 hover:border-secondary/50 hover:text-secondary transition-colors"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
