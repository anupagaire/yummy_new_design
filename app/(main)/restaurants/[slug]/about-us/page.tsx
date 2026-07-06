import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getRestaurantIdBySlug } from '@/lib/restaurant';
import RestaurantCTA from '@/components/home/CTAA';
const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface Photo {
  id: number;
  photo_url: string;
  alt: string;
  purpose: string;
}

interface AboutSeo {
  title?: string;
  meta_title?: string;
  meta_description?: string;
  description?: string;
  canonical_url?: string;
  robots?: string;
  keywords?: string[];
  open_graph?: Record<string, string>;
  twitter?: Record<string, string>;
  json_ld?: any;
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
  seo?: AboutSeo;   // ← added
}

function resolvePhotoUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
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
            photo_url: resolvePhotoUrl(p.photo_url) || '',
            alt: p.alt || '',
            purpose: p.purpose || 'about',
          }));
        }
      } catch (error) {
        console.error('Photo fetch error:', error);
      }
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
      photos: photos,
      seo: data.seo,   // ← added
    };
  } catch (error) {
    console.error('About page fetch error:', error);
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'About - Restaurant Not Found' };

  const about = await getAboutPage(restaurantId);
  if (!about || !about.is_published) return { title: 'About - Not Available' };

  const seo = about.seo;
  const pageUrl = seo?.canonical_url ?? '';

  return {
    title: seo?.meta_title ?? seo?.title ?? about.meta_title ?? `${about.title} - About`,
    description: seo?.meta_description ?? seo?.description ?? about.meta_description ?? about.subtitle,
    keywords: seo?.keywords ?? [],
    openGraph: {
      title: seo?.open_graph?.['og:title'],
      description: seo?.open_graph?.['og:description'],
      type: 'website',
      url: seo?.open_graph?.['og:url'] ?? pageUrl,
      siteName: seo?.open_graph?.['og:site_name'],
      ...(seo?.open_graph?.['og:image'] && {
        images: [{ url: seo.open_graph['og:image'], width: 1200, height: 630, alt: about.title }],
      }),
    },
    twitter: {
      card: (seo?.twitter?.['twitter:card'] as any) ?? 'summary_large_image',
      title: seo?.twitter?.['twitter:title'],
      description: seo?.twitter?.['twitter:description'],
      ...(seo?.twitter?.['twitter:image'] && { images: [seo.twitter['twitter:image']] }),
    },
    alternates: pageUrl ? { canonical: pageUrl } : undefined,
    robots: seo?.robots ?? 'index,follow',
  };
}

