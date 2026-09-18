'use client'
import Image from 'next/image'
import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { motion, useScroll, useTransform } from 'framer-motion'
import {
  Eye,
  Clock,
  MapPin,
  UtensilsCrossed,
  Images,
  ArrowRight,
  Star,
  ChevronDown,
} from 'lucide-react'

function toSlug(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

/** One configured peak-hour window, as stored by the API. */
interface PeakHourWindow {
  days?: number[] | null
  start?: string | null
  end?: string | null
}

/**
 * The single-line label for the peak-hours badge.
 *
 * The API sends the configured windows twice: `peak_hours` as the raw list and
 * `peak_hours_summary` as a ready-formatted string. That raw list used to be
 * dropped straight into JSX, which throws "Objects are not valid as a React
 * child" the moment a manager saves opening hours in Settings — and the crash
 * takes the whole public restaurant page down. Always return a string or null
 * from here, whatever shape the API hands us.
 */
function peakHoursLabel(restaurant: RestaurantHeroProps['restaurant']): string | null {
  const summary = restaurant.peak_hours_summary
  if (typeof summary === 'string' && summary.trim()) return summary.trim()

  const raw = restaurant.peak_hours
  // Rows written before the window editor existed hold a plain string.
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (!Array.isArray(raw)) return null

  const label = raw
    .map((entry) =>
      typeof entry?.start === 'string' && typeof entry?.end === 'string'
        ? `${entry.start}–${entry.end}`
        : null,
    )
    .filter((part): part is string => Boolean(part))
    .join(', ')
  return label || null
}

interface RestaurantHeroProps {
  restaurant: {
    name: string
    address?: string | null
    city?: string | null
    availability?: string | null
    view_count?: number
    rating?: number | null
    peak_hours?: PeakHourWindow[] | string | null
    peak_hours_summary?: string | null
  }
  restaurantImage: string
  onViewMenu?: () => void
  onViewGallery?: () => void
  isLoading?: boolean
}

// ── Grain texture ──────────────────────────────────────────────────────────
const GRAIN_SVG = `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.05'/%3E%3C/svg%3E")`

function HeroSkeleton() {
  return (
    <div
      className="relative w-full overflow-hidden bg-primary"
      style={{ height: '78vh', minHeight: 540 }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-primary via-[#1B2838] to-primary animate-pulse" />
      <div className="absolute top-6 right-6 sm:top-8 sm:right-10 w-20 h-20 rounded-full bg-white/5 border-2 border-dashed border-white/10 animate-pulse" />
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{ background: 'rgba(10,10,14,0.9)' }}
      >
        <div className="h-[3px] w-full bg-white/5" />
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 md:px-12 py-5 sm:py-6">
          <div className="flex items-end justify-between gap-6 flex-wrap">
            <div className="space-y-3">
              <div className="h-9 w-64 bg-white/10 rounded-lg animate-pulse" />
              <div className="flex gap-2">
                <div className="h-6 w-20 bg-white/10 rounded-full animate-pulse" />
                <div className="h-6 w-28 bg-white/10 rounded-full animate-pulse" />
                <div className="h-6 w-40 bg-white/10 rounded-full animate-pulse" />
              </div>
            </div>
            <div className="flex gap-3">
              <div className="h-11 w-36 bg-white/10 rounded-xl animate-pulse" />
              <div className="h-11 w-32 bg-white/10 rounded-xl animate-pulse" />
            </div>
          </div>
        </div>
      </div>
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

  const handleViewMenu =
    onViewMenu ?? (() => router.push(`/restaurants/${slug}/menu`))
  const handleViewGallery =
    onViewGallery ?? (() => router.push(`/restaurants/${slug}/gallery`))

  // Never render the raw windows — the badge wants a string.
  const peakHours = peakHoursLabel(restaurant)

  const formattedViews =
    restaurant.view_count && restaurant.view_count > 0
      ? restaurant.view_count >= 1000
        ? `${(restaurant.view_count / 1000).toFixed(1)}k`
        : `${restaurant.view_count}`
      : null

  if (isLoading) return <HeroSkeleton />

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden bg-primary"
      style={{ height: '90vh', minHeight: 540 }}
    >
      {/* ── Background Image with subtle parallax + slow zoom ───────────── */}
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

      {/* ── Cinematic vignettes (top + sides + bottom blend) ───────────── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.05) 30%, transparent 55%, rgba(0,0,0,0.35) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.55) 100%)',
        }}
      />

      {/* ── Floating Rating Medallion ───────────────────────────────────── */}
      {restaurant.rating && (
        <motion.div
          initial={{ opacity: 0, scale: 0.7, rotate: -8, y: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.4 }}
          className="absolute top-5 right-5 sm:top-8 sm:right-8 z-20 flex flex-col items-center justify-center"
          style={{
            width: 82,
            height: 82,
            borderRadius: '50%',
            background:
              'radial-gradient(circle at 30% 25%, rgba(255,183,3,0.14), rgba(10,10,14,0.88) 60%)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            border: '1.5px solid rgba(255,183,3,0.5)',
            boxShadow:
              '0 0 0 5px rgba(255,183,3,0.08), 0 0 24px rgba(255,183,3,0.18), 0 10px 40px rgba(0,0,0,0.55)',
          }}
        >
          {/* Inner ring */}
          <div
            className="absolute inset-[5px] rounded-full pointer-events-none"
            style={{ border: '1px dashed rgba(255,183,3,0.22)' }}
          />
          <Star size={14} fill="#FFB703" color="#FFB703" />
          <span
            className="font-bold mt-0.5 leading-none"
            style={{
              fontSize: 20,
              color: '#fff',
              letterSpacing: '-0.03em',
              textShadow: '0 1px 8px rgba(255,183,3,0.4)',
            }}
          >
            {restaurant.rating.toFixed(1)}
          </span>
          <span
            style={{
              fontSize: 8.5,
              color: 'rgba(255,183,3,0.85)',
              fontWeight: 700,
              letterSpacing: '0.14em',
              marginTop: 2,
            }}
          >
            RATED
          </span>
        </motion.div>
      )}

      {/* ── Animated scroll-down chevron ────────────────────────────────── */}
      <motion.div
        className="absolute z-10"
        style={{ bottom: 96, right: 30 }}
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        initial={{ opacity: 0 }}
      >
       
      </motion.div>

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="absolute bottom-0 left-0 right-0"
      >
        {/* Animated gradient accent rule */}
        <div className="w-full h-[3px] overflow-hidden relative">
          <motion.div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #E63946 20%, #FFB703 50%, #E63946 80%, transparent 100%)',
              backgroundSize: '200% 100%',
            }}
            animate={{ backgroundPosition: ['100% 0%', '-100% 0%'] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
          />
        </div>

        {/* Main shelf panel */}
        <div
          className="w-full relative"
          style={{
            background:
              'linear-gradient(to bottom, rgba(14,14,20,0.94) 0%, rgba(8,8,12,0.96) 100%)',
            backdropFilter: 'blur(26px)',
            WebkitBackdropFilter: 'blur(26px)',
            borderTop: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          {/* Grain overlay */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: GRAIN_SVG,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
              opacity: 0.7,
            }}
          />

          {/* Corner ticks — subtle cinematic framing */}
          <div className="absolute top-3 left-4 w-4 h-[1px] bg-white/15" />
          <div className="absolute top-3 left-4 w-[1px] h-4 bg-white/15" />
          <div className="absolute top-3 right-4 w-4 h-[1px] bg-white/15" />
          <div className="absolute top-3 right-4 w-[1px] h-4 bg-white/15" />

          <div className="relative max-w-screen-2xl mx-auto px-5 sm:px-8 md:px-12 py-5 sm:py-7">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 sm:gap-6"
            >
              {/* ── LEFT: accent bar + name + chips ───────────────────── */}
              <div className="flex items-start gap-4 min-w-0">
                {/* Vertical accent bar */}
                <div
                  className="shrink-0 w-[3px] rounded-full self-stretch relative overflow-hidden"
                  style={{
                    background: 'linear-gradient(to bottom, #E63946, #FFB703)',
                    minHeight: 52,
                    boxShadow: '0 0 12px rgba(255,183,3,0.35)',
                  }}
                >
                  {/* shimmer travelling down the bar */}
                  <motion.div
                    className="absolute left-0 right-0 h-6"
                    style={{
                      background:
                        'linear-gradient(to bottom, transparent, rgba(255,255,255,0.85), transparent)',
                    }}
                    animate={{ top: ['-20%', '120%'] }}
                    transition={{
                      duration: 2.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      repeatDelay: 0.6,
                    }}
                  />
                </div>

                <div className="flex flex-col gap-3 min-w-0">
                  {/* Eyebrow label */}
                  <span
                    className="uppercase"
                    style={{
                      fontSize: 9.5,
                      letterSpacing: '0.32em',
                      color: 'rgba(255,183,3,0.75)',
                      fontWeight: 700,
                    }}
                  >
                    Now Serving
                  </span>

                  {/* Name */}
                  <h1
                    className="text-white font-bold leading-[1.02]"
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", serif',
                      fontSize: 'clamp(1.6rem, 3.6vw, 2.6rem)',
                      letterSpacing: '-0.022em',
                      textShadow: '0 2px 18px rgba(0,0,0,0.6)',
                    }}
                  >
                    {restaurant.name}
                  </h1>

                  {/* Meta chips */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {formattedViews && (
                      <span
                        className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                        style={{
                          background:
                            'linear-gradient(135deg, #E63946 0%, #c62828 100%)',
                          color: '#fff',
                          boxShadow: '0 3px 14px rgba(230,57,70,0.4)',
                        }}
                      >
                        <span className="relative flex h-1.5 w-1.5 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-60" />
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
                        </span>
                        <Eye size={10} />
                        {formattedViews} views
                      </span>
                    )}

                    {peakHours && (
                      <span
                        className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                        style={{
                          background:
                            'linear-gradient(135deg, #FFB703 0%, #f5a623 100%)',
                          color: '#0a0a0e',
                          boxShadow: '0 3px 14px rgba(255,183,3,0.35)',
                        }}
                      >
                        <Clock size={10} />
                        {peakHours}
                      </span>
                    )}

                    {(restaurant.address || restaurant.city) && (
                      <span
                        className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors"
                        style={{
                          background: 'rgba(255,255,255,0.06)',
                          color: 'rgba(255,255,255,0.72)',
                          border: '1px solid rgba(255,255,255,0.1)',
                          backdropFilter: 'blur(6px)',
                        }}
                      >
                        <MapPin size={10} style={{ color: '#FFB703' }} />
                        {restaurant.address}
                        {restaurant.city ? `, ${restaurant.city}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* ── RIGHT: action buttons ─────────────────────────────── */}
              <motion.div
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.55,
                  ease: [0.22, 1, 0.36, 1],
                  delay: 0.14,
                }}
                className="flex items-center gap-3 shrink-0"
              >
                {/* Primary CTA */}
                <motion.button
                  whileHover={{ scale: 1.03, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleViewMenu}
                  className="group relative flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white overflow-hidden"
                  style={{
                    background:
                      'linear-gradient(135deg, #E63946 0%, #c62828 100%)',
                    boxShadow:
                      '0 6px 24px rgba(230,57,70,0.45), inset 0 1px 0 rgba(255,255,255,0.18)',
                  }}
                >
                  {/* sheen sweep */}
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.35) 50%, transparent 70%)',
                      transform: 'translateX(-120%)',
                      transition: 'transform 0.7s ease',
                    }}
                    onMouseEnter={e => {
                      ;(e.currentTarget as HTMLElement).style.transform =
                        'translateX(120%)'
                    }}
                    onMouseLeave={e => {
                      ;(e.currentTarget as HTMLElement).style.transform =
                        'translateX(-120%)'
                    }}
                  />
                  <UtensilsCrossed size={15} />
                  <span className="relative">See Menu</span>
                  <ArrowRight
                    size={13}
                    className="relative transition-transform duration-300 group-hover:translate-x-0.5"
                  />
                </motion.button>

                {/* Secondary CTA */}
                <motion.button
                  whileHover={{ scale: 1.03, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleViewGallery}
                  className="group flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: 'rgba(255,255,255,0.85)',
                    backdropFilter: 'blur(8px)',
                    transition: 'background 0.25s, border-color 0.25s',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.background = 'rgba(255,183,3,0.1)'
                    el.style.borderColor = 'rgba(255,183,3,0.4)'
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.background = 'rgba(255,255,255,0.05)'
                    el.style.borderColor = 'rgba(255,255,255,0.12)'
                  }}
                >
                  <Images size={15} style={{ color: '#FFB703' }} />
                  <span>Gallery</span>
                  <ArrowRight
                    size={13}
                    className="transition-transform duration-300 group-hover:translate-x-0.5 opacity-40 group-hover:opacity-90"
                  />
                </motion.button>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}