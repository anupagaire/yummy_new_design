'use client';

import { sanitizeHTML } from "@/lib/sanitize";
import Link from 'next/link';
import { Phone, Mail, MapPin, Facebook, Instagram, Twitter, Linkedin,Youtube } from 'lucide-react';
import Image from 'next/image';

interface Brand {
  logo: string;
  name: string;
  tagline: string;
  description: string;
}

interface LinkItem {
  href: string;
  label: string;
}

interface ContactItems {
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
}

interface Column {
  type: 'links' | 'contact';
  title: string;
  items: LinkItem[] | ContactItems;
}

interface Social {
  href: string;
  icon: string;
  name: string;
}

interface FooterData {
  brand: Brand;
  columns: Column[];
  socials: Social[];
}

interface FooterProps {
  data?: FooterData | null;
  loading?: boolean;
}

// ── Social Icons ──
function SocialIcon({ icon }: { icon: string }) {
  const cls = 'w-3.5 h-3.5 sm:w-4 sm:h-4';
  switch (icon.toLowerCase()) {
    case 'facebook':  return <Facebook className={cls} />;
    case 'instagram': return <Instagram className={cls} />;
    case 'twitter':   return <Twitter className={cls} />;
    case 'linkedin':  return <Linkedin className={cls} />;
        case 'youtube':   return <Youtube className={cls} />;  

    default:          return null;
  }
}

// ── Skeleton Components ──
function SkeletonBrandSection() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="flex items-center justify-center sm:justify-start gap-2 mb-2 sm:mb-3">
        <div className="relative w-20 h-14 sm:w-28 sm:h-16 lg:w-32 lg:h-20 shrink-0 bg-black/10 rounded-lg" />
        <div className="h-5 sm:h-7 w-20 sm:w-28 bg-black/10 rounded-full" />
      </div>
      <div className="space-y-1.5">
        <div className="h-2.5 w-full bg-black/5 rounded-full" />
        <div className="h-2.5 w-5/6 bg-black/5 rounded-full" />
      </div>
      <div className="h-2.5 w-24 bg-black/10 rounded-full mt-2" />
    </div>
  );
}

function SkeletonLinksColumn() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="h-4 sm:h-5 w-20 sm:w-24 bg-black/10 rounded-full mb-2 sm:mb-3" />
      <div className="h-0.5 w-8 bg-black/10 rounded-full mb-3 mx-auto sm:mx-0" />
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-2.5 w-full bg-black/5 rounded-full" />
        ))}
      </div>
    </div>
  );
}

function SkeletonContactColumn() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="h-4 sm:h-5 w-24 sm:w-28 bg-black/10 rounded-full mb-2 sm:mb-3" />
      <div className="h-0.5 w-8 bg-black/10 rounded-full mb-3 mx-auto sm:mx-0" />
      <div className="space-y-3 flex flex-col items-center sm:items-start">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-black/10 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="h-2.5 w-28 sm:w-32 bg-black/5 rounded-full" />
            <div className="h-2.5 w-24 sm:w-28 bg-black/5 rounded-full" />
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-black/10 shrink-0" />
          <div className="h-2.5 w-24 bg-black/5 rounded-full" />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-black/10 shrink-0" />
          <div className="h-2.5 w-28 bg-black/5 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function SkeletonSocialIcon() {
  return <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/10 animate-pulse" />;
}

