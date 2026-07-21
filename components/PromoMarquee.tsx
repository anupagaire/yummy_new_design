'use client';

import { useState, useEffect } from 'react';
import { Sparkles, Tag } from 'lucide-react';
import { promosApi, PromoCode } from '@/lib/subscription-api';

function isExpired(d: string) {
  return new Date(d) < new Date();
}

// Minimum number of "slots" we want visible in one lap of the marquee.
// If there are fewer active promos than this, we repeat them so the
// strip never looks empty/sparse.
const MIN_VISIBLE_ITEMS = 8;

export default function PromoMarquee() {
  const [promos, setPromos] = useState<PromoCode[]>([]);

  useEffect(() => {
    const fetchPromos = async () => {
      try {
        // Fetch promos and filter only active & non-expired ones
        const res = await promosApi.list('page_size=50');
        const activePromos = res.results.filter(
          (p: PromoCode) => p.active && !isExpired(p.valid_until)
        );
        setPromos(activePromos);
      } catch (error) {
        console.error('Failed to fetch promos for marquee', error);
      }
    };
    fetchPromos();
  }, []);

  // Don't render anything if there are no active promos
  if (promos.length === 0) return null;

  // Repeat the base list enough times so a single/few promo(s) still
  // fill the strip nicely, then triplicate that for the seamless
  // infinite-scroll effect (translateX(-33.333%) trick).
  const repeatFactor = Math.max(1, Math.ceil(MIN_VISIBLE_ITEMS / promos.length));
  const filledPromos = Array.from({ length: repeatFactor }, () => promos).flat();
  const displayPromos = [...filledPromos, ...filledPromos, ...filledPromos];

  return (
    <div className="w-full overflow-hidden bg-gradient-to-r from-[#3d2410] via-[#6b4423] to-[#3d2410] py-3.5 relative border-b border-[#f5c26b]/20 shadow-[0_2px_12px_rgba(0,0,0,0.25)]">
      {/* Fade edges for a polished, premium look */}
      <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-[#3d2410] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-[#3d2410] to-transparent z-10 pointer-events-none" />

      {/* Inline animation styles (no tailwind config needed) */}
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
      `}</style>

      <div className="flex gap-4 animate-marquee w-max">
        {displayPromos.map((promo, index) => {
          const discountLabel =
            promo.discount_type === 'percentage'
              ? `${parseFloat(promo.discount_value)}% OFF`
              : `Rs. ${parseFloat(promo.discount_value).toLocaleString()} OFF`;

          return (
            <div
              key={`${promo.id}-${index}`}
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