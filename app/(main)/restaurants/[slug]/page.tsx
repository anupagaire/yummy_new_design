import RestaurantTabs from '@/components/home/RestaurantTabs';
import type { Metadata } from 'next';
import RestaurantAbout from '@/components/restaurant/RestaurantAbout';
import RestaurantHero from '@/components/restaurant/RestaurantHero';
import { notFound, redirect } from 'next/navigation';
import ScrollToTop from '@/components/ScrollToTop';
import RestaurantLocation from '@/components/restaurant/RestaurantLocation';
import TopRatedSection from '@/components/menu/TopRatedSection';

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface ApiPhoto {
  id: number;
  object_id: number;
  photo_url: string;
  purpose: string;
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
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/?status=true&page_size=1000`,
       {
       next: { revalidate: 3600 },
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
    const [restaurantRes, categoriesRes, menusRes] = await Promise.all([
      fetch(`${BASE_URL}/api/v1/restaurant/${id}/`, { cache: 'no-store' }),
      fetch(`${BASE_URL}/api/v1/category/?restaurant=${id}&page_size=100`, { cache: 'no-store' }),
      fetch(`${BASE_URL}/api/v1/menu/?restaurant=${id}&page_size=200`, { cache: 'no-store' }),
    ]);
    if (!restaurantRes.ok) return null;
    const restaurant = await restaurantRes.json();
    const categoriesData = categoriesRes.ok ? await categoriesRes.json() : { results: [] };
    const menusData = menusRes.ok ? await menusRes.json() : { results: [] };
    return {
      ...restaurant,
      categories: categoriesData.results ?? [],
      menus: menusData.results ?? [],
    };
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

  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover');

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

      {/* Hero Section — client component, handles motion/parallax itself */}
      <RestaurantHero restaurant={restaurant} restaurantImage={restaurantImage} />

      <RestaurantAbout restaurant={restaurant} />
       <div className="max-w-325 mx-auto px-4 sm:px-6 pt-6 pb-16 sm:pb-20">
        <RestaurantTabs
          menuItems={menuItems}
          restaurantId={result.id}
        />
      </div>
      <RestaurantLocation restaurant={restaurant} />

     
    </div>
  );
}