'use client';

import { useState, useEffect, useRef } from 'react';
import { Sparkles, Tag } from 'lucide-react';
import { promosApi, PromoCode } from '@/lib/promo-api';

function isExpired(d: string) {
  return new Date(d) < new Date();
}

const VISIBLE_DURATION_MS = 3500; // how long a promo sits still in the center
const SLIDE_DURATION_MS = 500; // must match the CSS transition duration below

type SlideState = 'entering' | 'idle' | 'exiting';

export default function PromoMarquee() {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideState, setSlideState] = useState<SlideState>('idle');
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let cancelled = false;

    const fetchPromos = async () => {
      try {
        // Hits: {NEXT_PUBLIC_API_URL}/api/v1/subscription/promos/available/?page_size=50
        const res = await promosApi.getAvailable('page_size=50');

        // Be defensive about the response shape: normally this is a
        // paginated DRF response ({ results: [...] }), but handle a
        // plain array too in case the endpoint isn't paginated.
        const rawResults: PromoCode[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.results)
          ? res.results
          : [];

        if (rawResults.length === 0) {
          console.warn(
            '[PromoMarquee] No results array found in API response — check the console log above for the actual shape.'
          );
        }

        // /available/ already filters server-side, but we double-check
        // client-side in case of clock drift or caching.
        const activePromos = rawResults.filter((p) => !isExpired(p.valid_until));

        if (!cancelled) setPromos(activePromos);
      } catch (error) {
        console.error('Failed to fetch promos for marquee', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPromos();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ticker cycle: slide in -> sit idle -> slide out -> swap -> repeat.
  useEffect(() => {
    if (promos.length <= 1) return;

    const cycle = () => {
      // 1. sit idle in the center
      const t1 = setTimeout(() => {
        setSlideState('exiting');
        // 2. after exit animation finishes, swap to next promo and enter
        const t2 = setTimeout(() => {
          setActiveIndex((prev) => (prev + 1) % promos.length);
          setSlideState('entering');
          // 3. next frame, settle into idle so the enter transition plays
          const t3 = setTimeout(() => {
            setSlideState('idle');
            cycle();
          }, 30);
          timeoutsRef.current.push(t3);
        }, SLIDE_DURATION_MS);
        timeoutsRef.current.push(t2);
      }, VISIBLE_DURATION_MS);
      timeoutsRef.current.push(t1);
    };

    cycle();
    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
    };
  }, [promos.length]);

  // Nothing to show yet, or nothing active — render nothing rather than
  // an empty gold bar.
  if (loading || promos.length === 0) return null;

  const promo = promos[activeIndex];
  const rawValue = Math.abs(parseFloat(promo.discount_value));
  const discountLabel =
    promo.discount_type === 'percentage'
      ? `${rawValue}% OFF`
      : `Rs. ${rawValue.toLocaleString()} OFF`;

  const slideClass =
    slideState === 'entering'
      ? 'opacity-0 translate-x-10'
      : slideState === 'exiting'
      ? 'opacity-0 -translate-x-10'
      : 'opacity-100 translate-x-0';

  return (
    <div className="w-full overflow-hidden bg-gradient-to-r from-[#3d2410] via-[#6b4423] to-[#3d2410] py-3 relative border-b border-[#f5c26b]/20 shadow-[0_2px_12px_rgba(0,0,0,0.25)]">
      <style>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .promo-shimmer {
          background: linear-gradient(90deg, #f5c26b 0%, #fff5da 50%, #f5c26b 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .promo-slide {
          transition: opacity ${SLIDE_DURATION_MS}ms ease, transform ${SLIDE_DURATION_MS}ms ease;
        }
        @media (prefers-reduced-motion: reduce) {
          .promo-slide { transition: none; }
        }
      `}</style>

      {/* subtle edge fades so the sliding item doesn't clip harshly */}
      <div className="absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-[#3d2410] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-[#3d2410] to-transparent z-10 pointer-events-none" />

      <div className="flex items-center justify-center gap-3 px-4 overflow-hidden">
        {/* Static label — always visible regardless of which promo is active */}
        <span className="hidden sm:flex items-center gap-1.5 text-white/80 text-sm font-medium shrink-0">
          <Sparkles className="w-4 h-4 text-[#f5c26b]" />
          Use this promo
        </span>

        <span className="hidden sm:inline text-white/25 shrink-0">•</span>

        {/* Ticker viewport — fixed width area where the sliding promo lives */}
        <div className="relative flex items-center justify-center min-w-0">
          <div className={`promo-slide flex items-center gap-3 ${slideClass}`}>
            <span className="flex items-center gap-1.5 text-white text-sm shrink-0">
              <Tag className="w-3.5 h-3.5 text-white/60 shrink-0" />
              <span className="font-mono font-bold tracking-wider promo-shimmer">
                {promo.code}
              </span>
            </span>

            <span className="text-[#3d2410] bg-[#f5c26b] font-extrabold text-xs px-2 py-0.5 rounded-full w-fit tracking-wide shrink-0">
              {discountLabel}
            </span>

            {promo.description && (
              <span className="text-white/70 text-xs italic hidden md:inline max-w-[220px] truncate">
                {promo.description}
              </span>
            )}
          </div>
        </div>

        {/* Dots showing position, only if more than one promo */}
        {promos.length > 1 && (
          <div className="hidden sm:flex items-center gap-1 ml-2 shrink-0">
            {promos.map((_, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                  i === activeIndex ? 'bg-[#f5c26b] w-3' : 'bg-white/25'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}