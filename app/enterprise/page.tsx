import { headers } from 'next/headers'
import type { Metadata } from 'next'
import { fetchRestaurantById } from '@/lib/restaurant'
import { enterpriseCanonical } from '@/lib/seo'
import { MapPin, Clock, Phone, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import EnterpriseGalleryCarousel from "./_components/EnterpriseGalleryCarousel";
import EnterpriseAbout from "./_components/EnterpriseAbout";
import EnterpriseHeroSlider from "./_components/EnterpriseHeroSlider";
import EnterpriseLocation from "./_components/EnterpriseLocation";
import { motion, Variants } from 'framer-motion'
import { Ticket, CalendarCheck, Crown } from 'lucide-react'
function resolveUrl(url: string, base: string): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`
}

 const fadeUp: Variants = {
  hidden: {
    opacity: 0,
    y: 40,
  },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: "easeOut",
    },
  },
};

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

  const restaurant = await fetchRestaurantById(restaurantId)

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
       <EnterpriseLocation restaurant={restaurant} />

      {galleryPhotos.length > 0 && (
        <EnterpriseGalleryCarousel
          photos={galleryPhotos}
          restaurantName={restaurant?.name ?? ''}
          totalCount={galleryPhotos.length}
        />
      )}
 
      {/* ── CTA ── */}
      <section className="px-5 sm:px-10 lg:px-20 pb-14 lg:pb-20 pt-4">
  <div className="max-w-6xl mx-auto">
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      custom={0}
      className="relative rounded-3xl overflow-hidden bg-primary grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr]"
    >
      
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-secondary/10 rounded-full blur-3xl pointer-events-none" />

      {/* LEFT — info */}
      <div className="relative px-8 sm:px-12 py-14 lg:py-4 flex flex-col justify-center">
        <div className="inline-flex items-center gap-2 mb-5">
          <Ticket className="w-4 h-4 text-accent-500" />
          <span className="text-white/60 text-[10px] tracking-[0.4em] uppercase">Table Reservation</span>
        </div>
        <h3 className="font-secondary text-3xl sm:text-4xl lg:text-5xl font-light text-white leading-tight mb-4">
          Ready to Dine <span className="text-accent-500">With Us?</span>
        </h3>
        <p className="text-white/60 text-base font-light leading-relaxed max-w-md">
          Book your table and enjoy a memorable dining experience
          {restaurant.city && (
            <>
              {' '}in <span className="text-white font-medium">{restaurant.city}</span>
            </>
          )}
          .
        </p>
        <p className="text-white/35 text-xs tracking-wide mt-4">{restaurant.name}</p>
      </div>

      {/* perforation divider */}
      <div className="relative hidden lg:flex flex-col items-center justify-between py-6">
        <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mt-2" />
        <div className="flex-1 border-l-2 border-dashed border-white/15" />
        <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mb-2" />
      </div>
      <div className="relative lg:hidden flex items-center px-8">
        <span className="w-3 h-3 rounded-full bg-[#FDF8F0] -ml-[38px]" />
        <div className="flex-1 border-t-2 border-dashed border-white/15" />
        <span className="w-3 h-3 rounded-full bg-[#FDF8F0] -mr-[38px]" />
      </div>

      {/* RIGHT — stub / action */}
      <div className="relative px-8 sm:px-12 py-14 flex flex-col justify-center items-start lg:items-center text-left lg:text-center gap-5">
        <CalendarCheck className="w-8 h-8 text-accent-500" />
        <p className="text-white/50 text-sm max-w-[220px]">
          Tear off and reserve — seats fill quickly on weekends.
        </p>
        <Link
          href="/menu"
          className="group relative inline-flex items-center justify-center gap-2 px-9 py-3.5 rounded-full text-sm font-semibold text-primary bg-accent-500 transition-all duration-300 hover:scale-[1.04] hover:shadow-lg hover:shadow-accent-500/30"
        >
          <Crown className="w-4 h-4" />
          Reserve Your Table
          <ChevronRight size={16} />
        </Link>
      </div>
    </motion.div>
  </div>
</section>
 <div className="w-full h-px bg-gradient-to-r from-transparent via-white to-transparent my-2"></div>  

    </div>     
  </>
  )
}