
import { notFound } from 'next/navigation';
import RestaurantNavbar from '@/components/restaurant/RestaurantNavbar';
import { getRestaurantBySlug, getRestaurantDetail } from '@/lib/restaurant';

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

  return (
    <div style={{ background: '#faf8f5', minHeight: '100vh' }}>
      <RestaurantNavbar restaurant={restaurant} slug={slug} />
      
      {children}
  </div>
  );
}