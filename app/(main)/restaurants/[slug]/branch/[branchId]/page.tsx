import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, MapPin, Clock } from 'lucide-react';
import { siteUrl, fixJsonLdUrl, breadcrumbsJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import ScrollToTop from '@/components/ScrollToTop';
import BranchMenuSection from './BranchMenuSection';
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
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/public-branch-detail/?id=${branchId}`, {
      next: { revalidate: 3600 }
    });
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
    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: parseFloat(item.price),
      image: resolveUrl(photoUrl),
      category: item.category_name || categoryMap[item.category] || 'Other',
      rating: {
        avg: Number(item.rating_average ?? 0) || 0,
        count: Number(item.rating_count ?? 0) || 0,
      },
    };
  });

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
            href={`/restaurants/${slug}`}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md text-white text-sm font-medium hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {brand.name}
          </Link>
        </div>

        {/* Branch info */}
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 md:p-12">
          <h1 className="text-3xl sm:text-5xl font-bold text-white font-serif mb-3">
            {branch.name}
            <span className="block h-1.5 w-20 rounded-full mt-3 bg-gradient-to-r from-accent to-secondary" />
          </h1>

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-white border border-white/20 bg-white/10 backdrop-blur-md">
              <MapPin size={13} />
              {branch.address}{branch.city ? `, ${branch.city}` : ''}
            </span>
            {branch.availability && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-accent text-primary">
                <Clock size={13} />
                {branch.availability}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Menu */}
        {menuItemsFormatted.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Menu</h2>
            <BranchMenuSection menuItems={menuItemsFormatted} restaurantId={Number(branchId)} />
          </section>
        )}

        {/* Gallery */}
        {photos.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Gallery</h2>
            <BranchGallery photos={photos} />
          </section>
        )}

        {/* Reviews */}
        <section>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Reviews</h2>
          <BranchReviews restaurantId={Number(branchId)} />
        </section>
      </div>
    </div>
  );
}
