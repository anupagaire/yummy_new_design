import { notFound } from 'next/navigation';
import RestaurantNavbar from '@/components/restaurant/RestaurantNavbar';
import { getRestaurantBySlug, getRestaurantDetail } from '@/lib/restaurant';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

async function getBranchCount(brandId: number): Promise<number> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant/public-branches/?brand=${brandId}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return 0;
    const data = await res.json();
    return Array.isArray(data) ? data.length : 0;
  } catch {
    return 0;
  }
}

// 🔽 Helper function - यहाँ पनि राख्न सक्नुहुन्छ
async function checkPageExists(restaurantId: number, type: 'about' | 'services') {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant-site/restaurant/${restaurantId}/${type}/`,
      { cache: 'no-store' }
    );
    if (!res.ok) return false;
    const data = await res.json();
    return data && data.id && data.is_published === true;
  } catch {
    return false;
  }
}

export default async function RestaurantSlugLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getRestaurantBySlug(slug);
  if (!result) return notFound();

  const restaurant = await getRestaurantDetail(result.id);
  if (!restaurant) return notFound();

  // 🔽 Check both pages + branch count
  const [hasAbout, hasServices, branchCount] = await Promise.all([
    checkPageExists(result.id, 'about'),
    checkPageExists(result.id, 'services'),
    getBranchCount(result.id),
  ]);

  return (
    <div style={{ background: '#faf8f5', minHeight: '100vh' }}>
      <RestaurantNavbar 
        restaurant={restaurant} 
        slug={slug}
        hasAbout={hasAbout}
        hasServices={hasServices}
        branchCount={branchCount}
      />
      
      {children}
    </div>
  );
}