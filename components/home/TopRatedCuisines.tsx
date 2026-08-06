import Link from "next/link";
import Image from "next/image";
import SectionHeader from '@/components/layout/SectionHeader';
import type { TopCuisineItem } from '@/lib/homeData';

const CUISINES = [
  { label: "Momo",     query: "momo",     tagline: "Best Momo in Town",      fallbackImage: "/momo.jpg" },
  { label: "Pizza",    query: "pizza",    tagline: "Best Pizza Near You",    fallbackImage: "/pizza.jpg" },
  { label: "Burger",   query: "burger",   tagline: "Top Burgers Ranked",     fallbackImage: "/burger.jpg" },
  { label: "Ice-cream", query: "icecream", tagline: "Best Ice-Cream Spots",    fallbackImage: "/icecream.jpg" },
  { label: "Coffee",   query: "coffee",   tagline: "Best Coffee Near You",   fallbackImage: "/coffeee.jpg" },
  { label: "Sekuwa",   query: "sekuwa",   tagline: "Top Sekuwa Places",      fallbackImage: "/sekuwa.jpg" },
];

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <span
          key={s}
          className="text-xs"
          style={{
            color: "#FFB703",
            opacity: s <= Math.round(rating) ? 1 : 0.2
          }}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function CuisineCard({
  cuisine,
  item,
}: {
  cuisine: (typeof CUISINES)[number];
  item: TopCuisineItem | null;
}) {
  // Use real image if available, otherwise use fallback
  const displayImage = item?.photo || cuisine.fallbackImage;

  return (
    <Link
      href={`/menusearch?q=${encodeURIComponent(cuisine.query)}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-primary/10 bg-white shadow-sm hover:shadow-xl hover:border-accent/40 transition-all duration-300 hover:-translate-y-1"
    >
      {/* Top photo area */}
      <div className="relative h-36 w-full overflow-hidden bg-primary/5">
        <Image
          src={displayImage}
          alt={item?.name || cuisine.label}
          fill
          className="object-cover group-hover:scale-110 transition-transform duration-500"
          sizes="(max-width: 768px) 50vw, 25vw"
        />

        {/* Overlay gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-primary/20 via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {item ? (
          <>
            <p className="text-[10px] font-bold uppercase tracking-widest text-accent">
              {cuisine.tagline}
            </p>
            <p className="font-semibold text-primary text-sm leading-tight line-clamp-1 group-hover:text-secondary transition-colors">
              {item.name}
            </p>
            <p className="text-xs text-primary/60 line-clamp-1 flex items-center gap-1">
              <span className="text-secondary">📍</span> {item.restaurantName}
              {item.restaurantCity ? ` • ${item.restaurantCity}` : ""}
            </p>
            <div className="mt-auto flex items-center justify-between pt-3">
              <div className="flex items-center gap-1.5">
                <Stars rating={item.rating} />
                <span className="text-[10px] text-primary/70 font-medium">
                  {item.rating.toFixed(1)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-[10px] font-bold uppercase tracking-widest text-accent">
              {cuisine.tagline}
            </p>
            <p className="text-xs text-primary/60">Tap to explore {cuisine.label} options</p>
          </>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="border-t border-primary/5 px-4 py-2.5 flex items-center justify-between bg-primary/[0.02] group-hover:bg-accent/5 transition-colors">
        <span className="text-[11px] font-semibold text-secondary">See all {cuisine.label}</span>
        <span className="text-sm font-bold text-secondary group-hover:translate-x-1 transition-transform inline-block">
          →
        </span>
      </div>
    </Link>
  );
}

// Server component — all 6 cuisines are fetched in parallel on the server (ISR-cached).
export default function TopRatedCuisines({ items }: { items: (TopCuisineItem | null)[] }) {
  return (
    <section className="px-6 py-6 bg-[#FAF9F6] relative overflow-hidden">
      {/* Background Blobs */}
      <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px]" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-secondary/10 rounded-full blur-[100px]" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />

      <div className="max-w-6xl mx-auto relative z-10">
        <SectionHeader
          badge="🏆 Crowd Favourites"
          title="Top Rated"
          highlight="by Cuisine"
          subtitle="The highest-rated dish in each category — based on real reviews."
          linkText="Explore all"
          linkHref="/menusearch"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-10">
          {CUISINES.map((cuisine, i) => (
            <CuisineCard key={cuisine.query} cuisine={cuisine} item={items[i] ?? null} />
          ))}
        </div>
      </div>
    </section>
  );
}
