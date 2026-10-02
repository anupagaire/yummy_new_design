'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

/**
 * The search-results menu card — one row per dish.
 *
 * Extracted from `MenuComparison` (the /menusearch page) so other listing
 * surfaces, starting with the `/dishes/[dish]` comparison page, can render the
 * exact same card. Keeping one component means the "🛒 Order" affordance and
 * the visual language stay identical everywhere a customer compares dishes.
 *
 * Ordering writes to the shared `qr_menu_cart` and opens that restaurant's menu,
 * matching the /menusearch behaviour.
 */

export interface MenuResultCardData {
  id: number;
  name: string;
  description?: string | null;
  priceNum: number;
  priceWithVat: number;
  vatPct: number;
  ratingNum: number;
  rating_count: number;
  acceptsOnline: boolean;
  restaurantName: string;
  restaurantCity: string;
  restaurantSlug: string;
  restaurantPhoto: string | null;
  distance_km?: number | null;
}

function StarRow({ rating, count }: { rating: number; count: number }) {
  return (
    <div className="flex items-center gap-1">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className="text-sm" style={{ color: s <= Math.round(rating) ? '#FFB703' : '#e5e7eb' }}>
            ★
          </span>
        ))}
      </div>
      {count > 0 && (
        <span className="text-[10px] text-primary/50">
          {rating.toFixed(1)} ({count})
        </span>
      )}
    </div>
  );
}

export default function MenuResultCard({ r, rank }: { r: MenuResultCardData; rank: number }) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-md hover:border-accent/40 transition-all group">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
          rank === 0
            ? 'bg-accent text-primary'
            : rank === 1
            ? 'bg-gray-300 text-gray-700'
            : rank === 2
            ? 'bg-accent/70 text-primary'
            : 'bg-gray-100 text-primary/60'
        }`}
      >
        {rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : `#${rank + 1}`}
      </div>

      <Link href={`/restaurants/${r.restaurantSlug}`} className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0">
        {r.restaurantPhoto ? (
          <Image src={r.restaurantPhoto} alt={r.restaurantName} fill className="object-cover" sizes="64px" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">🍽️</div>
        )}
      </Link>

      <Link href={`/restaurants/${r.restaurantSlug}`} className="flex-1 min-w-0">
        <p className="font-semibold text-primary text-sm group-hover:underline truncate">{r.restaurantName}</p>
        <p className="text-xs text-primary/60 mb-1">
          📍 {r.restaurantCity} · <span className="text-primary/80 font-medium">{r.name}</span>
          {r.distance_km != null && (
            <span className="ml-1.5 text-secondary font-semibold">· {r.distance_km.toFixed(1)} km</span>
          )}
        </p>
        {r.description && <p className="text-xs text-primary/50 truncate">{r.description}</p>}
        <div className="mt-1">
          {r.rating_count > 0 ? (
            <StarRow rating={r.ratingNum} count={r.rating_count} />
          ) : (
            <span className="text-[10px] text-primary/40">No ratings yet</span>
          )}
        </div>
      </Link>

      <div className="text-right shrink-0 flex flex-col items-end gap-2">
        <div>
          <p className="text-sm font-bold text-primary">Rs. {r.priceNum.toLocaleString()}</p>
          {r.vatPct > 0 && (
            <p className="text-[9px] text-primary/40 font-medium">+ {r.vatPct}% VAT</p>
          )}
        </div>
        {r.acceptsOnline && r.restaurantSlug && (
          <button
            onClick={() => {
              const cartKey = 'qr_menu_cart';
              try {
                const existing = JSON.parse(localStorage.getItem(cartKey) || '[]');
                const found = existing.find((c: any) => c.item?.id === r.id);
                if (found) {
                  found.quantity += 1;
                } else {
                  existing.push({
                    item: {
                      id: r.id,
                      name: r.name,
                      description: r.description || '',
                      price: r.priceNum,
                      price_with_vat: r.priceWithVat,
                      vat_percentage: r.vatPct,
                      image: r.restaurantPhoto,
                      category: r.restaurantName,
                    },
                    quantity: 1,
                  });
                }
                localStorage.setItem(cartKey, JSON.stringify(existing));
              } catch { /* ignore */ }
              router.push(`/restaurants/${r.restaurantSlug}/menu`);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
            style={{ background: '#513012' }}
          >
            🛒 Order
          </button>
        )}
      </div>
    </div>
  );
}
