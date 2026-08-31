'use client'
import Link from 'next/link'
import { MapPin, Navigation, Copy, Check, ExternalLink, ChefHat, Leaf, HeartHandshake, Building2 } from 'lucide-react'
import { motion, Variants } from 'framer-motion'
import { useState, useEffect } from 'react'

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: i * 0.07 },
  }),
}

const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.93 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
}

interface BranchData {
  id: number
  name: string
  address: string
  city: string
  latitude?: string | number | null
  longitude?: string | number | null
}

interface RestaurantLocationProps {
  restaurant: {
    name: string
    address: string
    city: string
    zip?: string | null
    latitude?: string | number | null
    longitude?: string | number | null
  }
  branches?: BranchData[]
  isLoading?: boolean
}

/** No-API-key Google Maps embed straight from lat/long. */
function buildEmbedUrl(lat: number, lng: number, zoom = 15) {
  return `https://www.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`
}

/** Turn-by-turn directions — opens the native app on mobile, web on desktop. */
function buildDirectionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}

/** Shows a labeled pin (restaurant name) instead of raw coordinates. */
function buildViewUrl(name: string, lat: number, lng: number) {
  const query = encodeURIComponent(`${name}, ${lat}, ${lng}`)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

const WHY_US_POINTS = [
  {
    id: 1,
    icon: ChefHat,
    title: 'Crafted by Passionate Chefs',
    text: 'Every plate leaving our kitchen carries the hand of a chef who treats cooking as craft, not routine — balancing technique with instinct.',
  },
  {
    id: 2,
    icon: Leaf,
    title: 'Sourced with Intention',
    text: 'We work closely with local farmers and suppliers, choosing ingredients at their peak so flavor is never an afterthought.',
  },
  {
    id: 3,
    icon: HeartHandshake,
    title: 'Hospitality That Remembers You',
    text: 'From the moment you walk in, our team treats you like a returning friend — attentive without being intrusive, warm without being scripted.',
  },
]

function SkeletonWhyUs() {
  return (
    <section className="px-5 sm:px-10 lg:px-20 py-12 lg:py-16 animate-pulse">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col gap-3 mb-10 max-w-2xl">
          <div className="h-3 w-20 bg-white/10 rounded-full" />
          <div className="h-9 w-80 bg-white/10 rounded-lg" />
          <div className="h-3 w-full bg-white/10 rounded-full" />
          <div className="h-3 w-4/5 bg-white/10 rounded-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="rounded-3xl p-6 flex flex-col gap-4 border border-white/5">
              <div className="w-10 h-10 rounded-xl bg-white/10" />
              <div className="h-4 w-32 bg-white/10 rounded-full" />
              <div className="h-3 w-full bg-white/10 rounded-full" />
              <div className="h-3 w-4/5 bg-white/10 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function WhyUsSection({ restaurant, isLoading }: { restaurant: { name: string }; isLoading?: boolean }) {
  if (isLoading) return <SkeletonWhyUs />

  return (
    <section className="px-5 sm:px-10 lg:px-20 py-12 lg:py-16">
      <div className="max-w-7xl mx-auto">

        {/* Header + lead paragraph */}
        <motion.div
          variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={0}
          className="max-w-2xl mb-12"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(200,145,74,0.1)' }}>
              <HeartHandshake className="w-4 h-4 text-accent" />
            </div>
            <p className="text-xs font-bold tracking-widest uppercase opacity-50">Why Us</p>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-light leading-tight mb-4"
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          >
            More Than a Meal at {restaurant.name}
          </h2>
          <p className="text-sm sm:text-base font-light opacity-60 leading-relaxed">
            We believe dining out should feel unhurried and intentional — a room where good food,
            honest ingredients, and genuine hospitality come together without pretense. It's why
            guests keep coming back, and why every visit here feels like it was made for you.
          </p>
        </motion.div>

        {/* Feature cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {WHY_US_POINTS.map((point, i) => {
            const Icon = point.icon
            return (
              <motion.div
                key={point.id}
                variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i + 1}
                className="rounded-3xl p-6 flex flex-col gap-4 transition-all duration-300 hover:-translate-y-1"
                style={{ border: '1px solid rgba(200,145,74,0.12)' }}
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(200,145,74,0.1)' }}>
                  <Icon className="w-5 h-5 text-accent" />
                </div>
                <h3 className="text-base font-semibold">{point.title}</h3>
                <p className="text-sm font-light opacity-60 leading-relaxed">{point.text}</p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default function RestaurantLocation({ restaurant, branches = [], isLoading }: RestaurantLocationProps) {
  const [copied, setCopied] = useState(false)

  // Multi-branch: resolve which location to show based on localStorage selection
  const [activeBranch, setActiveBranch] = useState<BranchData | null>(null)
  useEffect(() => {
    if (typeof window === 'undefined' || !branches.length) return
    const stored = localStorage.getItem('enterprise_branch_id')
    if (stored) {
      const branch = branches.find(b => b.id === Number(stored))
      if (branch) setActiveBranch(branch)
    }
  }, [branches])

  // Use the selected branch's data, or fall back to the brand
  const displayData = activeBranch
    ? {
        name: activeBranch.name,
        address: activeBranch.address,
        city: activeBranch.city,
        latitude: activeBranch.latitude,
        longitude: activeBranch.longitude,
      }
    : restaurant

  const lat = displayData.latitude != null ? parseFloat(String(displayData.latitude)) : NaN
  const lng = displayData.longitude != null ? parseFloat(String(displayData.longitude)) : NaN
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng)

  const locationParts = [displayData.address, displayData.city].filter(Boolean)
  const fullAddress = locationParts.join(', ')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullAddress)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard not available — silently ignore
    }
  }

  return (
    <>
      <section className="px-5 sm:px-10 lg:px-20 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto">

          {/* Header */}
          <motion.div
            variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={0}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(200,145,74,0.1)' }}>
                <MapPin className="w-4 h-4 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold tracking-widest uppercase opacity-50 mb-1">Find Us</p>
                <h2
                  className="text-3xl sm:text-4xl font-light leading-tight"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  Where to Find {restaurant.name}
                </h2>
              </div>
            </div>

            {hasCoords && (
              <a
                href={buildDirectionsUrl(lat, lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-light text-accent transition-all duration-300 hover:bg-accent/10 group"
                style={{ border: '1px solid rgba(200,145,74,0.3)' }}
              >
                <Navigation className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                Get Directions
              </a>
            )}
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Map */}
            <motion.div
              variants={scaleIn} initial="hidden" whileInView="show" viewport={{ once: true }}
              className="lg:col-span-2 relative rounded-3xl overflow-hidden aspect-[16/10]"
              style={{ border: '1px solid rgba(200,145,74,0.2)' }}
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
                    className="grayscale-[15%] contrast-[1.05]"
                  />

                  {/* subtle vignette so floating card stays legible */}
                  <div className="absolute inset-0 pointer-events-none"
                    style={{ background: 'linear-gradient(to top, rgba(14,11,7,0.55) 0%, transparent 35%)' }} />

                  {/* Floating "Open in Maps" card — mirrors the accent card pattern used elsewhere */}
                  <motion.a
                    href={buildViewUrl(restaurant.name, lat, lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={2}
                    className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-64 backdrop-blur-xl rounded-2xl px-4 py-3 shadow-2xl z-20 flex items-center gap-3 transition-transform duration-300 hover:-translate-y-0.5"
                    style={{
                      background: 'rgba(14,11,7,0.85)',
                      border: '1px solid rgba(200,145,74,0.3)',
                    }}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(200,145,74,0.15)' }}>
                      <MapPin className="w-4 h-4 text-accent" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-accent text-xs font-bold truncate">{restaurant.name}</div>
                      <div className="text-white/50 text-[10px] mt-0.5">Tap to open in Google Maps</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-white/40 shrink-0" />
                  </motion.a>
                </>
              ) : (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2"
                  style={{ background: 'linear-gradient(135deg, rgba(200,145,74,0.1), rgba(14,11,7,0.6))' }}
                >
                  <MapPin className="w-8 h-8 text-accent opacity-40" />
                  <span className="text-sm opacity-50">Map location not available</span>
                </div>
              )}
            </motion.div>

            {/* Address card */}
            <motion.div
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={1}
              className="rounded-3xl p-6 flex flex-col gap-6"
              style={{ border: '1px solid rgba(200,145,74,0.12)' }}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(200,145,74,0.1)' }}>
                  <MapPin className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <div className="text-base font-semibold mb-1">Address</div>
                  <div className="text-sm font-light opacity-60 leading-relaxed">
                    {fullAddress || 'Address not available'}
                  </div>
                </div>
              </div>

              {hasCoords && (
                <div className="flex items-center gap-2 text-[11px] font-light opacity-40 -mt-2">
                  <span>{lat.toFixed(5)}, {lng.toFixed(5)}</span>
                </div>
              )}

              <div className="h-px w-full" style={{ background: 'rgba(200,145,74,0.12)' }} />

              <div className="flex flex-col gap-3">
                <button
                  onClick={handleCopy}
                  disabled={!fullAddress}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-light transition-all duration-300 hover:bg-accent/10 disabled:opacity-40"
                  style={{ border: '1px solid rgba(200,145,74,0.3)' }}
                >
                  {copied ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4 text-accent" />}
                  {copied ? 'Copied!' : 'Copy Address'}
                </button>

                {hasCoords && (
                  <a
                    href={buildDirectionsUrl(lat, lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-secondary text-white transition-all duration-300 hover:scale-[1.02] hover:shadow-lg"
                    style={{ border: '1px solid rgba(200,145,74,0.35)' }}
                  >
                    <Navigation className="w-4 h-4" />
                    Get Directions
                  </a>
                )}
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* Branch Locations */}
      {branches.length > 0 && (
        <section className="px-5 sm:px-10 lg:px-20 py-12 lg:py-16">
          <div className="max-w-7xl mx-auto">
            <motion.div
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={0}
              className="flex items-center gap-3 mb-8"
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(200,145,74,0.1)' }}>
                <Building2 className="w-4 h-4 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold tracking-widest uppercase opacity-50 mb-1">Our Locations</p>
                <h2 className="text-3xl sm:text-4xl font-light leading-tight"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                  Find Us Near You
                </h2>
              </div>
            </motion.div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {branches.map((branch, i) => (
                <motion.div
                  key={branch.id}
                  variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i + 1}
                >
                  <Link
                    href={`/branch/${branch.id}`}
                    className="block rounded-3xl p-5 transition-all duration-300 hover:-translate-y-1 group"
                    style={{ border: '1px solid rgba(200,145,74,0.12)' }}
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: 'rgba(200,145,74,0.1)' }}>
                        <MapPin className="w-4 h-4 text-accent" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold group-hover:text-accent transition-colors truncate">{branch.name}</h3>
                        <p className="text-xs opacity-50 truncate">{branch.city}</p>
                      </div>
                    </div>
                    <p className="text-sm opacity-60 mb-4 line-clamp-2">{branch.address}</p>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                      View Branch <ExternalLink className="w-3 h-3" />
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      <WhyUsSection restaurant={restaurant} isLoading={isLoading} />
    </>
  )
}