export default async function RestaurantAboutPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return notFound();

  const about = await getAboutPage(restaurantId);

  if (!about) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🍽️
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">About Page Not Available</h1>
          <p className="text-gray-500 mb-8 font-light">This restaurant hasn&apos;t created their about page yet.</p>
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

  const validPhotos = (about.photos || []).filter(p => p.photo_url);
  const heroPhoto = validPhotos[0];
  const galleryPhotos = validPhotos.slice(1);

  return (
    <div className="min-h-screen bg-[#faf8f5] overflow-x-hidden">
      {about.seo?.json_ld && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(about.seo.json_ld) }}
        />
      )}

      {/* FRAMED HERO — boutique card style */}
      <section className="relative pt-6 pb-20 sm:pt-10 sm:pb-28 md:pt-14 md:pb-36 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(217,163,74,0.08) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(217,163,74,0.06) 0%, transparent 40%)' }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 relative">
          <Link
            href={`/restaurants/${slug}`}
            className="inline-flex items-center gap-2 text-primary/40 hover:text-primary mb-6 sm:mb-8 text-sm transition-colors group"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform shrink-0" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to Restaurant
          </Link>

          <div className="relative rounded-2xl sm:rounded-[2.25rem] overflow-hidden h-[42vh] min-h-[240px] sm:h-[52vh] sm:min-h-[340px] md:h-[58vh] md:min-h-[380px] shadow-2xl shadow-black/10">
            {heroPhoto ? (
              <>
                <Image src={heroPhoto.photo_url} alt={heroPhoto.alt || about.title || 'Restaurant'} fill priority className="object-cover" unoptimized />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <span className="text-6xl sm:text-8xl opacity-20">🍃</span>
              </div>
            )}
            <div className="absolute inset-4 border border-white/20 rounded-[1.85rem] pointer-events-none hidden sm:block" />
          </div>

          {/* Overlapping title card */}
          <div className="relative -mt-10 sm:-mt-16 md:-mt-20 mx-0 sm:mx-4 md:mx-10">
            <div className="bg-white rounded-2xl sm:rounded-[1.75rem] shadow-xl border border-amber-100/70 p-6 sm:p-8 md:p-12 max-w-2xl">
              <div className="flex items-center gap-3 mb-4 sm:mb-5">
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-[0.3em] text-amber-600">Our Story</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-4 sm:mb-5 leading-[1.08] tracking-tight break-words">
                {about.title || 'About Us'}
              </h1>
              {about.subtitle && (
                <p className="text-gray-500 text-base sm:text-lg leading-relaxed font-light">{about.subtitle}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* CONTENT SECTION */}
      <section className="pt-6 pb-16 sm:pb-20 md:pb-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-12">
          <div className="flex items-center gap-3 sm:gap-4 mb-8 sm:mb-12">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold shrink-0">
              Aa
            </div>
            <span className="text-[0.55rem] sm:text-[0.6rem] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] text-amber-600">About Us</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <div className="bg-white rounded-2xl sm:rounded-3xl border border-amber-100/70 shadow-sm p-6 sm:p-10 md:p-12 overflow-hidden">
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
                <div dangerouslySetInnerHTML={{ __html: about.content }} />
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <span className="text-6xl mb-4">📝</span>
                  <p className="text-gray-400 font-light text-lg">No content available yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* Signature */}
          <div className="mt-12 sm:mt-16 pt-6 sm:pt-8 border-t border-gray-200">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-8 h-px bg-amber-400/40" />
                <span className="text-xs text-gray-400 font-light tracking-widest uppercase">
                  {about.title}
                </span>
              </div>
              <span className="text-xs text-gray-300 font-light tracking-widest">
                ✦ Since 2024
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* GALLERY — featured + grid */}
      {galleryPhotos.length > 0 && (
        <section className="bg-white py-16 sm:py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-10 sm:mb-14">
              <div>
                <div className="flex items-center gap-3 mb-3 sm:mb-4">
                  <div className="w-8 h-px bg-amber-400/40" />
                  <span className="text-[0.55rem] sm:text-[0.6rem] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] text-amber-600">
                    Gallery
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-primary tracking-tight">
                  Visual Journey
                </h2>
                <p className="text-gray-400 font-light mt-2 text-sm sm:text-base">Capturing the essence of our story</p>
              </div>
              <div className="flex items-center gap-3 text-gray-300 text-sm">
                <span className="w-8 h-px bg-gray-200" />
                {galleryPhotos.length} {galleryPhotos.length === 1 ? 'photo' : 'photos'}
              </div>
            </div>

            {/* Featured first image */}
            <div className="relative w-full h-[220px] sm:h-[300px] md:h-[420px] rounded-2xl sm:rounded-3xl overflow-hidden group mb-5 sm:mb-6 bg-gray-100">
              <Image
                src={galleryPhotos[0].photo_url}
                alt={galleryPhotos[0].alt || 'Photo'}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                unoptimized
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-5 sm:p-8">
                <p className="text-white text-sm sm:text-base font-light">{galleryPhotos[0].alt || 'Memory'}</p>
              </div>
              <div className="absolute top-4 right-4 sm:top-5 sm:right-5 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white/60 text-xs">02</div>
            </div>

            {/* Remaining grid */}
            {galleryPhotos.length > 1 && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 md:gap-6">
                {galleryPhotos.slice(1).map((photo, index) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gray-100 aspect-square transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5"
                  >
                    <Image
                      src={photo.photo_url}
                      alt={photo.alt || `Photo ${index + 3}`}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500">
                      <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                        <p className="text-white text-xs sm:text-sm font-light line-clamp-2">
                          {photo.alt || `Memory ${index + 3}`}
                        </p>
                      </div>
                    </div>
                    <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white/50 text-xs font-light">
                      {String(index + 3).padStart(2, '0')}
                    </div>
                    <div className="absolute top-3 left-3 sm:top-4 sm:left-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden sm:block">
                      <div className="w-8 h-8 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
                        <svg className="w-4 h-4 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <RestaurantCTA slug={slug} />

      {/* FOOTER NAVIGATION */}
      <div className="bg-primary/5 backdrop-blur-sm border-t border-primary/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-5 sm:py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href={`/restaurants/${slug}`}
              className="inline-flex items-center gap-3 text-primary/40 hover:text-primary text-sm transition-colors group"
            >
              <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
                <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" viewBox="0 0 16 16" fill="none">
                  <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span>Back to Restaurant</span>
            </Link>

            <div className="flex items-center gap-4 sm:gap-6 text-primary/20 text-xs uppercase tracking-widest font-light">
              <span>{about.title}</span>
              <span className="w-4 h-px bg-primary/20" />
              <span>{new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}