'use client'
import Image from 'next/image'
import { useRef } from 'react'
import { useRouter } from 'next/navigation'          // ← add this
import { motion, useScroll, useTransform } from 'framer-motion'
import { Eye, Clock, MapPin, Star, UtensilsCrossed, Images, ArrowRight } from 'lucide-react'

function toSlug(name: string) {                        // ← add this
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

interface RestaurantHeroProps {
  restaurant: {
    name: string
    address?: string | null
    city?: string | null
    availability?: string | null
    view_count?: number
  }
  restaurantImage: string
  onViewMenu?: () => void
  onViewGallery?: () => void
  isLoading?: boolean
}

function HeroSkeleton() {
  return (
    <div className="relative h-[60vh] min-h-100 w-full overflow-hidden bg-primary">
      {/* Shimmer background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary via-[#1B2838] to-primary">
        <div className="absolute inset-0 animate-pulse">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,183,3,0.03) 50%, transparent 100%)',
              animation: 'shimmer 2s infinite',
            }}
          />
        </div>
      </div>

      {/* Skeleton content */}
      <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 md:p-12 space-y-6">
        {/* Title skeleton */}
        <div className="space-y-3">
          <div className="h-12 sm:h-16 md:h-20 w-3/4 bg-white/10 rounded-2xl animate-pulse" />
          <div className="h-1.5 w-20 sm:w-28 rounded-full bg-gradient-to-r from-accent/30 to-secondary/30" />
        </div>

        {/* Badges skeleton */}
        <div className="flex items-center gap-3">
          <div className="h-9 w-24 bg-secondary/20 rounded-full animate-pulse" />
          <div className="h-9 w-32 bg-accent/20 rounded-full animate-pulse" />
          <div className="h-9 w-40 bg-white/10 rounded-full animate-pulse" />
        </div>

        {/* Buttons skeleton */}
        <div className="flex items-center gap-3 pt-4">
          <div className="h-12 w-36 bg-gradient-to-r from-secondary/30 to-secondary/10 rounded-xl animate-pulse" />
          <div className="h-12 w-40 bg-white/5 border border-white/10 rounded-xl animate-pulse" />
        </div>
      </div>

      {/* Medallion skeleton */}
      <div className="absolute top-6 right-5 sm:top-10 sm:right-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-primary/50 border-2 border-dashed border-accent/20 animate-pulse" />
    </div>
  )
}

export default function RestaurantHero({
  restaurant,
  restaurantImage,
  onViewMenu,
  onViewGallery,
  isLoading = false,
}: RestaurantHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  })
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '18%'])
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '30%'])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])
const router = useRouter()
  const slug = toSlug(restaurant.name)

  const handleViewMenu = onViewMenu ?? (() => router.push(`/restaurants/${slug}/menu`))
  const handleViewGallery = onViewGallery ?? (() => router.push(`/restaurants/${slug}/gallery`))
  const formattedViews =
    restaurant.view_count && restaurant.view_count > 0
      ? restaurant.view_count >= 1000
        ? `${(restaurant.view_count / 1000).toFixed(1)}k`
        : `${restaurant.view_count}`
      : null

  if (isLoading) return <HeroSkeleton />

  return (
    <div ref={containerRef} className="relative h-[60vh] min-h-100 w-full overflow-hidden bg-primary">
      {/* Image with gentle parallax + slow Ken Burns */}
      <motion.div style={{ y: imageY }} className="absolute inset-0 scale-[1.08]">
        <motion.div
          className="absolute inset-0"
          initial={{ scale: 1 }}
          animate={{ scale: 1.06 }}
          transition={{ duration: 16, ease: 'easeOut' }}
        >
          <Image
            src={restaurantImage}
            alt={restaurant.name}
            fill
            priority
            style={{ objectFit: 'cover' }}
          />
        </motion.div>
      </motion.div>

      {/* Gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, rgba(13,27,42,0.96) 0%, rgba(13,27,42,0.55) 45%, rgba(13,27,42,0.1) 100%)',
        }}
      />
      {/* Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at bottom right, rgba(13,27,42,0.5) 0%, transparent 55%)' }}
      />

      {/* Content */}
      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 md:p-12"
      >
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-3xl sm:text-5xl md:text-7xl font-bold text-white font-serif"
          style={{
            lineHeight: 1.1,
            marginBottom: 16,
            textShadow: '0 2px 20px rgba(0,0,0,0.55)',
          }}
        >
          {restaurant.name}
          <span className="block h-1.5 w-20 sm:w-28 rounded-full mt-4 bg-gradient-to-r from-accent to-secondary" />
        </motion.h1>

        {/* Badges */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          className="flex items-center gap-2 sm:gap-3 overflow-x-auto sm:overflow-visible sm:flex-wrap pb-1 -mx-1 px-1 snap-x snap-mandatory sm:snap-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {formattedViews && (
            <span className="snap-start shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-secondary text-white shadow-md">
              <Eye size={13} />
              {formattedViews} views
            </span>
          )}
          {restaurant.availability && (
            <span className="snap-start shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-accent text-primary shadow-md">
              <Clock size={13} />
              {restaurant.availability}
            </span>
          )}
          {restaurant.address && (
            <span
              className="snap-start shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium text-white border border-white/20"
              style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)' }}
            >
              <MapPin size={13} />
              {restaurant.address}
              {restaurant.city ? `, ${restaurant.city}` : ''}
            </span>
          )}
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          className="flex flex-wrap items-center gap-3 mt-6"
        >
          <motion.button
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleViewMenu}
            className="group relative flex items-center gap-2.5 px-6 py-3 sm:px-7 sm:py-3.5 rounded-xl font-semibold text-sm sm:text-base text-white overflow-hidden shadow-lg shadow-secondary/25 hover:shadow-secondary/40 transition-shadow duration-300"
            style={{
              background: 'linear-gradient(135deg, #E63946 0%, #c62828 100%)',
            }}
          >
            {/* Shine effect */}
            <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <span
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 50%, rgba(255,255,255,0.05) 100%)',
                }}
              />
            </span>

            <UtensilsCrossed size={18} className="relative z-10" />
            <span className="relative z-10">See What's Cooking</span>
            
            <ArrowRight
              size={16}
              className="relative z-10 transition-transform duration-300 group-hover:translate-x-1"
            />
          </motion.button>

          {/* View Gallery Button */}
          <motion.button
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleViewGallery} 
            className="group relative flex items-center gap-2.5 px-6 py-3 sm:px-7 sm:py-3.5 rounded-xl font-semibold text-sm sm:text-base text-white border border-white/20 overflow-hidden backdrop-blur-md hover:border-accent/50 transition-all duration-300"
            style={{
              background: 'rgba(255,255,255,0.08)',
            }}
          >
          
            <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <span
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,183,3,0.12) 0%, transparent 60%)',
                }}
              />
            </span>

            <Images size={18} className="relative z-10 text-accent" />
            <span className="relative z-10">View Gallery</span>
            <ArrowRight
              size={16}
              className="relative z-10 text-white/50 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent"
            />
          </motion.button>
        </motion.div>
      </motion.div>
    </div>
  )
}