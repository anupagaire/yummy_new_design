import Link from 'next/link';
import { Phone, Mail, MapPin, Facebook, Instagram, Twitter } from 'lucide-react';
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

function SocialIcon({ icon }: { icon: string }) {
  const cls = 'w-3.5 h-3.5 sm:w-4 sm:h-4';
  switch (icon.toLowerCase()) {
    case 'facebook':  return <Facebook className={cls} />;
    case 'instagram': return <Instagram className={cls} />;
    case 'twitter':   return <Twitter className={cls} />;
    default:          return null;
  }
}

// ── Skeleton Components ─────────────────────────────────────
function SkeletonBrandSection() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="flex items-center justify-center sm:justify-start gap-2 sm:gap-3 mb-3 sm:mb-4">
        <div className="relative w-24 h-16 sm:w-32 sm:h-20 lg:w-40 lg:h-24 shrink-0 bg-primary/10 rounded-lg" />
        <div className="h-6 sm:h-8 w-24 sm:w-32 bg-primary/10 rounded-full" />
      </div>
      <div className="space-y-1.5 sm:space-y-2">
        <div className="h-2.5 sm:h-3 w-full bg-primary/5 rounded-full" />
        <div className="h-2.5 sm:h-3 w-5/6 bg-primary/5 rounded-full" />
        <div className="h-2.5 sm:h-3 w-4/6 bg-primary/5 rounded-full" />
      </div>
      <div className="h-2.5 sm:h-3 w-24 sm:w-32 bg-accent/20 rounded-full mt-2 sm:mt-3" />
    </div>
  );
}

function SkeletonLinksColumn() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="h-4 sm:h-5 w-20 sm:w-24 bg-accent/30 rounded-full mb-3 sm:mb-4" />
      <div className="space-y-2 sm:space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-2.5 sm:h-3 w-full bg-primary/10 rounded-full" />
        ))}
      </div>
    </div>
  );
}

function SkeletonContactColumn() {
  return (
    <div className="text-center sm:text-left animate-pulse">
      <div className="h-4 sm:h-5 w-24 sm:w-28 bg-accent/30 rounded-full mb-3 sm:mb-4" />
      <div className="space-y-3 sm:space-y-4 flex flex-col items-center sm:items-start">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-secondary/20 shrink-0 mt-0.5" />
          <div className="space-y-1.5 sm:space-y-2">
            <div className="h-2.5 sm:h-3 w-32 sm:w-40 bg-primary/10 rounded-full" />
            <div className="h-2.5 sm:h-3 w-28 sm:w-32 bg-primary/10 rounded-full" />
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-secondary/20 shrink-0" />
          <div className="h-2.5 sm:h-3 w-24 sm:w-28 bg-primary/10 rounded-full" />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-secondary/20 shrink-0" />
          <div className="h-2.5 sm:h-3 w-32 sm:w-36 bg-primary/10 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function SkeletonSocialIcon() {
  return <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-primary/10 animate-pulse" />;
}

function SkeletonFooter() {
  return (
    <footer className="bg-primary/[0.03] text-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-16">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8 lg:gap-10">
          <div className="col-span-2 sm:col-span-2 lg:col-span-1">
            <SkeletonBrandSection />
          </div>
          <SkeletonLinksColumn />
          <SkeletonLinksColumn />
          <SkeletonContactColumn />
        </div>

        <div className="border-t border-primary/10 mt-6 sm:mt-10 lg:mt-12 pt-4 sm:pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-[10px] sm:text-xs lg:text-sm">
          <div className="h-2.5 sm:h-3 w-36 sm:w-48 bg-primary/10 rounded-full animate-pulse" />
          <div className="flex items-center gap-2 sm:gap-3">
            {[...Array(3)].map((_, i) => (
              <SkeletonSocialIcon key={i} />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── Real Components ─────────────────────────────────────────
function BrandSection({ brand }: { brand: Brand }) {
  return (
    <div className="text-center sm:text-left">
      <Link
        href="/"
        className="flex items-center justify-center sm:justify-start gap-2 sm:gap-3 mb-3 sm:mb-4 hover:opacity-80 transition-opacity group"
      >
        {brand.logo ? (
          <div className="relative w-24 h-16 sm:w-32 sm:h-20 lg:w-40 lg:h-24 shrink-0">
            <Image
              src={brand.logo}
              alt={brand.name}
              fill
              sizes="(max-width: 640px) 96px, (max-width: 1024px) 128px, 160px"
              className="object-contain transition-transform group-hover:scale-105"
            />
          </div>
        ) : null}

        <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-primary group-hover:text-accent transition-colors">
          {brand.name}
        </h2>
      </Link>

      <div
        className="text-primary/60 text-xs sm:text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: brand.description }}
      />
      <p className="text-primary/60 text-xs sm:text-sm mt-1.5 sm:mt-2">{brand.tagline}</p>
    </div>
  );
}

function LinksColumn({ column }: { column: Column }) {
  const items = column.items as LinkItem[];
  return (
    <div className="text-center sm:text-left">
      <h3 className="font-bold mb-2 sm:mb-4 text-sm sm:text-base lg:text-lg text-primary">{column.title}</h3>
      <div className="space-y-2 sm:space-y-2.5 lg:space-y-3 text-primary/60">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block text-xs sm:text-sm hover:text-secondary transition-colors"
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
      <h3 className="font-bold mb-2 sm:mb-4 text-sm sm:text-base lg:text-lg text-primary">{column.title}</h3>
      <div className="space-y-2.5 sm:space-y-3 lg:space-y-4 text-primary/60 flex flex-col items-center sm:items-start">
        <div className="flex items-start gap-2 sm:gap-3 text-xs sm:text-sm">
          <MapPin className="mt-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 shrink-0 text-secondary" />
          <div className="text-left">
            {contact.addressLine1}
            <br />
            {contact.addressLine2}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
          <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 shrink-0 text-secondary" />
          <a href={`tel:${contact.phone}`} className="hover:text-primary transition-colors">
            {contact.phone}
          </a>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
          <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 shrink-0 text-secondary" />
          <a href={`mailto:${contact.email}`} className="hover:text-primary transition-colors break-all">
            {contact.email}
          </a>
        </div>
      </div>
    </div>
  );
}

// ── Main Footer Component ───────────────────────────────────
export default function Footer({ data, loading = false }: FooterProps) {
  if (loading) return <SkeletonFooter />;
  if (!data) return null;

  return (
    <footer className="bg-primary/3 text-primary relative overflow-hidden">
      {/* Subtle background blobs */}
      <div className="absolute top-0 left-0 w-75 h-75 bg-accent/5 rounded-full blur-[100px] -translate-y-1/2 -translate-x-1/4" />
      <div className="absolute bottom-0 right-0 w-75 h-75 bg-secondary/5 rounded-full blur-[100px] translate-y-1/2 translate-x-1/4" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-16">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8 lg:gap-10">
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

        <div className="border-t border-primary/10 mt-6 sm:mt-10 lg:mt-12 pt-4 sm:pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-[10px] sm:text-xs lg:text-sm text-primary/50 text-center sm:text-left">
          <span>© {new Date().getFullYear()} Yummy Nepal. All rights reserved.</span>
          {data.socials.length > 0 && (
            <div className="flex items-center gap-2 sm:gap-3">
              {data.socials.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.name}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-primary/5 flex items-center justify-center text-primary/80 hover:bg-secondary hover:text-white transition-all duration-300"
                >
                  <SocialIcon icon={s.icon} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}