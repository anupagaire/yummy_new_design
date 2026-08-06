import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Sparkles } from 'lucide-react';
import SectionHeader from '@/components/layout/SectionHeader';
import type { NewArrival } from '@/lib/homeData';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function resolvePhoto(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL?.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function daysAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function ArrivalCard({ r }: { r: NewArrival }) {
  const photo = resolvePhoto(r.cover_photo?.photo_url);
  const slug = toSlug(r.name);
  return (
    <div className="shrink-0 w-52">
      <Link
        href={`/restaurants/${slug}`}
        className="group flex flex-col rounded-2xl overflow-hidden border border-gray-200 hover:border-accent/50 bg-gray-100 hover:bg-gray-200 transition-all duration-300 h-full"
      >
        {/* Image */}
        <div className="relative h-36 overflow-hidden bg-gray-200 shrink-0">
          {photo ? (
            <Image
              src={photo}
              alt={r.name}
              fill
              sizes="208px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <span className="text-4xl opacity-20">🍽️</span>
            </div>
          )}

          <span
            className="absolute top-2.5 bg-accent text-white left-2.5 flex items-center gap-1 text-[9px] font-bold tracking-[0.15em] uppercase px-2 py-1 rounded-full z-10"
          >
            <Sparkles size={8} />
            New
          </span>

          <span className="absolute bottom-2 right-2 bg-black/45 text-white text-[9px] font-medium px-1.5 py-0.5 rounded-full backdrop-blur-sm">
            {daysAgo(r.created_on)}
          </span>
        </div>

        {/* Body */}
        <div className="flex flex-col flex-1 p-4 gap-1.5">
          <h3 className=" text-black font-bold text-base leading-snug line-clamp-1 group-hover:text-accent transition-colors">
            {r.name}
          </h3>
          <div className="flex items-center gap-1 text-secondary">
            <MapPin size={10} className="shrink-0" />
            <p className="text-xs truncate">{r.city}</p>
          </div>
        </div>
      </Link>
    </div>
  );
}

// Server component — data is fetched on the server (ISR-cached) and passed in.
export default function NewArrivals({ restaurants }: { restaurants: NewArrival[] }) {
  if (restaurants.length === 0) return null;

  return (
    <section className="relative py-10 bg-[#FDF8F0] overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 lg:px-16">
        <SectionHeader
          badge="  Just Launched"
          title="New"
          highlight=" Arrivals"
          subtitle=" Fresh additions to our platform. Explore the latest restaurants that have joined our community in the past month."
          linkText="  View all"
          linkHref="/restaurants"
          withDivider={false}
        />

        {/* Horizontal scroll strip */}
        <div
          className="flex gap-4 overflow-x-auto pb-3"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {restaurants.map((r) => (
            <ArrivalCard key={r.id} r={r} />
          ))}
        </div>

        {/* Mobile: view all link */}
        <div className="mt-4 sm:hidden text-center">
          <Link
            href="/restaurants"
            className="text-xs text-secondary/35 hover:text-accent transition-colors"
          >
            View all restaurants →
          </Link>
        </div>

        {/* Bottom rule */}
        <div className="mt-8 w-full h-px bg-accent/12" />
      </div>
    </section>
  );
}
