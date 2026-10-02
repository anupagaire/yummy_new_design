'use client'
import Link from 'next/link'
import RestaurantPhotoSlider from './RestaurantPhotoSlider'
import {
  MapPin,Utensils,  ChevronRight,
  Star,  Users,  Leaf,  Award,  Coffee, BedDouble,  Heart,
  Crown,  Shield,  Truck,  Ticket,  Quote,  Check,  CalendarCheck,
} from 'lucide-react'
import Image from 'next/image'
import TopRatedSectionClient from '@/components/menu/TopRatedSection';
import { motion, type Variants } from "framer-motion";
import { toSlug } from '@/lib/slug';
import { amenityList } from '@/lib/amenities';

const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.6 } },
};
 
const fadeUp: Variants = {
  hidden: {
    opacity: 0,
    y: 14,
  },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      delay: i * 0.04,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.93 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
}

const stampIn: Variants = {
  hidden: { opacity: 0, scale: 0.6, rotate: -18 },
  show: {
    opacity: 1,
    scale: 1,
    rotate: -8,
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.5 },
  },
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

interface RestaurantAboutProps {
  restaurant: {
    id: number;
    name: string
    address: string
    city: string
    zip?: string | null
    availability?: string | null
    description?: string | null
    amenities?: string | string[] | null
    venue_type?: 'restaurant' | 'hotel'
    table_count?: number | null
    room_count?: number | null
    accepts_online_orders?: boolean
    rating_average?: string | number | null
    rating_count?: number | null
    photos?: { id: number; photo_url: string; purpose?: string }[]
  }
  addToCart?: (item: any, options?: any[]) => void
  getQty?: (itemId: string | number) => number
  updateQty?: (cartKey: string, delta: number) => void
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null
  if (url.startsWith('http')) return url
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

const TicketNotches = () => (
  <>
    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FDF8F0]" />
    <span className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FDF8F0]" />
  </>
)

