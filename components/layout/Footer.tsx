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
interface FooterProps {
  data?: FooterData | null;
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

function SocialIcon({ icon }: { icon: string }) {
  const cls = 'w-4 h-4';
  switch (icon.toLowerCase()) {
    case 'facebook':  return <Facebook className={cls} />;
    case 'instagram': return <Instagram className={cls} />;
    case 'twitter':   return <Twitter className={cls} />;
    default:          return null;
  }
}

function BrandSection({ brand }: { brand: Brand }) {
  return (
    <div className="text-center sm:text-left">
      <Link
        href="/"
        className="flex items-center justify-center sm:justify-start gap-3 mb-4 hover:opacity-80 transition-opacity group"
      >
        {brand.logo ? (
          <div className="relative w-32 h-20 sm:w-40 sm:h-24 shrink-0">
            <Image
              src={brand.logo}
              alt={brand.name}
              fill
              sizes="160px"
              className="object-contain transition-transform group-hover:scale-105"
            />
          </div>
        ) : null}

        <h2 className="text-2xl sm:text-3xl font-bold text-black group-hover:text-[#FFB703] transition-colors">
          {brand.name}
        </h2>
      </Link>

      <div
        className="text-black/60 text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: brand.description }}
      />
      <p className="text-black/60 text-sm mt-2">{brand.tagline}</p>
    </div>
  );
}

function LinksColumn({ column }: { column: Column }) {
  const items = column.items as LinkItem[];
  return (
    <div className="text-center sm:text-left">
      <h3 className="font-bold mb-4 text-base sm:text-lg text-[#FFB703]">{column.title}</h3>
      <div className="space-y-2.5 sm:space-y-3 text-black/60">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block text-sm hover:text-[#E63946] transition-colors"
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
      <h3 className="font-bold mb-4 text-base sm:text-lg text-[#FFB703]">{column.title}</h3>
      <div className="space-y-3 sm:space-y-4 text-black/60 flex flex-col items-center sm:items-start">
        <div className="flex items-start gap-3 text-sm">
          <MapPin className="mt-0.5 w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#E63946]" />
          <div className="text-left">
            {contact.addressLine1}
            <br />
            {contact.addressLine2}
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <Phone className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#E63946]" />
          <a href={`tel:${contact.phone}`} className="hover:text-black transition-colors">
            {contact.phone}
          </a>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Mail className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#E63946]" />
          <a href={`mailto:${contact.email}`} className="hover:text-black transition-colors break-all">
            {contact.email}
          </a>
        </div>
      </div>
    </div>
  );
}

export default function Footer({ data }: FooterProps) {
  if (!data) return null;

  return (
    <footer className="bg-primary/10 text-black">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
          <div className="sm:col-span-2 lg:col-span-1">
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

        <div className="border-t border-black/10 mt-10 sm:mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-black/50 text-center sm:text-left">
          <span>© {new Date().getFullYear()} Yummy Nepal. All rights reserved.</span>
          {data.socials.length > 0 && (
            <div className="flex items-center gap-3">
              {data.socials.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.name}
                  className="w-9 h-9 rounded-full bg-black/10 flex items-center justify-center text-black hover:bg-[#E63946] transition-all"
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