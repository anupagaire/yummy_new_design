import { sanitizeHTML } from "@/lib/sanitize";
import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Sparkles,
  Heart,
  Users,
  CheckCircle,
  Clock,
  Star,
  MapPin,
} from 'lucide-react';

import { getRestaurantBySlug } from '@/lib/restaurant';
import { siteUrl } from '@/lib/seo';
import { resolveUrl } from '@/lib/utils';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface Photo {
  id: number;
  photo_url: string;
  alt: string;
  purpose: string;
}

interface AboutData {
  id: number;
  restaurant: number;
  section_type: string;
  title: string;
  subtitle: string;
  content: string;
  meta_title: string;
  meta_description: string;
  is_published: boolean;
  photos: Photo[];
}

async function getAboutPage(restaurantId: number): Promise<AboutData | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant-site/restaurant/${restaurantId}/about/`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();

    let photos: Photo[] = [];
    if (data.id) {
      try {
        const photosRes = await fetch(
          `${BASE_URL}/api/v1/photo/?type=restaurant_website_section&purpose=about&object_id=${data.id}`,
          { cache: 'no-store' }
        );
        if (photosRes.ok) {
          const photosData = await photosRes.json();
          const photosList = photosData.results || photosData || [];
          photos = photosList.map((p: any) => ({
            id: p.id,
            photo_url: p.photo_url,
            alt: p.alt || '',
            purpose: p.purpose || 'about',
          }));
        }
      } catch {}
    }

    return {
      id: data.id,
      restaurant: data.restaurant,
      section_type: data.section_type,
      title: data.title,
      subtitle: data.subtitle,
      content: data.content,
      meta_title: data.meta_title,
      meta_description: data.meta_description,
      is_published: data.is_published,
      photos,
    };
  } catch {
    return null;
  }
}

// Some venues save "content" as flat plain text (line breaks, "• " bullets,
// short heading-like lines) instead of real HTML. If we detect that, we
// rebuild it into proper <h2>/<p>/<ul>/<blockquote> markup before sanitizing,
// so the prose styling actually has something to style.
function formatAboutContent(raw: string): string {
  const hasBlockHtml = /<\s*(p|div|h[1-6]|ul|ol|li|blockquote|table)\b/i.test(raw);
  if (hasBlockHtml) return raw;

  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const parts: string[] = [];
  let list: string[] = [];

  const flushList = () => {
    if (list.length) {
      parts.push(`<ul>${list.map((item) => `<li>${item}</li>`).join('')}</ul>`);
      list = [];
    }
  };

  const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

  for (const line of lines) {
    const bullet = line.match(/^[•\-*]\s*(.*)/);
    if (bullet && bullet[1]) {
      list.push(bullet[1]);
      continue;
    }
    flushList();

    if (/^["“].+["”]$/.test(line)) {
      parts.push(`<blockquote>${line.replace(/^["“]|["”]$/g, '')}</blockquote>`);
      continue;
    }

    const looksLikeHeading = line.length <= 45 && !/[.?!:,]$/.test(line) && line === titleCase(line);
    parts.push(looksLikeHeading ? `<h2>${line}</h2>` : `<p>${line}</p>`);
  }
  flushList();

  return parts.join('');
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantInfo = await getRestaurantBySlug(slug);
  if (!restaurantInfo) return { title: 'Restaurant Not Found' };

  const about = await getAboutPage(restaurantInfo.id);
  if (!about) return { title: 'About Us', robots: 'noindex, nofollow' };
  if (!about.is_published) return { title: about.title || 'About Us', robots: 'noindex, nofollow' };

  const pageUrl = siteUrl(`/restaurants/${slug}/about-us`);
  const title = about.meta_title || about.title || 'About Us';
  const description = about.meta_description || about.subtitle || `Learn more about ${about.title || 'this restaurant'}.`;
  const heroPhoto = (about.photos || []).find((p) => p.photo_url);
  const image = heroPhoto ? resolveUrl(heroPhoto.photo_url) : null;

  return {
    title,
    description,
    keywords: [about.title, 'About Us', 'Restaurant Story'].filter(Boolean),
    openGraph: {
      title,
      description,
      type: 'website',
      url: pageUrl,
      siteName: 'Yummy Nepal',
      ...(image && { images: [{ url: image, width: 1200, height: 630, alt: title }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image && { images: [image] }),
    },
    alternates: { canonical: pageUrl },
    robots: 'index,follow',
  };
}

export default async function RestaurantAboutUsPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantInfo = await getRestaurantBySlug(slug);
  if (!restaurantInfo) return notFound();

  const about = await getAboutPage(restaurantInfo.id);

  if (!about) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-2">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🍽️
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">About Page Not Available</h1>
          <p className="text-gray-500 mb-8 font-light">This restaurant hasn't created their about page yet.</p>
          <Link href={`/restaurants/${slug}`} className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Restaurant
          </Link>
        </div>
      </div>
    );
  }

  if (!about.is_published) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🔒
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">Page Not Published</h1>
          <p className="text-gray-500 mb-8 font-light">This about page is currently unpublished.</p>
          <Link href={`/restaurants/${slug}`} className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Restaurant
          </Link>
        </div>
      </div>
    );
  }

  const validPhotos = (about.photos || []).filter((p) => p.photo_url);
  const heroPhoto = validPhotos[0];
  const galleryPhotos = validPhotos.slice(1);

  // Static, venue-agnostic content — reads naturally for a restaurant, hotel, or cafe alike.
  const featureCards = [
    {
      icon: <Sparkles className="w-6 h-6 text-amber-600" />,
      title: 'Thoughtful Craft',
      desc: 'Every detail, from what we serve to how we welcome you, is considered and cared for.',
      number: '01',
    },
    {
      icon: <Heart className="w-6 h-6 text-amber-600" />,
      title: 'Genuine Hospitality',
      desc: 'Our team is here to make every visit feel personal, warm, and unhurried.',
      number: '02',
    },
    {
      icon: <Users className="w-6 h-6 text-amber-600" />,
      title: 'A Place for People',
      desc: 'Built to bring people together, whether for a meal, a stay, or a quiet moment.',
      number: '03',
    },
  ];

  const whyItems = [
    {
      icon: <CheckCircle className="w-5 h-5 text-amber-600" />,
      title: 'Consistent Quality',
      desc: 'We hold the same standard every day, not just on the good ones.',
    },
    {
      icon: <Clock className="w-5 h-5 text-amber-600" />,
      title: 'Reliable Experience',
      desc: "You'll know what to expect, every time you walk through the door.",
    },
    {
      icon: <Star className="w-5 h-5 text-amber-600" />,
      title: 'Personal Touch',
      desc: 'Small details and genuine attention set every visit apart.',
    },
    {
      icon: <MapPin className="w-5 h-5 text-amber-600" />,
      title: 'Rooted Locally',
      desc: 'Proudly part of this community, and grateful for it.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#faf8f5] overflow-x-hidden">
      <section className="relative pt-10 pb-8 md:pt-2 md:pb-6 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(217,163,74,0.08) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(217,163,74,0.06) 0%, transparent 40%)' }}
        />
        <div className="max-w-7xl mx-auto px-6 md:px-2 relative">
          <Link
            href={`/restaurants/${slug}`}
            className="inline-flex items-center gap-2 text-primary/40 hover:text-primary mb-8 text-sm transition-colors group"
          >
            <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
              <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" viewBox="0 0 16 16" fill="none">
                <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Back to Restaurant
          </Link>

          {/* <div className="relative rounded-[2.25rem] overflow-hidden h-[58vh] min-h-95 shadow-2xl shadow-black/10"> */}
<div className="relative w-full rounded-[2.25rem] overflow-hidden h-[58vh] min-h-95 shadow-2xl shadow-black/10">

            {heroPhoto ? (
              <>
                <Image src={heroPhoto.photo_url} alt={heroPhoto.alt || about.title || 'Restaurant'} fill priority className="object-cover" unoptimized />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <span className="text-8xl opacity-20">🍃</span>
              </div>
            )}
            <div className="absolute inset-4 border border-white/20 rounded-[1.85rem] pointer-events-none hidden sm:block" />
          </div>

          {/* Overlapping title card */}
          <div className="relative -mt-16 md:-mt-20 mx-4 md:mx-10">
            <div className="bg-white rounded-[1.75rem] shadow-xl border border-amber-100/70 p-8 md:p-12 max-w-2xl">
              <div className="flex items-center gap-3 mb-5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-amber-600">Our Story</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-5 leading-[1.05] tracking-tight break-words">
                {about.title || 'About Us'}
              </h1>
              {about.subtitle && (
                <p className="text-gray-500 text-lg leading-relaxed font-light">{about.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-7">
                <span
                  className="px-5 py-2 text-white rounded-full text-sm font-medium"
                  style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}
                >
                  Est. Restaurant
                </span>
                <span className="px-5 py-2 text-amber-700 rounded-full text-sm font-medium border border-amber-200 bg-amber-50/60">
                  Handcrafted Since Day One
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main>

        {/* FEATURE CARDS — static, works for any restaurant / hotel / cafe */}
        <section className="pt-6 pb-2 md:pb-8">
          <div className="max-w-7xl mx-auto px-6 md:px-12">
            <div className="flex items-center gap-4 mb-1">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold">
                Wh
              </div>
              <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">What We Stand For</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {featureCards.map((card, index) => (
                <div
                  key={index}
                  className="group relative bg-white rounded-2xl border border-amber-100/70 p-8 shadow-sm hover:shadow-xl transition-all duration-500 hover:-translate-y-1.5 overflow-hidden"
                >
                  <span className="absolute top-4 right-5 text-5xl font-bold text-amber-50 leading-none select-none">
                    {card.number}
                  </span>
                  <div className="relative w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300">
                    {card.icon}
                  </div>
                  <h3 className="relative text-xl font-bold text-primary mb-3 group-hover:text-amber-600 transition-colors">
                    {card.title}
                  </h3>
                  <p className="relative text-gray-500 font-light leading-relaxed">
                    {card.desc}
                  </p>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 to-amber-600 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-500" />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-2 md:pb-8">
          <div className="max-w-7xl mx-auto px-6 md:px-12">
            <div className="flex items-center gap-4 mb-12">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold">Aa</div>
              <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">About Us</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <div className=" rounded-2xl sm:rounded-3xl border border-amber-100/70 shadow-sm p-6 sm:p-10 md:p-12 overflow-hidden">
              <div
                className="prose prose-sm sm:prose-base md:prose-lg prose-neutral max-w-none break-words
                            prose-headings:font-bold prose-headings:text-primary prose-headings:tracking-tight
                            prose-h2:text-2xl sm:prose-h2:text-3xl prose-h2:mt-0 prose-h2:mb-4 prose-h2:pb-3 prose-h2:border-b prose-h2:border-amber-100
                            prose-h3:text-xl prose-h3:mt-8 prose-h3:mb-3 prose-h3:text-amber-700
                            prose-p:text-gray-600 prose-p:leading-[1.9] prose-p:font-light
                            prose-strong:text-primary prose-strong:font-semibold
                            prose-a:text-amber-600 prose-a:no-underline hover:prose-a:underline
                            prose-ul:my-4 prose-ul:space-y-2 prose-li:text-gray-600 prose-li:font-light prose-li:leading-relaxed prose-li:marker:text-amber-500
                            prose-ol:my-4 prose-ol:space-y-2
                            prose-blockquote:not-italic prose-blockquote:border-l-4 prose-blockquote:border-l-amber-400 prose-blockquote:bg-amber-50/60 prose-blockquote:text-primary/80 prose-blockquote:font-normal prose-blockquote:p-5 prose-blockquote:rounded-r-xl"
              >
                {about.content ? (
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHTML(formatAboutContent(about.content)) }} />
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <span className="text-6xl mb-4">📝</span>
                    <p className="text-gray-400 font-light text-lg">No content available.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* WHY CHOOSE US — static, works for any restaurant / hotel / cafe */}
        <section className="py-2 md:py-8">
          <div className="max-w-7xl mx-auto px-6 md:px-12">
            <div className="text-center max-w-3xl mx-auto mb-16">
              
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-primary mb-4 tracking-tight">
                What Sets Us Apart
              </h2>
              <p className="text-gray-500 font-light text-lg">
                A few things we hold ourselves to, every single day
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {whyItems.map((item, index) => (
                <div
                  key={index}
                  className="group bg-[#faf8f5] border border-amber-100/70 rounded-2xl p-6 hover:bg-amber-50/70 hover:shadow-lg transition-all duration-500 hover:-translate-y-1"
                >
                  <div className="flex items-start gap-5">
                    <div className="w-12 h-12 rounded-xl bg-amber-100/70 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                      {item.icon}
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-primary mb-1">{item.title}</h4>
                      <p className="text-gray-500 font-light">{item.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* GALLERY — dynamic */}
        {galleryPhotos.length > 0 && (
          <section className="py-20 md:py-28">
            <div className="max-w-7xl mx-auto px-6 md:px-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-px bg-amber-400/40" />
                    <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">Gallery</span>
                  </div>
                  <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-primary tracking-tight">
                    Moments &amp; Memories
                  </h2>
                  <p className="text-gray-400 font-light mt-2">Capturing the essence of our story</p>
                </div>
                <div className="flex items-center gap-3 text-gray-300 text-sm">
                  <span className="w-8 h-px bg-gray-200" />
                  {galleryPhotos.length} {galleryPhotos.length === 1 ? 'photo' : 'photos'}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {galleryPhotos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-2xl bg-gray-100 aspect-square transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5"
                  >
                    <Image
                      src={photo.photo_url}
                      alt={photo.alt || `Photo ${index + 1}`}
                      fill
                      sizes="(max-width: 768px) 50vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      unoptimized
                    />
                    {photo.alt && (
                      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/60 to-transparent">
                        <p className="text-white text-sm font-light">{photo.alt}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        <div className="relative py-14 sm:py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}>
          <div className="max-w-150 mx-auto px-6 text-center relative z-10">
            <p className="text-xl sm:text-2xl md:text-3xl italic text-white mb-6 sm:mb-8 font-light">
              Ready to experience it yourself?
            </p>
            <Link
              href={`/restaurants/${slug}/menu`}
              className="inline-flex items-center gap-2.5 bg-white hover:bg-amber-50 text-amber-700 font-semibold px-6 sm:px-8 py-3.5 sm:py-4 rounded-full transition-all hover:-translate-y-0.5 hover:shadow-lg text-sm sm:text-base"
            >
              View Our Menu
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
        </div>
      </main>

      
    </div>
  );
}

function ChevronLeft() {
  return (
    <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" viewBox="0 0 16 16" fill="none">
      <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}