// ── MAIN COMPONENT ──
export default function RestaurantAbout({ restaurant, addToCart, getQty, updateQty }: RestaurantAboutProps) {
  const locationParts = [restaurant.address, restaurant.zip].filter(Boolean)
  const slug = toSlug(restaurant.name)

  const galleryPhotos = restaurant.photos?.filter((p) => p.purpose === 'gallery') ?? []
  const homeGalleryPhotos = galleryPhotos.slice(0, 6)

  const imageUrl = resolvePhoto(galleryPhotos[0]?.photo_url)

  // ── STATIC PILLARS ──
  const pillars = [
    {
      icon: Star,
      no: '01',
      label: 'Authentic Flavors',
      desc: 'Traditional recipes passed through generations with a modern touch.',
    },
    {
      icon: Users,
      no: '02',
      label: 'Expert Chefs',
      desc: 'Our culinary masters craft each dish with precision and passion.',
    },
    {
      icon: Leaf,
      no: '03',
      label: 'Fresh Ingredients',
      desc: 'Sourced daily from local farms for the freshest, highest quality produce.',
    },
    {
      icon: Award,
      no: '04',
      label: 'Premium Quality',
      desc: 'Every detail perfected to deliver an exceptional dining experience.',
    },
  ]

  // ── REAL AMENITIES ──
  // The API stores amenities as a JSON list (e.g. ["WiFi", "Parking"]), but
  // legacy/admin free-text submissions can be a delimited string. `amenityList`
  // normalises both shapes into a clean, de-duplicated string[].
  const amenities = amenityList(restaurant.amenities)

  const isHotel = restaurant.venue_type === 'hotel'
  const locationCount = isHotel ? restaurant.room_count : restaurant.table_count

  const ratingAverage = Number(restaurant.rating_average ?? 0) || 0
  const ratingCount = Number(restaurant.rating_count ?? 0) || 0
  const hasRating = ratingCount > 0 && ratingAverage > 0

  // ── STATS (real data only) ──
  const stats: { value: string; label: string; icon: typeof Star }[] = []
  if (typeof locationCount === 'number' && locationCount > 0) {
    stats.push({
      value: String(locationCount),
      label: isHotel ? 'Rooms' : 'Tables',
      icon: isHotel ? BedDouble : Coffee,
    })
  }
  if (hasRating) {
    stats.push({ value: `${ratingAverage.toFixed(1)}★`, label: 'Rated', icon: Star })
  }

  // ── VALUE PROPOSITIONS (derived from real restaurant data) ──
  const valueProps: { icon: typeof Star; label: string; desc: string }[] = []
  if (restaurant.accepts_online_orders) {
    valueProps.push({
      icon: Truck,
      label: 'Order Online',
      desc: `Order from ${restaurant.name} for delivery or pickup, straight from the menu.`,
    })
  }
  if (isHotel && typeof restaurant.room_count === 'number' && restaurant.room_count > 0) {
    valueProps.push({
      icon: BedDouble,
      label: 'Rooms Available',
      desc: `Stay and dine under one roof — ${restaurant.room_count} rooms available.`,
    })
  }
  if (amenities.length > 0) {
    valueProps.push({
      icon: Shield,
      label: 'On-site Amenities',
      desc: amenities.slice(0, 3).join(' · '),
    })
  }
  if (hasRating) {
    valueProps.push({
      icon: Heart,
      label: 'Guest Rated',
      desc: `Rated ${ratingAverage.toFixed(1)}/5 by ${ratingCount} ${ratingCount === 1 ? 'guest' : 'guests'}.`,
    })
  }

  return (
    <div className="overflow-hidden bg-[#FDF8F0] text-primary">
      {/* ── SECTION 1: HERO ABOUT ── */}
      <section className="relative px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-4 overflow-hidden">
        {/* Background decorations */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-accent/[0.06] to-transparent" />
          <div className="absolute -bottom-24 -left-24 w-105 h-105 rounded-full blur-[110px] bg-secondary/[0.06]" />
          <div className="absolute top-24 right-24 w-40 h-40 border border-primary/[0.06] rounded-full hidden lg:block" />
          <svg className="absolute top-10 left-1/2 -translate-x-1/2 opacity-[0.04]" width="900" height="2" viewBox="0 0 900 2">
            <line x1="0" y1="1" x2="900" y2="1" stroke="primary" strokeWidth="2" strokeDasharray="2 10" />
          </svg>
        </div>

        <div className="relative max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center">
            {/* LEFT — Text */}
            <div className="flex flex-col gap-5 sm:gap-7">
                <>
                  <div>
                    <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-2 sm:mb-4">
                      Welcome To{' '}
                      <span className="text-red-500 italic relative">
                        {restaurant.name}
                      </span>
                    </h2>
                  </div>

                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={3}
                    className="relative pl-5 sm:pl-7"
                  >
                    <Quote className="absolute -left-0 top-0 w-4 h-4 sm:w-5 sm:h-5 text-accent fill-accent/20" />
                    <p className="text-sm sm:text-base lg:text-lg font-light leading-relaxed text-primary/70 max-w-lg italic">
                      {restaurant.description ||
                        `Experience authentic flavors and warm hospitality in the heart of ${restaurant.city}. We're passionate about serving delicious food made with fresh, quality ingredients.`}
                    </p>
                  </motion.div>

                  {/* Location */}
                  {locationParts.length > 0 && (
                    <motion.div
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="show"
                      viewport={{ once: true }}
                      custom={4}
                      className="inline-flex items-center gap-2 sm:gap-3 self-start px-3 sm:px-4 py-2 sm:py-2.5 rounded-full bg-white border border-primary/10 hover:border-accent/50 transition-all duration-300 shadow-sm"
                    >
                      <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-secondary shrink-0" />
                      <span className="text-xs sm:text-sm text-primary/70">{locationParts.join(', ')}</span>
                    </motion.div>
                  )}

                  {/* Stats with icons — rendered only for data we actually have */}
                  {stats.length > 0 && (
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={5}
                    className="flex items-center gap-0 pt-1 sm:pt-2"
                  >
                    {stats.map((stat, i) => {
                      const Icon = stat.icon
                      return (
                        <div key={i} className="flex items-center group">
                          <div className={`${i > 0 ? 'pl-4 sm:pl-6 lg:pl-8' : ''} ${i < stats.length - 1 ? 'pr-4 sm:pr-6 lg:pr-8' : ''}`}>
                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent" />
                              <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-primary font-serif">
                                {stat.value}
                              </div>
                            </div>
                            <div className="text-[8px] sm:text-[10px] font-bold tracking-widest uppercase text-primary/35 mt-0.5">
                              {stat.label}
                            </div>
                          </div>
                          {i < stats.length - 1 && <div className="h-8 sm:h-10 w-px bg-primary/10" />}
                        </div>
                      )
                    })}
                  </motion.div>
                  )}

                  {/* CTAs */}
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={6}
                    className="flex flex-wrap gap-2 sm:gap-3 pt-0.5 sm:pt-1"
                  >
                    <Link
                      href={`/restaurants/${slug}/menu`}
                      className="group relative inline-flex items-center gap-1.5 sm:gap-2 px-5 sm:px-8 py-2.5 sm:py-3.5 rounded-full text-xs sm:text-sm font-semibold text-primary bg-accent transition-all duration-300 hover:scale-[1.03] hover:shadow-lg hover:shadow-accent/30"
                    >
                      <Utensils className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Explore Our Menu
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </motion.div>
                </>
            </div>

            {/* RIGHT — Image */}
            <motion.div
              variants={scaleIn}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="relative w-full"
            >
                <div className="relative w-full aspect-[4/5] max-h-[580px] rounded-[2rem] overflow-hidden border-4 border-white shadow-2xl shadow-primary/10 group">
                  {imageUrl ? (
                    <Image
                      src={imageUrl}
                      alt={restaurant.name}
                      fill
                      className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
                      priority
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary to-primary/80">
                      <span className="text-6xl sm:text-8xl opacity-30">🍽️</span>
                    </div>
                  )}

                  {/* Gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />
                </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 py-4 lg:py-10">
        <div className="max-w-7xl mx-auto">
          <TopRatedSectionClient 
            restaurantId={restaurant.id} 
            slug={slug} 
            limit={6} 
            acceptsOnlineOrders={restaurant.accepts_online_orders !== false}
            addToCart={addToCart}
            getQty={getQty}
            updateQty={updateQty}
          />
        </div>
      </section>
    
      <section className="px-4 sm:px-6 lg:px-8 py-2 sm:py-14 lg:py-14">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10 sm:mb-16"
          >
            <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900">
              What Makes Us{' '}
              <span className="italic" style={{ color: '#e11d48' }}>
                Special
              </span>
            </h2>
          </motion.div>
 
            <motion.div
              variants={fadeIn}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 pt-2"
            >
              {pillars.map((p, i) => {
                const Icon = p.icon;
                const ticketNo = String(i + 1).padStart(2, '0');
                return (
                  <motion.div
                    key={i}
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={i + 1}
                    className="group relative"
                  >
                    <div
                      className="relative rounded-lg px-4 sm:px-5 pt-6 sm:pt-8 pb-5 sm:pb-6 border border-primary/8 shadow-sm transition-all duration-300 group-hover:shadow-xl group-hover:-translate-y-1.5 group-hover:rotate-[-0.6deg]"
                      style={{ background: '#fffdf9' }}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-1.5 rounded-t-lg"
                        style={{ background: 'linear-gradient(90deg, #e11d48, rgba(225,29,72,0.3))' }}
                      />
 
                      <TicketNotches />
 
                      <span
                        className="absolute top-3 right-3 sm:top-3.5 sm:right-4 text-[8px] sm:text-[10px] font-bold tracking-widest"
                        style={{ color: 'rgba(17,24,39,0.28)', fontFamily: "'Courier New', monospace" }}
                      >
                        NO.{ticketNo}
                      </span>
 
                      <div
                        className="w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center mb-3 sm:mb-4 transition-transform duration-300 group-hover:rotate-[8deg]"
                        style={{
                          background: 'rgba(225,29,72,0.08)',
                          border: '1.5px dashed rgba(225,29,72,0.35)',
                        }}
                      >
                        <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" style={{ color: '#e11d48' }} strokeWidth={1.75} />
                      </div>
 
                      <div
                        className="border-b border-dashed mb-3 sm:mb-4"
                        style={{ borderColor: 'rgba(17,24,39,0.15)' }}
                      />
 
                      <div className="text-sm sm:text-base font-semibold text-primary mb-1 sm:mb-1.5 font-serif">
                        {p.label}
                      </div>
                      <div className="text-xs sm:text-sm font-light text-primary leading-relaxed">
                        {p.desc}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
        </div>
      </section>

      {/* ── SECTION 4: GALLERY ── */}
      {galleryPhotos.length > 0 && (
        <section className="px-4 sm:px-6 lg:px-8 py-2 sm:py-10 lg:py-14">
          <div className="max-w-7xl mx-auto">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={0}
              className="text-center mb-8 sm:mb-16"
            >
              <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-3 sm:mb-4">
                Inside Our{' '}
                <span className="text-red-500 italic relative">
                  Visual Journey
                </span>
              </h2>

              <Link
                href={`/restaurants/${slug}/gallery`}
                className="hidden sm:inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-medium text-primary transition-all duration-300 hover:bg-accent/15 group border border-primary/15 hover:border-accent/50"
              >
                View All ({galleryPhotos.length})
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </motion.div>

  <motion.div
    variants={fadeUp}
    initial="hidden"
    whileInView="show"
    viewport={{ once: true }}
    custom={1}
    className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4"
  >
    {homeGalleryPhotos.map((photo, i) => {
      const isLastVisible = i === 5 && galleryPhotos.length > 6
      const photoSrc = resolvePhoto(photo.photo_url)
      return (
        <Link
          key={photo.id}
          href={`/restaurants/${slug}/gallery`}
          className="relative aspect-square rounded-2xl overflow-hidden border-4 border-white shadow-lg shadow-primary/10 block group"
        >
          {photoSrc && (
            <Image
              src={photoSrc}
              alt={`${restaurant.name} photo ${i + 1}`}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          )}
          {isLastVisible && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <span className="text-white font-bold text-lg sm:text-2xl">
                +{galleryPhotos.length - 6} More
              </span>
            </div>
          )}
        </Link>
      )
    })}
  </motion.div>

            <Link
              href={`/restaurants/${slug}/gallery`}
              className="sm:hidden mt-4 flex items-center justify-center gap-2 w-full px-4 sm:px-5 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-medium text-primary transition-all hover:bg-accent/15 border border-primary/15"
            >
              View All Photos ({galleryPhotos.length})
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          </div>
        </section>
      )}

      {amenities.length > 0 && (
      <section className="px-4 sm:px-6 lg:px-8 py-2 sm:py-16 lg:py-4">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8 sm:mb-14"
          >
            <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-3 sm:mb-5">
              Everything You{' '}
              <span className="italic" style={{ color: '#e11d48' }}>
                Need
              </span>
            </h2>
          </motion.div>
 
          <motion.div
            variants={fadeIn}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="bg-white rounded-3xl border border-gray-100 px-4 sm:px-8 lg:px-14 py-8 sm:py-10 lg:py-14"
            style={{ boxShadow: '0 12px 48px rgba(0,0,0,0.05)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 sm:gap-x-14 gap-y-1">
              {amenities.map((amenity, i) => (
                <motion.div
                  key={i}
                  variants={fadeUp}
                  custom={i}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="group flex items-baseline gap-2 py-3 sm:py-3.5"
                >
                  <span className="text-sm sm:text-[15px] text-gray-800 font-medium whitespace-nowrap">
                    {amenity}
                  </span>
 
                  <span
                    className="flex-1 border-b border-dotted transition-colors duration-300"
                    style={{
                      borderColor: 'rgba(17,24,39,0.18)',
                      transform: 'translateY(-4px)',
                    }}
                  />
 
                  <span
                    className="w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110"
                    style={{ background: 'rgba(225,29,72,0.1)' }}
                  >
                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" style={{ color: '#e11d48' }} strokeWidth={3} />
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>
      )}

      {valueProps.length > 0 && (
      <section className="px-4 sm:px-6 lg:px-8 py-2 lg:py-1">
        <div className="max-w-7xl mx-auto">
          <motion.div
            variants={fadeIn}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-6 sm:gap-y-10 pt-2 sm:pt-4"
          >
            {valueProps.map((prop, i) => {
              const Icon = prop.icon;
              return (
                <motion.div
                  key={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  custom={i + 1}
                  className="group relative pt-3 sm:pt-4"
                >
                  <svg
                    width="12"
                    height="16"
                    viewBox="0 0 14 18"
                    className="absolute -top-0.5 left-4 sm:left-6 transition-transform duration-300 origin-top group-hover:rotate-[10deg]"
                    style={{ overflow: 'visible' }}
                  >
                    <path
                      d="M7 18 C 7 10, 1 10, 1 2"
                      stroke="rgba(17,24,39,0.28)"
                      strokeWidth="1.2"
                      fill="none"
                      strokeDasharray="2 2"
                    />
                    <circle cx="1" cy="2" r="2" fill="none" stroke="rgba(17,24,39,0.35)" strokeWidth="1.2" />
                  </svg>
 
                  <div
                    className="relative bg-white border border-primary/10 p-4 sm:p-5 pl-5 sm:pl-6 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg group-hover:rotate-[-1deg]"
                    style={{
                      clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)',
                      borderRadius: '2px 12px 10px 10px',
                    }}
                  >
                    <span
                      className="absolute top-3 sm:top-4 left-2.5 sm:left-3 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#faf8f5]"
                      style={{ border: '1.5px solid rgba(17,24,39,0.3)' }}
                    />
 
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-primary group-hover:bg-secondary transition-colors duration-300 mb-2 sm:mb-3 ml-0.5 sm:ml-1">
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent group-hover:text-white transition-colors" />
                    </div>
 
                    <h4 className="text-xs sm:text-sm font-semibold text-primary mb-0.5 sm:mb-1 ml-0.5 sm:ml-1">{prop.label}</h4>
                    <p className="text-[10px] sm:text-xs text-primary leading-relaxed ml-0.5 sm:ml-1">{prop.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>
      )}

      <section className="px-4 sm:px-6 lg:px-8 pb-10 sm:pb-14 lg:pb-20 pt-2 sm:pt-4">
        <div className="max-w-6xl mx-auto">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={0}
              className="relative rounded-3xl overflow-hidden bg-primary grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr]"
            >
              {/* ambient glow */}
              <div className="absolute -top-24 -right-24 w-72 h-72 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-secondary/10 rounded-full blur-3xl pointer-events-none" />

              {/* LEFT — info */}
              <div className="relative px-6 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-14 flex flex-col justify-center">
                <div className="inline-flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-5">
                  <Ticket className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent" />
                  <span className="text-white/60 text-[8px] sm:text-[10px] tracking-[0.3em] sm:tracking-[0.4em] uppercase">{isHotel ? 'Room Reservation' : 'Table Reservation'}</span>
                </div>
                <h3 className="font-serif text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-light text-white leading-tight mb-3 sm:mb-4">
                  Ready to Dine <span className="text-accent">With Us?</span>
                </h3>
                <p className="text-white text-sm sm:text-base font-light leading-relaxed max-w-md">
                  Explore our carefully curated menu, made with fresh ingredients and bold flavors{' '}
                  <span className="text-white">{restaurant.city}</span>.
                </p>
              </div>

              {/* perforation divider */}
              <div className="relative hidden lg:flex flex-col items-center justify-between py-6">
                <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mt-2" />
                <div className="flex-1 border-l-2 border-dashed border-white/15" />
                <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mb-2" />
              </div>
              <div className="relative lg:hidden flex items-center px-6 sm:px-8">
                <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#FDF8F0] -ml-[30px] sm:-ml-[38px]" />
                <div className="flex-1 border-t-2 border-dashed border-white/15" />
                <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#FDF8F0] -mr-[30px] sm:-mr-[38px]" />
              </div>

              {/* RIGHT — stub / action */}
              <div className="relative px-6 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-14 flex flex-col justify-center items-start lg:items-center text-left lg:text-center gap-3 sm:gap-5">
                <CalendarCheck className="w-6 h-6 sm:w-8 sm:h-8 text-accent" />
                <p className="text-white/50 text-xs sm:text-sm max-w-[220px]">
                  Tear off and reserve — seats fill quickly on weekends.
                </p>
                <Link
                  href={`/restaurants/${slug}/menu`}
                  className="group relative inline-flex items-center justify-center gap-1.5 sm:gap-2 px-6 sm:px-9 py-2.5 sm:py-3.5 rounded-full text-xs sm:text-sm font-semibold text-primary bg-accent transition-all duration-300 hover:scale-[1.04] hover:shadow-lg hover:shadow-accent/30"
                >
                  <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Find Your Next Bite
                </Link>
              </div>
            </motion.div>
        </div>
      </section>
    </div>
  )
}