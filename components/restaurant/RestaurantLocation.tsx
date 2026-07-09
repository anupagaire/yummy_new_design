'use client'
import { MapPin, Navigation, Copy, Check, ExternalLink } from 'lucide-react'
import { motion, Variants } from 'framer-motion'
import { useState } from 'react'

/* ── palette ──────────────────────────────────────────────────────────────── */
// #FFB703  amber/gold accent
// #E63946  red accent
// #0D1B2A  deep navy background

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 32 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: i * 0.08 },
  }),
}

const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.95 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } },
}

/* ── skeleton ─────────────────────────────────────────────────────────────── */
function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-[#1a2e44] ${className}`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,183,3,0.08) 50%, transparent 100%)',
        }}
      />
    </div>
  )
}

export function RestaurantLocationSkeleton() {
  return (
    <section className="px-5 sm:px-10 lg:px-16 py-16 bg-[#0D1B2A]">
      <style>{`
        @keyframes shimmer { to { transform: translateX(200%); } }
      `}</style>
      <div className="max-w-7xl mx-auto">
        {/* header */}
        <div className="mb-10 space-y-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-10 w-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* map */}
          <Skeleton className="lg:col-span-2 rounded-3xl aspect-[16/10]" />
          {/* card */}
          <div
            className="rounded-3xl p-6 flex flex-col gap-5 border border-[#FFB703]/10 bg-[#111f2e]"
          >
            <div className="flex gap-3">
              <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            <Skeleton className="h-10 w-full rounded-full" />
            <Skeleton className="h-10 w-full rounded-full" />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── helpers ──────────────────────────────────────────────────────────────── */
function buildEmbedUrl(lat: number, lng: number, zoom = 15) {
  return `https://www.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`
}
function buildDirectionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}
function buildViewUrl(name: string, lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${lat}, ${lng}`)}`
}

/* ── types ────────────────────────────────────────────────────────────────── */
interface RestaurantLocationProps {
  restaurant: {
    name: string
    address: string
    city: string
    zip?: string | null
    latitude?: string | number | null
    longitude?: string | number | null
  }
  isLoading?: boolean
}

/* ── component ────────────────────────────────────────────────────────────── */
export default function RestaurantLocation({ restaurant, isLoading }: RestaurantLocationProps) {
  const [copied, setCopied] = useState(false)

  const lat = restaurant.latitude != null ? parseFloat(String(restaurant.latitude)) : NaN
  const lng = restaurant.longitude != null ? parseFloat(String(restaurant.longitude)) : NaN
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng)

  const locationParts = [restaurant.address, restaurant.city, restaurant.zip].filter(Boolean)
  const fullAddress = locationParts.join(', ')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullAddress)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard unavailable */ }
  }

  if (isLoading) return <RestaurantLocationSkeleton />

  return (
    <section className="px-5 sm:px-10 lg:px-16 py-16 ">
      <style>{`
        @keyframes shimmer { to { transform: translateX(200%); } }
        .location-btn-outline {
          border: 1px solid rgba(255,183,3,0.3);
          color: #FFB703;
          background: transparent;
          transition: background 0.25s, color 0.25s;
        }
        .location-btn-outline:hover {
          background: rgba(255,183,3,0.1);
        }
        .location-btn-solid {
          background: #E63946;
          color: #fff;
          border: none;
          transition: background 0.25s, transform 0.2s, box-shadow 0.2s;
        }
        .location-btn-solid:hover {
          background: #c62f3b;
          transform: translateY(-1px);
          box-shadow: 0 8px 24px rgba(230,57,70,0.35);
        }
        .map-card-float {
          background: rgba(13,27,42,0.92);
          border: 1px solid rgba(255,183,3,0.25);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
        }
        .map-card-float:hover { transform: translateY(-2px); }
      `}</style>

      <div className="max-w-7xl mx-auto">

        {/* ── header ──────────────────────────────────────────────────────── */}
        <motion.div
          variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={0}
          className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-primary/60 mb-2">
              Find Us
            </p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-primary leading-tight">
              Where to find{' '}
              <span className="text-[#E63946] italic">{restaurant.name}</span>
            </h2>
          </div>

          {hasCoords && (
            <a
              href={buildDirectionsUrl(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="location-btn-outline hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium shrink-0"
            >
              <Navigation className="w-4 h-4" />
              Get Directions
            </a>
          )}
        </motion.div>

        {/* ── grid ────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* map */}
          <motion.div
            variants={scaleIn} initial="hidden" whileInView="show" viewport={{ once: true }}
            className="lg:col-span-2 relative rounded-3xl overflow-hidden aspect-[16/10]"
            style={{ border: '1px solid rgba(255,183,3,0.15)' }}
          >
            {hasCoords ? (
              <>
                <iframe
                  src={buildEmbedUrl(lat, lng)}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                  title={`${restaurant.name} location map`}
                  className="grayscale-[20%] contrast-[1.05] saturate-[0.85]"
                />

               
                <div
                  className="absolute inset-0 pointer-events-none"
                  
                />

                {/* floating card */}
                <motion.a
                  href={buildViewUrl(restaurant.name, lat, lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={2}
                  className="map-card-float absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-60 rounded-2xl px-4 py-3 shadow-2xl z-20 flex items-center gap-3 transition-transform duration-300"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(255,183,3,0.12)' }}
                  >
                    <MapPin className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-white text-xs font-semibold truncate">{restaurant.name}</p>
                    <p className="text-white text-[10px] mt-0.5">Open in Google Maps</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-primary/35 shrink-0" />
                </motion.a>
              </>
            ) : (
              <div
                className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                style={{ background: 'linear-gradient(135deg, rgba(255,183,3,0.06), rgba(13,27,42,0.8))' }}
              >
                <MapPin className="w-9 h-9 text-primary opacity-35" />
                <span className="text-sm text-primary/40">Map location not available</span>
              </div>
            )}
          </motion.div>

          {/* address card */}
          <motion.div
            variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={1}
            className="rounded-3xl p-6 flex flex-col gap-5"
            style={{
              // background: 'rgba(17,31,46,0.85)',
              border: '1px solid rgba(255,183,3,0.12)',
            }}
          >
            {/* pin + address */}
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(230,57,70,0.12)' }}
              >
                <MapPin className="w-5 h-5 text-[#E63946]" />
              </div>
              <div>
                <p className="text-xs font-semibold text-primary/50 uppercase tracking-widest mb-1">
                  Address
                </p>
                <p className="text-sm text-primary/75 leading-relaxed">
                  {fullAddress || 'Address not available'}
                </p>
              </div>
            </div>

            {/* coords */}
            {hasCoords && (
              <p className="text-[10px] text-primary/40 font-mono -mt-1 pl-[52px]">
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </p>
            )}

            {/* divider */}
            <div className="h-px w-full" style={{ background: 'rgba(255,183,3,0.1)' }} />

            {/* actions */}
            <div className="flex flex-col gap-3">
              <button
                onClick={handleCopy}
                disabled={!fullAddress}
                className="location-btn-outline inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {copied
                  ? <Check className="w-4 h-4" />
                  : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Address'}
              </button>

              {hasCoords && (
                <a
                  href={buildDirectionsUrl(lat, lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="location-btn-solid inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold"
                >
                  <Navigation className="w-4 h-4" />
                  Get Directions
                </a>
              )}
            </div>

            {/* subtle brand strip */}
            <div
              className="mt-auto rounded-2xl px-4 py-3 flex items-center gap-2"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-[#FFB703] animate-pulse" />
              <span className="text-[11px] text-primary/40">
                Live location · updated regularly
              </span>
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  )
}