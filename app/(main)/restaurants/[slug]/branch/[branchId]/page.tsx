import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, MapPin, Clock } from 'lucide-react';
import { siteUrl, fixJsonLdUrl, breadcrumbsJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import ScrollToTop from '@/components/ScrollToTop';
import MenuListClient from '@/components/menu/MenuListClient';
import BranchGallery from './BranchGallery';
import BranchReviews from './BranchReviews';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface PageProps {
  params: Promise<{ slug: string; branchId: string }>;
}

function resolveUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function getRestaurantBySlug(slug: string) {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant/?status=true&search=${encodeURIComponent(slug.replace(/-/g, ' '))}&page_size=5`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const results = data.results ?? [];
    return results.find((r: any) => {
      const s = r.name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      return s === slug;
    }) ?? results[0] ?? null;
  } catch {
    return null;
  }
}

async function getBranchDetail(branchId: number) {
  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/public-branch-detail/?id=${branchId}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function getBranchMenu(restaurantId: number) {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/menu/?restaurant=${restaurantId}&page_size=100`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? data ?? []).filter((item: any) => item.status);
  } catch {
    return [];
  }
}

async function getBranchPhotos(restaurantId: number) {
  // Photos come from the public-branch-detail response; return empty here
  return [];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, branchId } = await params;
  const brand = await getRestaurantBySlug(slug);
  if (!brand) return { title: 'Branch Not Found' };

  const branch = await getBranchDetail(Number(branchId));
  if (!branch) return { title: 'Branch Not Found' };

  const pageUrl = siteUrl(`/restaurants/${slug}/branch/${branchId}`);
  const coverPhoto = branch.photos?.find((p: any) => p.purpose === 'cover');
  const coverPhotoUrl = resolveUrl(coverPhoto?.photo_url);

  return {
    title: `${branch.name} | ${brand.name} | Yummy Nepal`,
    description: `${branch.name} - ${branch.address}, ${branch.city}. View menu, photos, and reviews for ${branch.name}.`,
    openGraph: {
      title: `${branch.name} | ${brand.name}`,
      description: `Visit ${branch.name} in ${branch.city}: menu, photos, reviews and QR ordering.`,
      type: 'website',
      url: pageUrl,
      ...(coverPhotoUrl && {
        images: [{ url: coverPhotoUrl, width: 1200, height: 630, alt: branch.name }],
      }),
    },
    alternates: { canonical: pageUrl },
    robots: 'index,follow',
  };
}

