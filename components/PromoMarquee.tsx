'use client';

import { useState, useEffect } from 'react';
import { Sparkles, Tag } from 'lucide-react';
import { promosApi, PromoCode } from '@/lib/promo-api';

function isExpired(d: string) {
  return new Date(d) < new Date();
}

const MIN_VISIBLE_ITEMS = 8;

export default function PromoMarquee() {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);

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

  // Nothing to show yet, or nothing active — render nothing rather than
  // an empty gold bar.
  if (loading || promos.length === 0) return null;

  // Repeat the base list so a single/few promo(s) still fill the strip,
  // then triplicate for the seamless infinite-scroll loop
  // (translateX(-33.333%) trick — needs exactly 3 identical copies).
  const repeatFactor = Math.max(1, Math.ceil(MIN_VISIBLE_ITEMS / promos.length));
  const filledPromos = Array.from({ length: repeatFactor }, () => promos).flat();
  const displayPromos = [...filledPromos, ...filledPromos, ...filledPromos];

  return (
    <div className="w-full overflow-hidden bg-gradient-to-r from-[#3d2410] via-[#6b4423] to-[#3d2410] py-3.5 relative border-b border-[#f5c26b]/20 shadow-[0_2px_12px_rgba(0,0,0,0.25)]">
      {/* Fade edges so items scroll in/out smoothly instead of clipping */}
      <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-[#3d2410] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-[#3d2410] to-transparent z-10 pointer-events-none" />

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
        .animate-marquee {
          animation: marquee 35s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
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
        @media (prefers-reduced-motion: reduce) {
          .animate-marquee { animation: none; }
        }
      `}</style>

      <div className="flex gap-4 animate-marquee w-max">
        {displayPromos.map((promo, index) => {
          const rawValue = Math.abs(parseFloat(promo.discount_value));
          const discountLabel =
            promo.discount_type === 'percentage'
              ? `${rawValue}% OFF`
              : `Rs. ${rawValue.toLocaleString()} OFF`;

          return (
            <div
              key={`${promo.code}-${index}`}
              className="flex-shrink-0 group flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl pl-3 pr-4 py-2.5 hover:bg-white/20 hover:border-[#f5c26b]/50 hover:shadow-[0_0_16px_rgba(245,194,107,0.35)] transition-all duration-300 cursor-default"
            >
              <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#f5c26b]/15 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[#f5c26b] animate-pulse" />
              </span>

              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <span className="flex items-center gap-1.5 text-white text-sm">
                  <Tag className="w-3.5 h-3.5 text-white/60" />
                  <span className="font-mono font-bold tracking-wider promo-shimmer">
                    {promo.code}
                  </span>
                </span>

                <span className="hidden sm:inline text-white/25">•</span>

                <span className="text-[#3d2410] bg-[#f5c26b] font-extrabold text-xs px-2 py-0.5 rounded-full w-fit tracking-wide">
                  {discountLabel}
                </span>

                {promo.description && (
                  <>
                    <span className="hidden sm:inline text-white/25">•</span>
                    <span className="text-white/70 text-xs italic hidden md:inline max-w-[200px] truncate">
                      {promo.description}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}