'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Store, ArrowRight, PlayCircle, X } from 'lucide-react'

interface HelpCardProps {
  title?: string
  subtitle?: string
  variant?: 'default' | 'compact'
  href?: string
  className?: string
  ctaLabel?: string
  /** YouTube video ID — if passed, shows a play button that opens modal */
  videoId?: string
  /** Label for the "go to help page" CTA */
  helpLabel?: string
}

const GRAIN_SVG = `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.05'/%3E%3C/svg%3E")`

export default function HelpCard({
  title = 'Running a restaurant?',
  subtitle = 'See how to set up your QR menu, dashboard, and reviews on YummyNepal.',
  variant = 'default',
  href = '/help',
  className = '',
  ctaLabel = 'Owner Guide',
  videoId,
  helpLabel = 'Read Guide',
}: HelpCardProps) {
  const isCompact = variant === 'compact'
  const [videoOpen, setVideoOpen] = useState(false)

  // Replaces framer-motion's `whileInView` (once, amount: 0.4): reveal when the
  // card first scrolls into view, then stop observing. Same pattern as
  // `AnimatedNumber` in FeatureShowcase. The styles live in globals.css under
  // `.help-reveal`.
  const revealRef = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const el = revealRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true)
          obs.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <>
      <div ref={revealRef} className={`help-reveal ${revealed ? 'is-visible' : ''} ${className}`}>
        <div
          className="group relative overflow-hidden rounded-2xl"
          style={{
            background:
              'linear-gradient(135deg, rgba(20,20,28,0.95) 0%, rgba(12,12,18,0.98) 100%)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow:
              '0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)',
          }}
        >
          {/* Animated gradient top rule */}
          <div className="w-full h-[2px] overflow-hidden relative">
            <div
              className="help-rule absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #E63946 20%, #FFB703 50%, #E63946 80%, transparent 100%)',
                backgroundSize: '200% 100%',
              }}
            />
          </div>

          {/* Grain */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: GRAIN_SVG,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
              opacity: 0.6,
            }}
          />

          {/* Amber hover glow */}
          <div
            className="absolute -inset-20 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(circle at 80% 50%, rgba(255,183,3,0.12), transparent 55%)',
            }}
          />

          {/* Content */}
          <div
            className={`relative flex items-center gap-4 ${
              isCompact ? 'px-4 py-3' : 'px-5 sm:px-6 py-4 sm:py-5'
            }`}
          >
            {/* ── Play button (video) OR Store badge (no video) ── */}
            {videoId ? (
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                aria-label="Play video tour"
                className="shrink-0 flex items-center justify-center rounded-xl relative transition-transform hover:scale-105"
                style={{
                  width: isCompact ? 38 : 46,
                  height: isCompact ? 38 : 46,
                  background:
                    'linear-gradient(135deg, rgba(230,57,70,0.22) 0%, rgba(255,183,3,0.18) 100%)',
                  border: '1px solid rgba(255,183,3,0.3)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
                }}
              >
                <span
                  className="absolute inset-0 rounded-xl animate-ping opacity-20"
                  style={{ background: 'rgba(255,183,3,0.35)' }}
                />
                <PlayCircle
                  size={isCompact ? 20 : 24}
                  style={{ color: '#FFB703' }}
                />
              </button>
            ) : (
              <div
                className="shrink-0 flex items-center justify-center rounded-xl"
                style={{
                  width: isCompact ? 38 : 46,
                  height: isCompact ? 38 : 46,
                  background:
                    'linear-gradient(135deg, rgba(230,57,70,0.18) 0%, rgba(255,183,3,0.14) 100%)',
                  border: '1px solid rgba(255,183,3,0.25)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
                }}
              >
                <Store size={isCompact ? 18 : 22} style={{ color: '#FFB703' }} />
              </div>
            )}

            {/* ── Text — clickable to help page ── */}
            <Link href={href} className="flex-1 min-w-0 group/text">
              {!isCompact && (
                <span
                  className="uppercase block mb-1"
                  style={{
                    fontSize: 9,
                    letterSpacing: '0.24em',
                    color: 'rgba(255,183,3,0.75)',
                    fontWeight: 700,
                  }}
                >
                  {videoId ? 'Watch · For Restaurant Owners' : 'For Restaurant Owners'}
                </span>
              )}
              <h3
                className="text-white font-semibold leading-tight truncate group-hover/text:text-amber-200 transition-colors"
                style={{
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontSize: isCompact ? 14.5 : 16.5,
                  letterSpacing: '-0.01em',
                }}
              >
                {title}
              </h3>
              <p
                className={`${
                  isCompact
                    ? 'text-[11px] mt-0.5 truncate'
                    : 'mt-1 text-xs sm:text-[13px] leading-snug'
                }`}
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                {subtitle}
              </p>
            </Link>

            {/* ── Right side CTAs ── */}
            <div className="shrink-0 flex items-center gap-2">
              {/* Watch button (only if video) */}
              {videoId && (
                <button
                  type="button"
                  onClick={() => setVideoOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-xs transition-transform hover:scale-105"
                  style={{
                    background: 'rgba(255,183,3,0.12)',
                    border: '1px solid rgba(255,183,3,0.35)',
                    color: '#FFB703',
                  }}
                >
                  <PlayCircle size={12} />
                  <span className="hidden sm:inline">Watch</span>
                </button>
              )}

              {/* Go to help page CTA */}
              <Link
                href={href}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-xs text-white transition-transform duration-300 hover:translate-x-0.5"
                style={{
                  background:
                    'linear-gradient(135deg, #E63946 0%, #c62828 100%)',
                  boxShadow: '0 4px 16px rgba(230,57,70,0.35)',
                }}
              >
                <span className="hidden sm:inline">
                  {videoId ? helpLabel : ctaLabel}
                </span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          {/* Bottom accent line */}
          {!isCompact && (
            <div
              className="absolute bottom-0 left-5 right-5 h-[1px] opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'linear-gradient(90deg, transparent, rgba(255,183,3,0.5), transparent)',
              }}
            />
          )}
        </div>
      </div>

      {/* ── Video Modal ──
          `AnimatePresence` used to fade this in *and* out. The enter is now
          pure CSS (see `.help-backdrop-in` / `.help-dialog-in`); dropping the
          exit animation is what removes the motion library from this component. */}
      {videoOpen && videoId && (
          <div
            className="help-backdrop-in fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}
            onClick={() => setVideoOpen(false)}
          >
            <div
              onClick={e => e.stopPropagation()}
              className="help-dialog-in relative w-full max-w-4xl rounded-xl overflow-hidden"
              style={{
                aspectRatio: '16 / 9',
                background: '#000',
                boxShadow: '0 24px 80px rgba(0,0,0,0.7)',
              }}
            >
              <iframe
                src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
                title="YummyNepal — Owner Tour"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
                style={{ border: 0 }}
              />
              <button
                onClick={() => setVideoOpen(false)}
                aria-label="Close video"
                className="absolute top-2 right-2 flex items-center justify-center w-9 h-9 rounded-full transition-colors"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  color: '#fff',
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>
      )}
    </>
  )
}