export default async function BranchDetailPage({ params }: PageProps) {
  const { slug, branchId } = await params;
  const brand = await getRestaurantBySlug(slug);
  if (!brand) return notFound();

  const branch = await getBranchDetail(Number(branchId));
  if (!branch) return notFound();

  let menuItems = await getBranchMenu(Number(branchId));
  // If branch has no menu items, fall back to the brand's menu
  if (menuItems.length === 0 && brand?.id) {
    menuItems = await getBranchMenu(Number(brand.id));
  }
  const photos = branch.photos ?? [];

  const coverPhoto = branch.photos?.find((p: any) => p.purpose === 'cover');
  const coverPhotoUrl = resolveUrl(coverPhoto?.photo_url) ?? '/placeholder-restaurant.jpg';

  const categoryMap = Object.fromEntries(
    (branch.categories ?? []).map((cat: any) => [cat.id, cat.name])
  );

  const menuItemsFormatted = menuItems.map((item: any) => {
    const photoUrl = item.photos?.[0]?.photo_url ?? null;
    const basePrice = parseFloat(item.price);
    const vatPct = parseFloat(item.vat_percentage ?? 0);
    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: basePrice,
      price_with_vat: item.price_with_vat ? parseFloat(item.price_with_vat) : basePrice,
      vat_percentage: vatPct,
      image: resolveUrl(photoUrl),
      category: item.category_name || categoryMap[item.category] || 'Other',
      is_veg: item.is_veg ?? null,
      option_groups: item.option_groups ?? undefined,
      rating: {
        avg: Number(item.rating_average ?? 0) || 0,
        count: Number(item.rating_count ?? 0) || 0,
      },
    };
  });

  const topRated = [...menuItemsFormatted]
    .filter((m) => m.rating.count > 0)
    .sort((a, b) => b.rating.avg - a.rating.avg)
    .slice(0, 3);

  const restaurantUrl = siteUrl(`/restaurants/${slug}`);

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <ScrollToTop />

      <JsonLd
        data={breadcrumbsJsonLd([
          { name: 'Home', url: '/' },
          { name: 'Restaurants', url: '/restaurants' },
          { name: brand.name, url: `/restaurants/${slug}` },
          { name: branch.name, url: `/restaurants/${slug}/branch/${branchId}` },
        ], siteUrl(`/restaurants/${slug}/branch/${branchId}`))}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Restaurant',
            name: branch.name,
            address: {
              '@type': 'PostalAddress',
              streetAddress: branch.address,
              addressLocality: branch.city,
            },
            url: siteUrl(`/restaurants/${slug}/branch/${branchId}`),
          }),
        }}
      />

      {/* Hero */}
      <div className="relative h-[50vh] min-h-80 w-full overflow-hidden">
        <Image
          src={coverPhotoUrl}
          alt={branch.name}
          fill
          priority
          style={{ objectFit: 'cover' }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        {/* Back link */}
        <div className="absolute top-6 left-6 z-10">
          <Link
            href={`/restaurants/${slug}/branches`}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md text-white text-sm font-medium hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Branches
          </Link>
        </div>

        {/* Branch info */}
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 md:p-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white text-xs font-semibold mb-4">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
            {brand.name} Branch
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold text-white mb-3">
            {branch.name}
          </h1>

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-white border border-white/20 bg-white/10 backdrop-blur-md">
              <MapPin size={13} />
              {branch.address}{branch.city ? `, ${branch.city}` : ''}
            </span>
            {branch.availability && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-amber-500 text-white">
                <Clock size={13} />
                {branch.availability}
              </span>
            )}
            {/* Quick stats */}
            {menuItemsFormatted.length > 0 && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-white border border-white/20 bg-white/10 backdrop-blur-md">
                🍽️ {menuItemsFormatted.length} Menu Items
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        {/* Menu — same design as restaurant menu page */}
        {menuItemsFormatted.length > 0 && (
          <section className="pt-8">
            {/* Top Rated */}
            {topRated.length > 0 && (
              <div className="pb-2">
                <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div>
                      <h2 className="text-lg font-bold text-primary leading-none">Top Rated</h2>
                      <p className="text-xs text-primary/50 mt-0.5">Loved by customers</p>
                    </div>
                  </div>
                  <span className="text-xs bg-secondary/10 border border-secondary/30 text-secondary px-3 py-1 rounded-full font-semibold">
                    Customer picks
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {topRated.map((item, index) => {
                    const rating = item.rating;
                    const medals = ['🥇', '🥈', '🥉'];
                    return (
                      <div
                        key={item.id}
                        className="relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-accent hover:shadow-md transition-all duration-200 flex gap-0"
                      >
                        <div className="relative w-28 shrink-0 bg-primary/5">
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              className="object-cover"
                              priority={index < 3}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-3xl">🍽️</div>
                          )}
                          <span className="absolute top-2 left-2 text-lg leading-none drop-shadow">
                            {medals[index]}
                          </span>
                        </div>
                        <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                          <div>
                            <p className="font-semibold text-sm text-primary line-clamp-1">{item.name}</p>
                            {item.description && (
                              <p className="text-xs text-primary/50 mt-0.5 line-clamp-2 leading-relaxed">
                                {item.description}
                              </p>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <div>
                              <span className="text-sm font-bold text-primary">
                                Rs. {item.price.toLocaleString()}
                              </span>
                              {item.vat_percentage > 0 && (
                                <span className="block text-[9px] text-primary/40 font-medium">+ {item.vat_percentage}% VAT</span>
                              )}
                            </div>
                            {rating.count > 0 && (
                              <div className="flex items-center gap-1 bg-secondary px-2 py-0.5 rounded-full">
                                <span className="text-white text-xs">★</span>
                                <span className="text-xs font-bold text-white">{rating.avg.toFixed(1)}</span>
                                <span className="text-xs text-white/70">({rating.count})</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3 mt-8 mb-2">
                  <div className="flex-1 h-px bg-gray-100" />
                  <span className="text-xs text-primary/50 font-medium px-2">Full Menu</span>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>
              </div>
            )}
            <MenuListClient
              initialItems={menuItemsFormatted}
              restaurantId={Number(branchId)}
              acceptsOnlineOrders={branch.accepts_online_orders !== false}
            />
          </section>
        )}

        {/* Gallery */}
        {photos.length > 0 && (
          <section>
            <div className="mb-6">
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-gray-400 mb-1">Take a look</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Photo <span className="text-amber-600">Gallery</span></h2>
            </div>
            <BranchGallery photos={photos} />
          </section>
        )}

        {/* Reviews */}
        <section>
          <div className="mb-6">
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-gray-400 mb-1">What people say</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Customer <span className="text-amber-600">Reviews</span></h2>
          </div>
          <BranchReviews restaurantId={Number(branchId)} />
        </section>

        {/* Map */}
        {branch.latitude && branch.longitude && parseFloat(String(branch.latitude)) !== 0 && (
          <section>
            <div className="mb-6">
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-gray-400 mb-1">Find Us</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Our <span className="text-amber-600">Location</span></h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 relative rounded-2xl overflow-hidden aspect-[16/10] border border-gray-200">
                <iframe
                  src={`https://www.google.com/maps?q=${branch.latitude},${branch.longitude}&z=15&output=embed`}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                  title={`${branch.name} location`}
                />
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Address</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{branch.address}{branch.city ? `, ${branch.city}` : ''}</p>
                  </div>
                </div>
                <div className="h-px bg-gray-100" />
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-sm hover:shadow-md"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 11l19-9-9 19-2-8-8-2z" />
                  </svg>
                  Get Directions
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${branch.latitude},${branch.longitude}`}
                  target="blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                  </svg>
                  Open in Maps
                </a>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