function SkeletonFooter() {
  // Same outer box as the real footer (border, inner padding, no extra outer
  // padding) so the streamed swap from skeleton to content does not shift the
  // page — this renders as the Suspense fallback in the root layout.
  return (
    <footer>
      <div className="relative overflow-hidden border-t border-black/5">
        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8 lg:py-10">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            <div className="col-span-2 sm:col-span-2 lg:col-span-1">
              <SkeletonBrandSection />
            </div>
            <SkeletonLinksColumn />
            <SkeletonLinksColumn />
            <SkeletonContactColumn />
          </div>

          <div className="border-t border-black/10 mt-5 sm:mt-8 pt-3 sm:pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] sm:text-xs">
            <div className="h-2.5 w-36 sm:w-48 bg-black/10 rounded-full animate-pulse" />
            <div className="flex items-center gap-2 sm:gap-3">
              {[...Array(3)].map((_, i) => (
                <SkeletonSocialIcon key={i} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── Real Components ──
function SectionHeading({ title }: { title: string }) {
  return (
    <div className="mb-3 sm:mb-4">
      <h3 className="font-bold text-sm sm:text-base lg:text-lg text-black">{title}</h3>
      <span className="block w-8 h-[3px] mt-1.5 bg-black/20 rounded-full mx-auto sm:mx-0" />
    </div>
  );
}

function BrandSection({ brand }: { brand: Brand }) {
  // Check if logo exists and is not empty
  const hasLogo = brand.logo && brand.logo.trim() !== '';
  const logoSrc = hasLogo ? brand.logo : '/vertical.svg';

  return (
    <div className="text-center sm:text-left">
      <Link
        href="/"
        className="flex items-center justify-center sm:justify-start gap-2 mb-2 sm:mb-3 hover:opacity-80 transition-opacity group"
      >
        <div className="relative w-20 h-14 sm:w-28 sm:h-16 lg:w-32 lg:h-20 shrink-0">
          <Image
            src={logoSrc}
            alt={brand.name || 'Yummy Nepal'}
            fill
            // This logo is the reported LCP element on short pages (e.g. the
            // public menu), so load it eagerly instead of letting Next warn.
            loading="eager"
            sizes="(max-width: 640px) 80px, (max-width: 1024px) 112px, 128px"
            className="object-contain transition-transform group-hover:scale-105"
            onError={(e) => {
              const target = e.currentTarget as HTMLImageElement;
              if (target.src !== '/vertical.svg') {
                target.src = '/vertical.svg';
              }
            }}
          />
        </div>
        {brand.name && (
          <span className="font-bold text-lg sm:text-xl lg:text-2xl text-black">
            {brand.name}
          </span>
        )}
      </Link>

      {brand.description && (
        <div
          className="text-black/60 text-xs sm:text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: sanitizeHTML(brand.description) }}
        />
      )}
      {brand.tagline && (
        <p className="text-black/40 text-xs sm:text-sm mt-1">{brand.tagline}</p>
      )}
    </div>
  );
}

function LinksColumn({ column }: { column: Column }) {
  const items = column.items as LinkItem[];
  return (
    <div className="text-center sm:text-left">
      <SectionHeading title={column.title} />
      <div className="space-y-1.5 sm:space-y-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block text-xs sm:text-sm text-black/60 hover:text-black transition-colors"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function ContactColumn({ column }: { column: Column }) {
  const contact = column.items as ContactItems;
  return (
    <div className="text-center sm:text-left">
      <SectionHeading title={column.title} />
      <div className="space-y-2 sm:space-y-2.5 flex flex-col items-center sm:items-start">
        <div className="flex items-start gap-2 text-xs sm:text-sm text-black/60">
          <MapPin className="mt-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-black/40" />
          <div className="text-left">
            {contact.addressLine1}
            <br />
            {contact.addressLine2}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm text-black/60">
          <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-black/40" />
          <a href={`tel:${contact.phone}`} className="hover:text-black transition-colors">
            {contact.phone}
          </a>
        </div>
        <div className="flex items-center gap-2 text-xs sm:text-sm text-black/60">
          <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-black/40" />
          <a href={`mailto:${contact.email}`} className="hover:text-black transition-colors break-all">
            {contact.email}
          </a>
        </div>
      </div>
    </div>
  );
}

// ── Main Footer Component ──
export default function Footer({ data, loading = false }: FooterProps) {
  if (loading) return <SkeletonFooter />;
  if (!data) return null;

  // Check if brand has logo
  const hasLogo = data.brand?.logo && data.brand.logo.trim() !== '';

  return (
    <footer>
      <div className="relative overflow-hidden bg-white/50 backdrop-blur-sm border-t border-black/5">
        {/* Decorative background — a plain CSS background rather than next/image,
            so this large footer art is never mistaken for the LCP element. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.30]"
          style={{
            backgroundImage: 'url(/himal1.png)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8 lg:py-10">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            <div className="col-span-2 sm:col-span-2 lg:col-span-1">
              <BrandSection brand={data.brand} />
            </div>
            {data.columns.map((col) =>
              col.type === 'contact' ? (
                <ContactColumn key={col.title} column={col} />
              ) : (
                <LinksColumn key={col.title} column={col} />
              )
            )}
          </div>

          <div className="border-t border-black/10 mt-5 sm:mt-8 pt-3 sm:pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] sm:text-xs text-black/80 text-center sm:text-left">
<span suppressHydrationWarning>
    © {new Date().getFullYear()} Yummy Nepal. All rights reserved. · A product by{" "}
    <a
      href="https://backbytetech.com"
      target="_blank"
      rel="noopener noreferrer"
      className="text-black/70 font-bold hover:text-black hover:underline transition-colors"
    >
      Back Byte Technology
    </a>
  </span>
            {data.socials && data.socials.length > 0 && (
              <div className="flex items-center gap-2 sm:gap-3">
                {data.socials.map((s) => (
                  <a
                    key={s.href}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.name}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white border border-black/10 flex items-center justify-center text-black/50 shadow-sm hover:bg-black hover:text-white hover:border-black transition-all duration-300"
                  >
                    <SocialIcon icon={s.icon} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}