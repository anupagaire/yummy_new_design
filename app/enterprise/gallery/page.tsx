import { fetchRestaurantById } from '@/lib/restaurant'
import { headers } from 'next/headers'
import type { Metadata } from 'next'

import EnterprisePhotoGallery from './../_components/EnterprisePhotoGallery'
import Link from 'next/link'
import { enterpriseCanonical } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers()
  const restaurantId = headersList.get('x-restaurant-id')
  if (!restaurantId) return { title: 'Gallery - Restaurant Not Found' }

  const restaurant = await fetchRestaurantById(restaurantId)
  const host = headersList.get('host') ?? ''
  const name = restaurant?.name ?? 'Restaurant'
  const pageUrl = enterpriseCanonical(host, '/gallery')
  const coverPhoto =
    restaurant?.seo?.open_graph?.['og:image'] ??
    (restaurant?.photos?.[0]?.photo_url
      ? (restaurant.photos[0].photo_url.startsWith('http')
          ? restaurant.photos[0].photo_url
          : `${process.env.NEXT_PUBLIC_API_URL ?? ''}${restaurant.photos[0].photo_url.startsWith('/') ? '' : '/'}${restaurant.photos[0].photo_url}`)
      : null)

  return {
    title: `${name} - Gallery`,
    description: `View all photos of ${name}`,
    keywords: [name, 'gallery', 'restaurant photos', 'dining'].filter(Boolean),
    openGraph: {
      title: `${name} Gallery`,
      description: `View all photos of ${name}`,
      type: 'website',
      url: pageUrl,
      siteName: name,
      ...(coverPhoto && { images: [{ url: coverPhoto, width: 1200, height: 630, alt: `${name} Gallery` }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${name} Gallery`,
      description: `View all photos of ${name}`,
      ...(coverPhoto && { images: [coverPhoto] }),
    },
    alternates: { canonical: pageUrl },
    robots: 'index,follow',
  }
}

export default async function EnterpriseGalleryPage() {
    const headersList = await headers()
    const restaurantId = headersList.get('x-restaurant-id')

    if (!restaurantId) return <div>Restaurant not found</div>




  const restaurant = await fetchRestaurantById(restaurantId)
  if (!restaurant) return <div>Not found</div>

  const BASE_URL = process.env.NEXT_PUBLIC_API_URL
  let photos = restaurant.photos ?? []

  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/photo/?type=restaurant&object_id=${restaurantId}&page_size=100`,
      { cache: 'no-store' }
    )
    if (res.ok) {
      const data = await res.json()
      if (data.results?.length > 0) photos = data.results
    }
  } catch {}

  return (
    <div>

      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #1a0f0a, #2d1810)', padding: '48px 24px 32px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <Link href="/" style={{ color: 'rgba(255,255,255,0.6)', fontSize: '14px', marginBottom: '16px', display: 'block' }}>
            ← Back to Home
          </Link>
          <h1 style={{ color: 'white', fontSize: '36px', fontWeight: 'bold' }}>
            {restaurant.name} Gallery
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.6)', marginTop: '8px' }}>
            {photos.length} photos
          </p>
        </div>
      </div>

      {/* Gallery */}
      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '40px 24px' }}>
        <EnterprisePhotoGallery
          photos={photos}
          restaurantName={restaurant.name}
          perPage={12}
        />
      </div>

    </div>
  )
}