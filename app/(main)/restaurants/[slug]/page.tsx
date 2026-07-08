import Image from 'next/image';
import RestaurantTabs from '@/components/home/RestaurantTabs';
import { Eye } from 'lucide-react';
import type { Metadata } from 'next';
import RestaurantAbout from '@/components/restaurant/RestaurantAbout';
import { notFound, redirect } from 'next/navigation';
import ScrollToTop from '@/components/ScrollToTop';
import RestaurantLocation from '@/components/restaurant/RestaurantLocation'

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface ApiPhoto {
  id: number;
  object_id: number;
  photo_url: string;
  purpose: string; // ✅ Added purpose field
}

interface ApiMenu {
  id: number;
  name: string;
  description: string | null;
  price: string;
  category: number;
  category_name?: string;
  status: boolean;
  photos?: ApiPhoto[];
}

interface ApiRestaurant {
  id: number;
  name: string;
  view_count: number;
  availability?: string | null;
  address: string;
  city: string;
  zip?: string | null;
  photos: ApiPhoto[];
  categories: { id: number; name: string; status: boolean }[];
  menus: ApiMenu[];
  status?: boolean;
  custom_domain?: string | null;
  custom_domain_verified?: boolean;
  seo?: {
    title?: string;
    meta_title?: string;
    meta_description?: string;
    description?: string;
    keywords?: string[];
    canonical_url?: string;
    robots?: string;
    json_ld?: any;
    open_graph?: Record<string, string>;
    twitter?: Record<string, string>;
  };
}

interface SlugResult {
  id: number;
  custom_domain?: string | null;
  custom_domain_verified?: boolean;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function resolveUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

// Returns id + custom_domain from list API (list API has custom_domain field)
async function getRestaurantIdBySlug(slug: string): Promise<SlugResult | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/?status=true&page_size=1000`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.results ?? [];
    const found = list.find((r: any) => toSlug(r.name) === slug);
    if (!found) return null;
    return {
      id: found.id,
      custom_domain: found.custom_domain ?? null,
      custom_domain_verified: found.custom_domain_verified ?? false,
    };
  } catch {
    return null;
  }
}

async function getRestaurantDetail(id: number): Promise<ApiRestaurant | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/${id}/`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const result = await getRestaurantIdBySlug(slug);
  if (!result) return { title: 'Restaurant Not Found' };

  const restaurant = await getRestaurantDetail(result.id);
  if (!restaurant) return { title: 'Restaurant Not Found' };

  const seo = restaurant.seo;
  
  // ✅ Find cover photo from photos array
  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover');
  const coverPhotoUrl = seo?.open_graph?.['og:image'] ?? resolveUrl(coverPhoto?.photo_url) ?? resolveUrl(restaurant.photos?.[0]?.photo_url);
  const pageUrl = seo?.canonical_url ?? '';

  return {
    title: seo?.meta_title ?? seo?.title,
    description: seo?.meta_description ?? seo?.description,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: seo?.open_graph?.['og:title'],
      description: seo?.open_graph?.['og:description'],
      type: 'website',
      url: seo?.open_graph?.['og:url'] ?? pageUrl,
      siteName: seo?.open_graph?.['og:site_name'],
      ...(coverPhotoUrl && {
        images: [{ url: coverPhotoUrl, width: 1200, height: 630, alt: restaurant.name }],
      }),
    },
    twitter: {
      card: seo?.twitter?.['twitter:card'] as any ?? 'summary_large_image',
      title: seo?.twitter?.['twitter:title'],
      description: seo?.twitter?.['twitter:description'],
      ...(seo?.twitter?.['twitter:image'] && {
        images: [seo.twitter['twitter:image']],
      }),
    },
    alternates: { canonical: pageUrl },
    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function RestaurantPage({ params }: PageProps) {
  const { slug } = await params;

  const result = await getRestaurantIdBySlug(slug);
  if (!result) return notFound();

  if (result.custom_domain && result.custom_domain_verified === true) {
    redirect(`https://${result.custom_domain}`);
  }

  const restaurant = await getRestaurantDetail(result.id);
  if (!restaurant) return notFound();

  // ✅ Find cover photo and logo from the photos array
  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover');
  const logoPhoto = restaurant.photos?.find(p => p.purpose === 'logo');

  // ✅ Use cover photo for hero section, fallback to first photo or placeholder
  const restaurantImage =
    resolveUrl(coverPhoto?.photo_url) ??
    resolveUrl(restaurant.photos?.[0]?.photo_url) ??
    '/placeholder-restaurant.jpg';

  const categoryMap = Object.fromEntries(
    (restaurant.categories ?? []).map((cat: any) => [cat.id, cat.name])
  );

  const activeMenus = (restaurant.menus ?? []).filter((item) => item.status);

  const menuItems = activeMenus.map((item) => {
    const nestedPhotoUrl = item.photos?.[0]?.photo_url ?? null;
    return {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: parseFloat(item.price),
      image: resolveUrl(nestedPhotoUrl),
      category: item.category_name || categoryMap[item.category] || 'Other',
    };
  });

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <ScrollToTop />
      {restaurant.seo?.json_ld && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurant.seo.json_ld) }}
        />
      )}

      {/* Hero Section */}
      <div className="relative h-[60vh] min-h-150 w-full overflow-hidden">
        <Image
          src={restaurantImage}
          alt={restaurant.name}
          fill
          priority
          style={{ objectFit: 'cover' }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(to top, rgba(13,27,42,0.92) 0%, rgba(13,27,42,0.35) 55%, transparent 100%)',
          }}
        />
        
      

        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 md:p-12">
          <h1
            className="text-3xl sm:text-5xl md:text-7xl font-bold text-white"
            style={{
              lineHeight: 1.1,
              marginBottom: 16,
              textShadow: '0 2px 12px rgba(0,0,0,0.5)',
            }}
          >
            {restaurant.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {restaurant.view_count > 0 && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-secondary text-white shadow-md">
                <Eye size={13} />
                {restaurant.view_count >= 1000
                  ? `${(restaurant.view_count / 1000).toFixed(1)}k views`
                  : `${restaurant.view_count} views`}
              </span>
            )}
            {restaurant.availability && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-accent text-primary shadow-md">
                🕒 {restaurant.availability}
              </span>
            )}
            {restaurant.address && (
              <span
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium text-white"
                style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}
              >
                📍 {restaurant.address}{restaurant.city ? `, ${restaurant.city}` : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      <RestaurantAbout restaurant={restaurant} />
<RestaurantLocation restaurant={restaurant} />

      <div className="max-w-325 mx-auto px-4 sm:px-6 pt-6 pb-16 sm:pb-20">
        <RestaurantTabs
          menuItems={menuItems}
          restaurantId={result.id}
        />
      </div>
    </div>
  );
}