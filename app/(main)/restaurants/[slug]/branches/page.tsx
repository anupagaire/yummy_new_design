import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';

import {
  getRestaurantDetail,
  getRestaurantIdBySlug,
} from '@/lib/restaurant';
import { siteUrl, breadcrumbsJsonLd } from '@/lib/seo';
import { resolveUrl } from '@/lib/utils';
import JsonLd from '@/components/seo/JsonLd';
import ScrollToTop from '@/components/ScrollToTop';
import BranchesClient from './BranchesClient';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return { title: 'Restaurant Not Found' };

  const seo = restaurant.seo;
  const pageUrl = siteUrl(`/restaurants/${slug}/branches`);

  return {
    title: seo?.meta_title || `Branches - ${restaurant.name}`,
    description: seo?.meta_description || `Explore all branches of ${restaurant.name}. Find the nearest location.`,
    openGraph: {
      title: seo?.open_graph?.['og:title'] || `Branches - ${restaurant.name}`,
      description: seo?.open_graph?.['og:description'] || `Find all branches of ${restaurant.name}.`,
      url: seo?.open_graph?.['og:url'] || pageUrl,
      images: seo?.open_graph?.['og:image'] ? [{ url: seo.open_graph['og:image'] }] : [],
    },
    alternates: { canonical: seo?.canonical || pageUrl },
  };
}

async function getBranches(brandId: number) {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant/public-branches/?brand=${brandId}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default async function BranchesPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return notFound();

  const restaurant = await getRestaurantDetail(restaurantId);
  if (!restaurant) return notFound();

  const branches = await getBranches(restaurantId);

  if (branches.length === 0) {
    return notFound();
  }

  const coverPhoto = restaurant.photos?.find((p: any) => p.purpose === 'cover');
  const heroImage = resolveUrl(coverPhoto?.photo_url) ?? resolveUrl(restaurant.photos?.[0]?.photo_url);

  const totalMenuCount = branches.reduce((sum: number, b: any) => sum + (b.menu_count || 0), 0);

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <ScrollToTop />
      <JsonLd
        data={breadcrumbsJsonLd(restaurant.seo?.breadcrumbs, siteUrl(`/restaurants/${slug}/branches`))}
      />

      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1a0f00] via-[#2d1a0a] to-[#1a0f00]">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }} />
        </div>
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-amber-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-orange-600/15 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            {heroImage && (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-white/20 shadow-xl shrink-0">
                <Image src={heroImage} alt={restaurant.name} width={80} height={80} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold mb-3">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
                All Locations
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">
                {restaurant.name} <span className="text-amber-400">Branches</span>
              </h1>
              <p className="text-white/60 text-sm sm:text-base">
                {branches.length} location{branches.length !== 1 ? 's' : ''} — Find the nearest one
              </p>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="flex flex-wrap gap-4 sm:gap-8 mt-8 pt-6 border-t border-white/10">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-400">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <p className="text-lg font-bold text-white">{branches.length}</p>
                <p className="text-[10px] text-white/40 uppercase tracking-wider">Branches</p>
              </div>
            </div>
            {totalMenuCount > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-400">
                    <path d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">{totalMenuCount}</p>
                  <p className="text-[10px] text-white/40 uppercase tracking-wider">Menu Items</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content — branches grid + map only */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <BranchesClient
          branches={branches}
          brandSlug={slug}
          restaurantName={restaurant.name}
          brandLatitude={restaurant.latitude}
          brandLongitude={restaurant.longitude}
        />
      </div>
    </div>
  );
}
