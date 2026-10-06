import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';

import JsonLd from '@/components/seo/JsonLd';
import MenuResultCard from '@/components/menu/MenuResultCard';
import { getDishDefinition, getDishMatches } from '@/lib/dishes';
import { getCityList } from '@/lib/directory';
import { dishListJsonLd, siteUrl } from '@/lib/seo';

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ dish: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { dish: dishParam } = await params;
  const dish = getDishDefinition(dishParam);
  if (!dish) {
    return {
      title: 'Dish Not Found | Yummy Nepal',
      robots: { index: false, follow: true },
    };
  }

  const matches = await getDishMatches(dish);
  const restaurantCount = new Set(matches.map((m) => m.restaurantId)).size;
  const url = siteUrl(`/dishes/${dish.slug}`);
  const title = `${dish.name} in Nepal — Prices, Menus & Where to Eat | Yummy Nepal`;
  const description = `Compare ${dish.name} prices across ${restaurantCount} restaurant${restaurantCount === 1 ? '' : 's'} in Nepal. See menus, photos and ratings, then order from the best-rated place near you.`;

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: restaurantCount > 0 ? 'index,follow' : { index: false, follow: true },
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

export default async function DishPage({ params }: PageProps) {
  const { dish: dishParam } = await params;
  const dish = getDishDefinition(dishParam);
  if (!dish) notFound();

  if (dish.slug !== dishParam) permanentRedirect(`/dishes/${dish.slug}`);

  const [matches, cities] = await Promise.all([getDishMatches(dish), getCityList()]);

  // Same ordering rule as /menusearch: best-rated first, then cheapest — so the
  // ranked cards read exactly like a search result list customers already know.
  const ranked = [...matches].sort(
    (a, b) => b.rating - a.rating || a.priceWithVat - b.priceWithVat
  );

  const pageUrl = siteUrl(`/dishes/${dish.slug}`);
  const restaurantCount = new Set(matches.map((m) => m.restaurantId)).size;

  const prices = matches.map((m) => m.priceWithVat).filter((p) => p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
  const currency = (value: number) => `Rs ${Math.round(value).toLocaleString('en-US')}`;

  const itemList = dishListJsonLd({
    url: pageUrl,
    name: `${dish.name} in Nepal`,
    items: ranked.slice(0, 20).map((item) => ({
      name: item.dishName,
      restaurantName: item.restaurantName,
      url: siteUrl(`/restaurants/${item.restaurantSlug}/menu`),
      price: item.priceWithVat,
    })),
  });

  return (
    <div className="min-h-screen bg-[#fafafa] py-8 sm:py-12">
      {itemList && <JsonLd data={itemList} />}

      <div className="max-w-4xl mx-auto px-4 sm:px-6  py-17 md:py-10">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-primary/50">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-secondary">Home</Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href="/menusearch" className="hover:text-secondary">Dishes</Link>
            </li>
            <li aria-hidden>/</li>
            <li className="text-primary/80 font-medium">{dish.name}</li>
          </ol>
        </nav>

        <header className="mb-8 sm:mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-secondary mb-3">
            {restaurantCount} restaurant{restaurantCount === 1 ? '' : 's'}
            {minPrice != null && maxPrice != null && (
              <> · {currency(minPrice)}{minPrice !== maxPrice ? `–${currency(maxPrice)}` : ''}</>
            )}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900">
            <span aria-hidden className="mr-2">{dish.emoji}</span>
            {dish.name} in Nepal
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-primary/60 leading-relaxed">
            {dish.blurb}
          </p>
        </header>

        {ranked.length === 0 ? (
          <div className="rounded-2xl bg-white border border-primary/10 p-8 text-center">
            <p className="text-primary/60 text-sm">
              No {dish.name} listings yet. Try{' '}
              <Link href="/menusearch" className="text-secondary font-medium hover:underline">
                searching the full menu directory
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {ranked.map((item, i) => (
              <MenuResultCard
                key={item.menuId}
                rank={i}
                r={{
                  id: item.menuId,
                  name: item.dishName,
                  description: item.description,
                  priceNum: item.price,
                  priceWithVat: item.priceWithVat,
                  vatPct: item.vatPct,
                  ratingNum: item.rating,
                  rating_count: item.ratingCount,
                  acceptsOnline: item.restaurantAcceptsOnline,
                  restaurantName: item.restaurantName,
                  restaurantCity: item.restaurantCity,
                  restaurantSlug: item.restaurantSlug,
                  restaurantPhoto: item.image,
                  distance_km: null,
                }}
              />
            ))}
          </div>
        )}

        <section className="mt-12 border-t border-primary/10 pt-8">
          <h2 className="text-sm font-semibold text-primary mb-3">Find {dish.name} by city</h2>
          <div className="flex flex-wrap gap-2">
            {cities.slice(0, 12).map((city) => (
              <Link
                key={city.slug}
                href={`/restaurants-in/${city.slug}`}
                className="rounded-full border border-primary/15 bg-white px-3 py-1.5 text-xs text-primary/70 hover:border-secondary/50 hover:text-secondary transition-colors"
              >
                {dish.name} in {city.name}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
