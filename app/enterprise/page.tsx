import { headers } from 'next/headers'
import type { Metadata } from 'next'
import { fetchRestaurantById } from '@/lib/restaurant'
import { enterpriseCanonical } from '@/lib/seo'
import { MapPin, Clock, Phone } from 'lucide-react'
import EnterpriseGalleryCarousel from "./_components/EnterpriseGalleryCarousel";
import EnterpriseAbout from "./_components/EnterpriseAbout";
import EnterpriseHeroSlider from "./_components/EnterpriseHeroSlider";
import EnterpriseLocation from "./_components/EnterpriseLocation";
import EnterpriseCta from "./_components/EnterpriseCta";
function resolveUrl(url: string, base: string): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`
}


export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers()
  const restaurantId = headersList.get('x-restaurant-id')
  if (!restaurantId) return { title: 'Restaurant' }

  const restaurant = await fetchRestaurantById(restaurantId)
  const host = headersList.get('host') ?? ''
  const name = restaurant?.name ?? 'Restaurant'
  const city = restaurant?.city ?? ''
  const seo = restaurant?.seo

  const pageUrl = enterpriseCanonical(host, '/')
  const title = seo?.meta_title ?? seo?.title ?? `${name}${city ? ` in ${city}` : ''} | Menu, Reviews & QR Ordering`
  const description = seo?.meta_description ?? seo?.description ?? `Visit ${name}${city ? ` in ${city}` : ''}: menu, photos, reviews and QR ordering.`
  const coverPhoto =
    seo?.open_graph?.['og:image'] ??
    (restaurant?.photos?.[0]?.photo_url
      ? resolveUrl(restaurant.photos[0].photo_url, process.env.NEXT_PUBLIC_API_URL ?? '')
      : '')

  return {
    title,
    description,
    keywords: seo?.keywords ?? [name, city, 'restaurant', 'menu', 'QR ordering'].filter(Boolean),
    openGraph: {
      title: seo?.open_graph?.['og:title'] ?? title,
      description: seo?.open_graph?.['og:description'] ?? description,
      type: 'website',
      url: pageUrl,
      siteName: name,
      ...(coverPhoto && { images: [{ url: coverPhoto, width: 1200, height: 630, alt: name }] }),
    },
    twitter: {
      card: (seo?.twitter?.['twitter:card'] as 'summary' | 'summary_large_image') ?? 'summary_large_image',
      title: seo?.twitter?.['twitter:title'] ?? title,
      description: seo?.twitter?.['twitter:description'] ?? description,
      ...(seo?.twitter?.['twitter:image'] && { images: [seo.twitter['twitter:image']] }),
    },
    alternates: { canonical: pageUrl },
    robots: seo?.robots ?? 'index,follow',
  }
}
export default async function EnterpriseHomePage() {
  const headersList = await headers()
  const restaurantId = headersList.get('x-restaurant-id')
    if (!restaurantId) return <div>Restaurant not found</div>

  let restaurant;
  try {
    restaurant = await fetchRestaurantById(restaurantId)
  } catch (err) {
    console.error('Failed to fetch restaurant for enterprise page:', err)
    return <div className="min-h-screen flex items-center justify-center"><p className="text-gray-500">Failed to load restaurant. Please try again later.</p></div>
  }
  if (!restaurant || restaurant.error) {
    return <div className="min-h-screen flex items-center justify-center"><p className="text-gray-500">Restaurant not found or unavailable.</p></div>
  }

  // Fetch branches for this brand
  let branches: { id: number; name: string; address: string; city: string; latitude?: string | number | null; longitude?: string | number | null }[] = [];
  try {
    const branchRes = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant/public-branches/?brand=${restaurantId}`,
      { cache: 'no-store' }
    );
    if (branchRes.ok) {
      branches = await branchRes.json();
    }
  } catch {}

  const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? ''
  let sliderPhotos: { id: number; photo_url: string; alt: string }[] = []
  try {
    

const res = await fetch(
  `${BASE_URL}/api/v1/photo/?type=restaurant&purpose=slider&object_id=${restaurantId}&page_size=10`,
  { cache: 'no-store' }
)

    if (res.ok) {
      const data = await res.json()
      sliderPhotos = (data.results ?? []).map((p: any) => ({
        id: p.id,
        photo_url: resolveUrl(p.photo_url, BASE_URL),
        alt: p.alt ?? '',
        purpose: p.purpose ?? 'slider',
      }))
    }
  } catch {}
 
  let galleryPhotos: { id: number; photo_url: string }[] = []
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/photo/?type=restaurant&object_id=${restaurantId}&page_size=8`,
      { cache: 'no-store' }
    )
    if (res.ok) {
      const data = await res.json()
      galleryPhotos = data.results ?? []
    }
  } catch {}
 
  if (galleryPhotos.length === 0) {
    galleryPhotos = (restaurant?.photos ?? []).slice(0, 8)
  }
   return (
    <>
    {/* <Navbar restaurant={restaurant} /> */}
     <div className="min-h-screen bg-white">
 
      <EnterpriseHeroSlider
        photos={sliderPhotos}
        restaurant={{
          name: restaurant?.name,
          city: restaurant?.city,
          amenities: restaurant?.amenities,
        }}
      />
 
      <section className="bg-gray-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-gray-700">
          {restaurant?.address && (
            <div className="flex items-center gap-3 py-2 md:py-0">
              <MapPin size={18} className="text-accent-400 shrink-0" />
              <div>
                <p className="text-xs text-secondary">Location</p>
                <p className="text-sm font-medium">{restaurant.address}, {restaurant.city}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3 py-2 md:py-0 md:px-6">
            <Clock size={18} className="text-accent-400 shrink-0" />
            <div>
              <p className="text-xs text-secondary">Hours</p>
              <p className="text-sm font-medium">{restaurant?.availability ?? 'Open Daily'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 py-2 md:py-0 md:px-6">
            <Phone size={18} className="text-accent-400 shrink-0" />
            <div>
              <p className="text-xs text-secondary">Reservations</p>
              <p className="text-sm font-medium">Book online or call us</p>
            </div>
          </div>
        </div>
      </section>
 
      <EnterpriseAbout
        restaurant={restaurant}
        coverPhotoUrl={sliderPhotos[0]?.photo_url ?? null}
      />
       <EnterpriseLocation restaurant={restaurant} branches={branches} />

      {galleryPhotos.length > 0 && (
        <EnterpriseGalleryCarousel
          photos={galleryPhotos}
          restaurantName={restaurant?.name ?? ''}
          totalCount={galleryPhotos.length}
        />
      )}
 
      {/* ── CTA ── */}
      <EnterpriseCta restaurant={restaurant} />
 <div className="w-full h-px bg-gradient-to-r from-transparent via-white to-transparent my-2"></div>  

    </div>     
  </>
  )
}