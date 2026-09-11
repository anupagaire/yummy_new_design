import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, MapPin, Clock, Phone } from 'lucide-react';
import { enterpriseCanonical } from '@/lib/seo';
import EnterpriseGalleryCarousel from '../../_components/EnterpriseGalleryCarousel';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

function resolveUrl(url: string, base: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function getBranchDetail(branchId: number) {
  try {
    const res = await fetch(`${BASE_URL}/api/v1/restaurant/public-branch-detail/?id=${branchId}`, {
      cache: 'no-store',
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
      { cache: 'no-store' }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? data ?? []).filter((item: any) => item.status);
  } catch {
    return [];
  }
}

export default async function EnterpriseBranchPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = await params;
  const headersList = await headers();
  const restaurantId = headersList.get('x-restaurant-id');
  const host = headersList.get('host') ?? '';

  const branch = await getBranchDetail(Number(branchId));
  if (!branch) return notFound();

  let menuItems = await getBranchMenu(Number(branchId));
  // Fallback: if branch has no own menu items, try the parent brand
  if (menuItems.length === 0 && restaurantId) {
    menuItems = await getBranchMenu(Number(restaurantId));
  }
  const photos = branch.photos ?? [];

  const coverPhoto = branch.photos?.find((p: any) => p.purpose === 'cover');
  const coverPhotoUrl = coverPhoto?.photo_url
    ? resolveUrl(coverPhoto.photo_url, BASE_URL)
    : '/placeholder-restaurant.jpg';

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Back link */}
      <div className="absolute top-6 left-6 z-10">
        <Link
          href="/"
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md text-white text-sm font-medium hover:bg-white/20 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
      </div>

      {/* Hero */}
      <div className="relative h-[50vh] min-h-80 w-full overflow-hidden">
        <Image src={coverPhotoUrl} alt={branch.name} fill priority style={{ objectFit: 'cover' }} />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/40 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
          <h1 className="text-3xl sm:text-5xl font-bold font-serif mb-3">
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

      {/* Branch Info Bar */}
      <section className="bg-gray-800">
        <div className="max-w-6xl mx-auto px-6 py-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {branch.address && (
            <div className="flex items-center gap-3">
              <MapPin size={18} className="text-accent-400 shrink-0" />
              <div>
                <p className="text-xs text-secondary">Location</p>
                <p className="text-sm font-medium">{branch.address}, {branch.city}</p>
              </div>
            </div>
          )}
          {branch.availability && (
            <div className="flex items-center gap-3">
              <Clock size={18} className="text-accent-400 shrink-0" />
              <div>
                <p className="text-xs text-secondary">Hours</p>
                <p className="text-sm font-medium">{branch.availability}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Menu */}
      {menuItems.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 py-12">
          <h2 className="text-2xl font-bold mb-6">Menu</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {menuItems.map((item: any) => {
              const photoUrl = item.photos?.[0]?.photo_url;
              return (
                <div key={item.id} className="bg-gray-800 rounded-2xl overflow-hidden">
                  {photoUrl && (
                    <div className="relative h-40 w-full">
                      <Image src={resolveUrl(photoUrl, BASE_URL)} alt={item.name} fill className="object-cover" />
                    </div>
                  )}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{item.name}</h3>
                      <span className="text-sm font-bold text-accent whitespace-nowrap">Rs. {item.price_with_vat ?? item.price}</span>
                    </div>
                    {item.description && (
                      <p className="text-sm text-gray-400 mt-1 line-clamp-2">{item.description}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gallery */}
      {photos.length > 0 && (
        <section className="py-12">
          <div className="max-w-6xl mx-auto px-6">
            <h2 className="text-2xl font-bold mb-6">Gallery</h2>
          </div>
          <EnterpriseGalleryCarousel
            photos={photos.map((p: any) => ({
              id: p.id,
              photo_url: resolveUrl(p.photo_url, BASE_URL),
            }))}
            restaurantName={branch.name}
            totalCount={photos.length}
          />
        </section>
      )}
    </div>
  );
}
