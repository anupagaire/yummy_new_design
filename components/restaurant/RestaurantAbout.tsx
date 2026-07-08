'use client'
import Link from 'next/link'
import RestaurantPhotoSlider from './RestaurantPhotoSlider'
import { 
  MapPin, 
  Utensils, 
  ChevronRight, 
  Sparkles, 
  Star, 
  Users, 
  Leaf, 
  Award,
  Clock,
  Coffee,

  Heart,
  Crown,
  Shield,
  ChefHat,
  Truck,
  ThumbsUp
} from 'lucide-react'
import { motion, Variants } from 'framer-motion'
import Image from 'next/image'
import { useState, useEffect } from 'react'

// ── ANIMATION VARIANTS ──
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: i * 0.07 },
  }),
}

const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 1, ease: 'easeOut' } },
}

const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.93 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
}

const slideInLeft: Variants = {
  hidden: { opacity: 0, x: -60 },
  show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
}

const slideInRight: Variants = {
  hidden: { opacity: 0, x: 60 },
  show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

interface RestaurantAboutProps {
  restaurant: {
    name: string
    address: string
    city: string
    zip?: string | null
    availability?: string | null
    description?: string | null
    amenities?: string | null
    table_count?: number
    photos?: { id: number; photo_url: string; purpose?: string }[]
  }
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null
  if (url.startsWith('http')) return url
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

// ── SKELETON COMPONENTS ──
const SkeletonText = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse bg-primary/5 rounded ${className}`} />
)

const SkeletonImage = () => (
  <div className="relative w-full aspect-[4/5] max-h-[580px] rounded-[2.5rem] overflow-hidden bg-primary/5 animate-pulse">
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-20 h-20 rounded-full bg-primary/10" />
    </div>
  </div>
)

const SkeletonBadge = () => (
  <div className="animate-pulse bg-primary/5 rounded-full px-4 py-2.5 w-48 h-10" />
)

const SkeletonStats = () => (
  <div className="flex items-center gap-0 pt-2">
    {[1, 2, 3].map((i) => (
      <div key={i} className="flex items-center">
        <div className={`${i > 0 ? 'pl-6 lg:pl-8' : ''} ${i < 3 ? 'pr-6 lg:pr-8' : ''}`}>
          <div className="animate-pulse bg-primary/5 rounded h-8 w-16" />
          <div className="animate-pulse bg-primary/5 rounded h-3 w-12 mt-0.5" />
        </div>
        {i < 3 && <div className="h-10 w-px bg-primary/10" />}
      </div>
    ))}
  </div>
)

const SkeletonPillars = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="rounded-2xl p-5 border border-primary/5 animate-pulse">
        <div className="w-10 h-10 rounded-xl bg-primary/5" />
        <div className="mt-3 space-y-2">
          <div className="h-4 bg-primary/5 rounded w-3/4" />
          <div className="h-3 bg-primary/5 rounded w-full" />
        </div>
      </div>
    ))}
  </div>
)

const SkeletonGallery = () => (
  <div className="rounded-3xl overflow-hidden border border-primary/5 animate-pulse">
    <div className="h-[400px] bg-primary/5" />
  </div>
)

const SkeletonCTA = () => (
  <div className="relative rounded-3xl overflow-hidden p-14 lg:p-20 bg-primary/5 animate-pulse">
    <div className="max-w-4xl mx-auto text-center space-y-6">
      <div className="h-4 bg-primary/5 rounded w-48 mx-auto" />
      <div className="h-12 bg-primary/5 rounded w-96 mx-auto" />
      <div className="h-6 bg-primary/5 rounded w-64 mx-auto" />
      <div className="flex justify-center gap-4">
        <div className="h-12 bg-primary/5 rounded-full w-40" />
        <div className="h-12 bg-primary/5 rounded-full w-40" />
      </div>
    </div>
  </div>
)

// ── MAIN COMPONENT ──
export default function RestaurantAbout({ restaurant }: RestaurantAboutProps) {
  const locationParts = [restaurant.address, restaurant.city, restaurant.zip].filter(Boolean)
  const slug = toSlug(restaurant.name)
  const [isLoading, setIsLoading] = useState(true)

  const galleryPhotos = restaurant.photos?.filter(p => p.purpose === 'gallery') ?? []
  const imageUrl = resolvePhoto(galleryPhotos[0]?.photo_url)

  useEffect(() => {
    // Simulate loading for skeleton demo
    const timer = setTimeout(() => setIsLoading(false), 1000)
    return () => clearTimeout(timer)
  }, [])

  // ── STATIC PILLARS WITH FRESH INGREDIENTS ──
  const pillars = [
    { 
      icon: Star, 
      label: 'Authentic Flavors', 
      desc: 'Traditional recipes passed through generations with a modern touch.',
      color: 'from-amber-500/20 to-amber-600/10'
    },
    { 
      icon: Users, 
      label: 'Expert Chefs', 
      desc: 'Our culinary masters craft each dish with precision and passion.',
      color: 'from-rose-500/20 to-rose-600/10'
    },
    { 
      icon: Leaf, 
      label: 'Fresh Ingredients', 
      desc: 'Sourced daily from local farms for the freshest, highest quality produce.',
      color: 'from-emerald-500/20 to-emerald-600/10'
    },
    { 
      icon: Award, 
      label: 'Premium Quality', 
      desc: 'Every detail perfected to deliver an exceptional dining experience.',
      color: 'from-violet-500/20 to-violet-600/10'
    },
  ]

  // ── STATIC VALUE PROPOSITIONS ──
  const valueProps = [
    { 
      icon: ChefHat, 
      label: 'Expertly Crafted',
      desc: 'Each dish is meticulously prepared with years of culinary expertise'
    },
    { 
      icon: Truck, 
      label: 'Fresh Daily',
      desc: 'Ingredients sourced from local farms and markets every morning'
    },
    { 
      icon: Shield, 
      label: 'Hygienic & Safe',
      desc: 'Your health and safety are our top priority with strict protocols'
    },
    { 
      icon: Heart, 
      label: 'Warm Hospitality',
      desc: 'We treat every guest like family with personalized service'
    },
  ]

  // ── STATS ──
  const stats = [
    { value: `${restaurant.table_count ?? '20'}+`, label: 'Tables', icon: Coffee },
    { value: '100%', label: 'Fresh Daily', icon: Leaf },
    { value: '5★', label: 'Rated', icon: Star },
  ]

  // ── STATIC AMENITIES ──
  const amenities = [
    'Free WiFi',
    'Parking Available',
    'Outdoor Seating',
    'Air Conditioning',
    'Family Friendly',
    'Wheelchair Access'
  ]

  return (
    <div className="overflow-hidden bg-[#FDF8F0] text-primary">
      
      {/* ── SECTION 1: HERO ABOUT ── */}
      <section className="relative px-5 sm:px-10 lg:px-20 py-16 lg:py-20 overflow-hidden">
        {/* Background decorations */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-accent/5 to-transparent" />
          <div className="absolute bottom-0 left-0 w-1/3 h-1/2 bg-gradient-to-t from-accent/10 to-transparent" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[120px] bg-accent/5" />
          <div className="absolute top-20 right-20 w-[200px] h-[200px] border border-accent/5 rounded-full" />
          <div className="absolute bottom-20 left-20 w-[300px] h-[300px] border border-accent/5 rounded-full" />
        </div>

        <div className="relative max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            
            {/* LEFT — Text */}
            <div className="flex flex-col gap-7">
              {isLoading ? (
                <>
                  <div className="space-y-3">
                    <SkeletonText className="h-8 w-32" />
                    <SkeletonText className="h-16 w-64" />
                  </div>
                  <SkeletonText className="h-20 w-full max-w-lg" />
                  <SkeletonBadge />
                  <SkeletonStats />
                  <SkeletonText className="h-12 w-40 rounded-full" />
                </>
              ) : (
                <>
                  <div>
                    <motion.p
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="show"
                      viewport={{ once: true }}
                      custom={1}
                      className="text-xs tracking-[0.3em] uppercase text-accent font-light mb-3"
                    >
                      Welcome To
                    </motion.p>
                    <motion.h2
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="show"
                      viewport={{ once: true }}
                      custom={2}
                      className="font-serif text-5xl sm:text-6xl lg:text-7xl leading-[1.05] text-primary"
                    >
                      <span className="text-secondary">{restaurant.name}</span>
                    </motion.h2>
                    <motion.p
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="show"
                      viewport={{ once: true }}
                      custom={2.5}
                      className="text-sm text-primary/30 mt-2 tracking-wider font-light"
                    >
                      Since 2018 • Serving Happiness
                    </motion.p>
                  </div>

                  {/* Description with quote styling */}
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={3}
                    className="relative pl-6 border-l-2 border-accent/30"
                  >
                    <div className="absolute -top-2 -left-1 text-4xl text-accent font-serif leading-none">"</div>
                    <p className="text-base sm:text-lg font-light leading-relaxed text-primary/70 max-w-lg">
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
                      className="inline-flex items-center gap-3 self-start px-4 py-2.5 rounded-full border border-accent/20 hover:border-accent/40 transition-all duration-300"
                    >
                      <MapPin className="w-4 h-4 text-accent shrink-0" />
                      <span className="text-sm text-primary/60">{locationParts.join(', ')}</span>
                    </motion.div>
                  )}

                  {/* Stats with icons */}
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={5}
                    className="flex items-center gap-0 pt-2"
                  >
                    {stats.map((stat, i) => {
                      const Icon = stat.icon
                      return (
                        <div key={i} className="flex items-center group">
                          <div className={`${i > 0 ? 'pl-6 lg:pl-8' : ''} ${i < stats.length - 1 ? 'pr-6 lg:pr-8' : ''}`}>
                            <div className="flex items-center gap-2">
                              <Icon className="w-4 h-4 text-accent group-hover:text-accent transition-colors" />
                              <div className="text-2xl sm:text-3xl font-bold text-primary group-hover:text-secondary transition-colors">
                                {stat.value}
                              </div>
                            </div>
                            <div className="text-[10px] font-bold tracking-widest uppercase text-primary/30 group-hover:text-primary/50 transition-colors mt-0.5">
                              {stat.label}
                            </div>
                          </div>
                          {i < stats.length - 1 && (
                            <div className="h-10 w-px bg-primary/10 group-hover:bg-accent/20 transition-colors" />
                          )}
                        </div>
                      )
                    })}
                  </motion.div>

                  {/* CTAs */}
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={6}
                    className="flex flex-wrap gap-3 pt-1"
                  >
                    <Link
                      href={`/restaurants/${slug}/menu`}
                      className="group relative inline-flex items-center bg-secondary text-primary gap-2 px-8 py-3.5 rounded-full text-sm font-semibold transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-accent/20 overflow-hidden"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-accent to-amber-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <span className="relative flex items-center gap-2">
                        <Utensils className="w-4 h-4" />
                        View Menu
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </Link>
                  </motion.div>
                </>
              )}
            </div>

            {/* RIGHT — Image */}
            <motion.div
              variants={scaleIn}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="relative w-full"
            >
              {isLoading ? (
                <SkeletonImage />
              ) : (
                <>
                  <div className="relative w-full aspect-[4/5] max-h-[580px] rounded-[2.5rem] overflow-hidden border border-accent/10 group">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={restaurant.name}
                        fill
                        className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
                        priority
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-accent/10 to-amber-900/20">
                        <span className="text-8xl opacity-20">🍽️</span>
                      </div>
                    )}

                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    
                    {/* Corner decorations */}
                    <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-accent/20" />
                    <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-accent/20" />
                    <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-accent/20" />
                    <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-accent/20" />

                   
                  </div>

                 
                </>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── SECTION 2: PILLARS ── */}
      <section className="px-5 sm:px-10 lg:px-20 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto">
          
          {/* Section Header */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            custom={0}
            className="text-center mb-12"
          >
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="w-8 h-px bg-accent" />
              <span className="text-xs tracking-[0.3em] uppercase text-accent">What Makes Us Special</span>
              <div className="w-8 h-px bg-accent/30" />
            </div>
            <h3 className="font-serif text-3xl sm:text-4xl font-light text-primary">
              The <span className="text-secondary">Pillars</span> of Excellence
            </h3>
          </motion.div>

          {isLoading ? (
            <SkeletonPillars />
          ) : (
            <motion.div
              variants={fadeIn}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              {pillars.map((p, i) => {
                const Icon = p.icon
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
                    <div className="absolute inset-0 bg-gradient-to-br rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" 
                         style={{ background: `linear-gradient(135deg, ${p.color})` }} />
                    <div className="relative flex flex-col gap-3 rounded-2xl p-5 transition-all duration-300 group-hover:-translate-y-1 border border-primary/5 group-hover:border-accent/20">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-accent/10 group-hover:bg-accent/20 transition-all duration-300">
                        <Icon className="w-5 h-5 text-accent group-hover:scale-110 transition-transform" />
                      </div>
                      <div>
                        <div className="text-base font-semibold text-primary mb-1 group-hover:text-secondary transition-colors">
                          {p.label}
                        </div>
                        <div className="text-sm font-light text-primary/40 group-hover:text-primary/60 transition-colors leading-relaxed">
                          {p.desc}
                        </div>
                      </div>
                      <div className="absolute bottom-0 left-0 w-0 h-px bg-accent/40 group-hover:w-full transition-all duration-500" />
                    </div>
                  </motion.div>
                )
              })}
            </motion.div>
          )}
        </div>
      </section>

      {/* ── SECTION 3: VALUE PROPOSITIONS ── */}
      <section className="px-5 sm:px-10 lg:px-20 py-8 lg:py-12">
        <div className="max-w-7xl mx-auto">
          <motion.div
            variants={fadeIn}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {valueProps.map((prop, i) => {
              const Icon = prop.icon
              return (
                <motion.div
                  key={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  custom={i + 1}
                  className="flex items-start gap-4 p-4 rounded-2xl border border-primary/5 hover:border-accent/20 transition-all duration-300 group"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent/5 group-hover:bg-accent/10 transition-colors">
                    <Icon className="w-4 h-4 text-accent group-hover:text-accent transition-colors" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-primary mb-1 group-hover:text-secondary transition-colors">
                      {prop.label}
                    </h4>
                    <p className="text-xs text-primary/30 group-hover:text-primary/50 transition-colors leading-relaxed">
                      {prop.desc}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        </div>
      </section>

      {/* ── SECTION 4: GALLERY ── */}
      {galleryPhotos.length > 0 && (
        <section className="px-5 sm:px-10 lg:px-20 py-8 lg:py-12">
          <div className="max-w-7xl mx-auto">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={0}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
            >
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-px bg-accent/30" />
                  <span className="text-xs tracking-[0.3em] uppercase text-accent">Visual Journey</span>
                </div>
                <h2 className="font-serif text-3xl sm:text-4xl font-light text-primary">
                  Inside Our <span className="text-secondary">World</span>
                </h2>
              </div>
              <Link
                href={`/restaurants/${slug}/gallery`}
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-light text-accent transition-all duration-300 hover:bg-accent/10 group border border-accent/20 hover:border-accent/40"
              >
                View All ({galleryPhotos.length})
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </motion.div>

            {isLoading ? (
              <SkeletonGallery />
            ) : (
              <motion.div
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                custom={1}
                className="rounded-3xl overflow-hidden border border-primary/5 hover:border-accent/10 transition-all duration-500"
              >
                <RestaurantPhotoSlider photos={galleryPhotos} restaurantName={restaurant.name} />
              </motion.div>
            )}

            <Link
              href={`/restaurants/${slug}/gallery`}
              className="sm:hidden mt-4 flex items-center justify-center gap-2 w-full px-5 py-3 rounded-full text-sm font-light text-accent transition-all hover:bg-accent/10 border border-accent/20"
            >
              View All Photos ({galleryPhotos.length})
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* ── SECTION 5: AMENITIES ── */}
      <section className="px-5 sm:px-10 lg:px-20 py-8 lg:py-12">
        <div className="max-w-7xl mx-auto">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            custom={0}
            className="text-center mb-10"
          >
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="w-8 h-px bg-accent/30" />
              <span className="text-xs tracking-[0.3em] uppercase text-accent">Amenities</span>
              <div className="w-8 h-px bg-accent/30" />
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-light text-primary">
              Everything You <span className="text-secondary">Need</span>
            </h3>
          </motion.div>

          <motion.div
            variants={fadeIn}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="flex flex-wrap justify-center gap-3"
          >
            {amenities.map((amenity, i) => (
              <motion.span
                key={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                custom={i + 1}
                className="px-4 py-2 rounded-full text-xs font-light text-primary/40 border border-primary/5 hover:border-accent/20 hover:text-primary/70 transition-all duration-300"
              >
                {amenity}
              </motion.span>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── SECTION 6: CTA BANNER ── */}
      <section className="px-5 sm:px-10 lg:px-20 pb-8 lg:pb-16">
        <div className="max-w-7xl mx-auto">
          {isLoading ? (
            <SkeletonCTA />
          ) : (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={0}
              className="relative rounded-3xl overflow-hidden group"
            >
              {/* Background */}
              <div className="absolute inset-0 bg-gradient-to-br from-[#1a0e05] via-[#2d1a08] to-[#1a0e05]" />
              <div className="absolute inset-0 bg-gradient-to-tr from-accent/5 via-transparent to-amber-500/5" />
              
              {/* Animated glow */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-1000">
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-accent/10 to-transparent animate-pulse" />
              </div>

              {/* Decorative orbs */}
              <div className="absolute top-0 left-0 w-32 h-32 bg-accent/5 rounded-full blur-3xl animate-pulse" />
              <div className="absolute bottom-0 right-0 w-48 h-48 bg-amber-500/5 rounded-full blur-3xl animate-pulse delay-1000" />

              {/* Content */}
              <div className="relative px-8 sm:px-14 lg:px-20 py-14 lg:py-20">
                <div className="max-w-4xl mx-auto text-center">
                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={1}
                    className="inline-flex items-center gap-2 mb-6"
                  >
                    <div className="w-5 h-px bg-accent/60" />
                    <span className="text-white text-[10px] tracking-[0.4em] uppercase">Reserve Your Experience</span>
                    <div className="w-5 h-px bg-accent/60" />
                  </motion.div>

                  <motion.h3
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={2}
                    className="font-serif text-4xl sm:text-5xl lg:text-6xl font-light text-white leading-tight mb-5"
                  >
                    Ready to Dine{' '}
                    <span className="text-secondary">With Us?</span>
                  </motion.h3>

                  <motion.p
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={3}
                    className="text-white text-base sm:text-lg font-light leading-relaxed mb-10"
                  >
                    Book your table and experience the finest dining in{' '}
                    <span className="text-white font-medium">{restaurant.city}</span>.
                    <br className="hidden sm:block" />
                    <span className="text-white text-sm">Since 2018 • Serving Happiness</span>
                  </motion.p>

                  <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    custom={4}
                    className="flex flex-col sm:flex-row gap-4 justify-center"
                  >
                    <Link
                      href={`/restaurants/${slug}/reserve`}
                      className="group relative inline-flex items-center justify-center gap-3 px-10 py-3.5 rounded-full text-sm font-semibold text-primary overflow-hidden transition-all duration-500 hover:scale-105"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-accent to-amber-500" />
                      <div className="absolute inset-0 bg-gradient-to-r from-accent to-amber-500 opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />
                      <span className="relative flex items-center gap-2">
                        <Crown className="w-4 h-4" />
                        Book a Table
                      </span>
                    </Link>
                    
                    
                  </motion.div>

           
                 
                </div>
              </div>

              {/* Corner accents */}
              <div className="absolute top-0 left-0 w-16 h-px bg-gradient-to-r from-accent/30 to-transparent" />
              <div className="absolute top-0 left-0 w-px h-16 bg-gradient-to-b from-accent/30 to-transparent" />
              <div className="absolute top-0 right-0 w-16 h-px bg-gradient-to-l from-accent/30 to-transparent" />
              <div className="absolute top-0 right-0 w-px h-16 bg-gradient-to-b from-accent/30 to-transparent" />
              <div className="absolute bottom-0 left-0 w-16 h-px bg-gradient-to-r from-accent/30 to-transparent" />
              <div className="absolute bottom-0 left-0 w-px h-16 bg-gradient-to-t from-accent/30 to-transparent" />
              <div className="absolute bottom-0 right-0 w-16 h-px bg-gradient-to-l from-accent/30 to-transparent" />
              <div className="absolute bottom-0 right-0 w-px h-16 bg-gradient-to-t from-accent/30 to-transparent" />
            </motion.div>
          )}
        </div>
      </section>

    </div>
  )
}