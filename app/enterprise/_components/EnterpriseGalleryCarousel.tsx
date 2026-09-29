'use client'

import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronRight, Camera } from 'lucide-react'

interface Photo {
  id: number | string
  photo_url: string
  purpose?: string
}

interface Props {
  photos: Photo[]
  restaurantName: string
  totalCount?: number
  isLoading?: boolean
}

/**
 * Viewport-width media query as an external store.
 *
 * The card geometry in `getCardStyle` used to read `window.innerWidth` during
 * render, which the server cannot evaluate — so the first client render
 * disagreed with the streamed HTML on narrow screens. Reading it through
 * `useSyncExternalStore` keeps the server and hydration snapshots at `false`
 * (desktop, i.e. what was rendered) and switches after hydration.
 */
const NARROW_QUERY = '(max-width: 639px)';
function subscribeNarrow(onChange: () => void) {
  const mq = window.matchMedia(NARROW_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
const getNarrowSnapshot = () => window.matchMedia(NARROW_QUERY).matches;
const getNarrowServerSnapshot = () => false;

function useIsNarrowViewport(): boolean {
  return useSyncExternalStore(subscribeNarrow, getNarrowSnapshot, getNarrowServerSnapshot);
}

function resolveUrl(url: string): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  const base = process.env.NEXT_PUBLIC_API_URL ?? ''
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`
}

function SkeletonGallery() {
  return (
    <section className="py-2 overflow-hidden animate-pulse">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-end justify-between mb-12">
          <div className="space-y-3">
            <div className="h-3 w-28 bg-white/10 rounded-full" />
            <div className="h-9 w-56 bg-white/10 rounded-lg" />
            <div className="h-3 w-40 bg-white/10 rounded-full" />
          </div>
          <div className="hidden md:block h-4 w-20 bg-white/10 rounded-full" />
        </div>
      </div>
      <div className="flex items-center justify-center gap-4 h-80 md:h-105">
        <div className="w-40 h-56 md:w-64 md:h-80 rounded-3xl bg-white/5 hidden md:block" />
        <div className="w-55 h-70 md:w-95 md:h-95 rounded-3xl bg-white/10" />
        <div className="w-40 h-56 md:w-64 md:h-80 rounded-3xl bg-white/5 hidden md:block" />
      </div>
      <div className="flex justify-center gap-2 mt-8">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="w-2.5 h-2.5 rounded-full bg-white/10" />
        ))}
      </div>
    </section>
  )
}

export default function EnterpriseGalleryCarousel({ photos, restaurantName, totalCount, isLoading }: Props) {
  const galleryPhotos = photos.filter(p => p.purpose === 'gallery')

  const [current, setCurrent] = useState(0)
  const touchStartX = useRef(0)
  const total = galleryPhotos.length
  const isNarrow = useIsNarrowViewport()

  const move = (dir: number) => {
    setCurrent((prev) => (prev + dir + total) % total)
  }

  useEffect(() => {
    if (total === 0) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') move(-1)
      if (e.key === 'ArrowRight') move(1)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [total])

  // Auto-play
  useEffect(() => {
    if (total <= 1) return
    const timer = setInterval(() => move(1), 4000)
    return () => clearInterval(timer)
  }, [total])

  const getCardStyle = (index: number): React.CSSProperties => {
    let offset = index - current
    if (offset > total / 2) offset -= total
    if (offset < -total / 2) offset += total

    const absOff = Math.abs(offset)
    if (absOff > 2) return { opacity: 0, pointerEvents: 'none', zIndex: 0 }

    const cardWidth = isNarrow ? 160 : 240
    const tx = offset * cardWidth
    const tz = absOff === 0 ? 0 : absOff === 1 ? -160 : -300
    const ry = offset * -18
    const scale = absOff === 0 ? 1 : absOff === 1 ? 0.78 : 0.58
    const opacity = absOff === 0 ? 1 : absOff === 1 ? 0.65 : 0.35

    return {
      transform: `translateX(calc(-50% + 50vw + ${tx}px)) translateY(-50%) translateZ(${tz}px) rotateY(${ry}deg) scale(${scale})`,
      opacity,
      zIndex: 10 - absOff,
      pointerEvents: 'auto',
      transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
    }
  }

  if (isLoading) return <SkeletonGallery />
  if (galleryPhotos.length === 0) return null

  return (      <section className="relative py-2 overflow-hidden">
      {/* Floating leaf decorations */}
      <Image
        src="/leaf.png"
        alt=""
        width={140}
        height={140}
        aria-hidden
        className="absolute -top-6 -left-10 w-24 md:w-36 opacity-10 -rotate-12 pointer-events-none select-none animate-[float_7s_ease-in-out_infinite]"
      />
      <Image
        src="/leaf.png"
        alt=""
        width={160}
        height={160}
        aria-hidden
        className="absolute top-1/3 -right-12 w-28 md:w-40 opacity-10 rotate-100 pointer-events-none select-none animate-[float_9s_ease-in-out_infinite_1s]"
      />
      <Image
        src="/leaf.png"
        alt=""
        width={120}
        height={120}
        aria-hidden
        className="absolute -bottom-8 left-1/4 w-20 md:w-32 opacity-10 rotate-45 pointer-events-none select-none animate-[float_8s_ease-in-out_infinite_0.5s]"
      />

      <div className="max-w-6xl mx-auto px-6">
        {/* Header */}
        <div className="flex items-end justify-between mb-12 relative">
          <div>
            <span className="inline-flex items-center gap-2 bg-[#FDF8F0] text-primary text-xs font-semibold uppercase tracking-widest px-3 py-1.5 rounded-full">
              <Camera size={13} className="text-accent-500" />
              Our Gallery
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mt-3">
              A Glimpse Inside
            </h2>
            <p className="text-secondary mt-2 text-sm">
              {totalCount ?? galleryPhotos.length} photos from {restaurantName}
            </p>
          </div>
          <Link
            href="/gallery"
            className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-accent-400 hover:text-accent-300 transition-colors"
          >
            View All <ChevronRight size={16} />
          </Link>
        </div>
      </div>

      {/* 3D Carousel */}
      <div className="relative">
        <div
          className="relative h-80 md:h-105 overflow-hidden"
          style={{ perspective: '1200px' }}
          onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const diff = touchStartX.current - e.changedTouches[0].clientX
            if (Math.abs(diff) > 40) move(diff > 0 ? 1 : -1)
          }}
        >
          {galleryPhotos.map((photo, i) => {
            const url = resolveUrl(photo.photo_url)
            if (!url) return null
            return (
              <div
                key={photo.id}
                className="absolute top-1/2 left-0 w-40 sm:w-55 md:w-95 h-52 sm:h-70 md:h-95 rounded-2xl sm:rounded-3xl overflow-hidden cursor-pointer shadow-2xl shadow-black/40"
                style={getCardStyle(i)}
                onClick={() => setCurrent(i)}
              >
                <Image
                  src={url}
                  alt={`${restaurantName} - Photo ${i + 1}`}
                  fill
                  className="object-cover"
                  sizes="380px"
                />

                {i === current && (
                  <div className="absolute inset-0 rounded-3xl ring-2 ring-accent-500 ring-offset-0" />
                )}

                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-secondary/70 to-transparent">
                  <p className="text-sm font-medium">
                    {restaurantName}
                  </p>
                  <p className="text-xs mt-0.5">
                    {i + 1} / {total}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        <button
          onClick={() => move(-1)}
          className="absolute left-2 sm:left-4 md:left-12 top-1/2 -translate-y-1/2 z-20 bg-[#FDF8F0] text-primary hover:bg-accent-500 hover:text-white w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-lg sm:text-xl transition-all shadow-lg"
          aria-label="Previous"
        >
          ←
        </button>
        <button
          onClick={() => move(1)}
          className="absolute right-2 sm:right-4 md:right-12 top-1/2 -translate-y-1/2 z-20 bg-[#FDF8F0] text-primary hover:bg-accent-500 hover:text-white w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-lg sm:text-xl transition-all shadow-lg"
          aria-label="Next"
        >
          →
        </button>
      </div>

      {/* Dots */}
      <div className="flex justify-center gap-2 mt-8 relative">
        {galleryPhotos.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            className={`rounded-full transition-all duration-300 ${
              i === current
                ? 'w-6 h-2.5 bg-accent-500'
                : 'w-2.5 h-2.5 bg-white/20 hover:bg-white/40'
            }`}
            aria-label={`Photo ${i + 1}`}
          />
        ))}
      </div>

      {/* Mobile view all */}
      <div className="text-center mt-8 md:hidden relative">
        <Link
          href="/gallery"
          className="inline-flex items-center gap-2 bg-accent-500 text-white font-semibold px-6 py-3 rounded-full text-sm"
        >
          View All Photos <ChevronRight size={16} />
        </Link>
      </div>
    </section>
  )
}