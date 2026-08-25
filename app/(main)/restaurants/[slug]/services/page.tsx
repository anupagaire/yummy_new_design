import { sanitizeHTML } from "@/lib/sanitize";
import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import RestaurantCTA from '@/components/home/CTAA';

import {
  CheckCircle,
  Utensils,
  Truck,
  Users,
  Clock,
  Star,
  Award,
  ChevronRight
} from 'lucide-react';

import { getRestaurantIdBySlug } from '@/lib/restaurant';
import { siteUrl } from '@/lib/seo';
import { resolveUrl } from '@/lib/utils';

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

interface ServicesData {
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

async function getServicesPage(restaurantId: number): Promise<ServicesData | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant-site/restaurant/${restaurantId}/services/`,
      { cache: 'no-store', next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    const data = await res.json();

    // Fetch photos if service exists
    let photos: Photo[] = [];
    if (data.id) {
      try {
        const photosRes = await fetch(
          `${BASE_URL}/api/v1/photo/?type=restaurant_website_section&purpose=services&object_id=${data.id}`,
          { cache: 'no-store' }
        );
        if (photosRes.ok) {
          const photosData = await photosRes.json();
          const photosList = photosData.results || photosData || [];
          photos = photosList.map((p: any) => ({
            id: p.id,
            photo_url: p.photo_url,
            alt: p.alt || '',
            purpose: p.purpose || 'services',
          }));
        }
      } catch (error) {
        console.error('Photo fetch error:', error);
      }
    }

    return { ...data, photos };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return { title: 'Services - Restaurant Not Found' };
  const services = await getServicesPage(restaurantId);
  if (!services || !services.is_published) return { title: 'Services - Not Available', robots: 'noindex, nofollow' };

  const pageUrl = siteUrl(`/restaurants/${slug}/services`);
  const title = services.meta_title || `${services.title} - Services`;
  const description = services.meta_description || services.subtitle || `Explore the services offered by ${services.title}.`;
  const heroPhoto = (services.photos || []).find((p) => p.photo_url);
  const image = heroPhoto ? resolveUrl(heroPhoto.photo_url) : null;

  return {
    title,
    description,
    keywords: [services.title, 'Restaurant Services', 'Dining'].filter(Boolean),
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

export default async function RestaurantServicesPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurantId = await getRestaurantIdBySlug(slug);
  if (!restaurantId) return notFound();

  const services = await getServicesPage(restaurantId);

  if (!services) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🍽️
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">Services Not Available</h1>
          <p className="text-gray-500 mb-8 font-light">This restaurant hasn&apos;t created their services page yet.</p>
          <Link href={`/restaurants/${slug}`} className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Restaurant
          </Link>
        </div>
      </div>
    );
  }

  if (!services.is_published) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🔒
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">Page Not Published</h1>
          <p className="text-gray-500 mb-8 font-light">This services page is currently unpublished.</p>
          <Link href={`/restaurants/${slug}`} className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Restaurant
          </Link>
        </div>
      </div>
    );
  }

  const validPhotos = (services.photos || []).filter(p => p.photo_url);
  const heroPhoto = validPhotos[0];
  const galleryPhotos = validPhotos.slice(1);

  const featureCards = [
    {
      icon: <Utensils className="w-6 h-6 text-amber-600" />,
      title: 'Fine Dining',
      desc: 'Experience exquisite cuisine in an elegant atmosphere with personalized service.',
      number: '01'
    },
    {
      icon: <Truck className="w-6 h-6 text-amber-600" />,
      title: 'Delivery & Takeout',
      desc: 'Enjoy our delicious meals at home with fast delivery and convenient takeout options.',
      number: '02'
    },
    {
      icon: <Users className="w-6 h-6 text-amber-600" />,
      title: 'Private Events',
      desc: 'Host your special occasions in our private dining rooms with custom catering.',
      number: '03'
    },
  ];

  const whyItems = [
    {
      icon: <CheckCircle className="w-5 h-5 text-amber-600" />,
      title: 'Quality Ingredients',
      desc: 'We source only the freshest, highest quality ingredients for every dish.',
    },
    {
      icon: <Clock className="w-5 h-5 text-amber-600" />,
      title: 'Timely Service',
      desc: 'Punctual delivery and efficient service for your convenience.',
    },
    {
      icon: <Star className="w-5 h-5 text-amber-600" />,
      title: 'Expert Chefs',
      desc: 'Our experienced chefs bring passion and skill to every meal.',
    },
    {
      icon: <Users className="w-5 h-5 text-amber-600" />,
      title: 'Customer Focus',
      desc: 'Your satisfaction is our priority with personalized attention.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#faf8f5] overflow-x-hidden">

      {/* FRAMED HERO — boutique card style */}
      <section className="relative pt-10 pb-28 md:pt-14 md:pb-36 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(217,163,74,0.08) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(217,163,74,0.06) 0%, transparent 40%)' }}
        />
        <div className="max-w-7xl mx-auto px-6 md:px-12 relative">
          <Link
            href={`/restaurants/${slug}`}
            className="inline-flex items-center gap-2 text-primary/40 hover:text-primary mb-8 text-sm transition-colors group"
          >
            <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
              <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            </span>
            Back to Restaurant
          </Link>

          <div className="relative rounded-[2.25rem] overflow-hidden h-[58vh] min-h-95 shadow-2xl shadow-black/10">
            {heroPhoto ? (
              <>
                <Image src={heroPhoto.photo_url} alt={heroPhoto.alt || services.title || 'Services'} fill priority className="object-cover" unoptimized />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <span className="text-8xl opacity-20">🍴</span>
              </div>
            )}
            <div className="absolute inset-4 border border-white/20 rounded-[1.85rem] pointer-events-none hidden sm:block" />
          </div>

          {/* Overlapping title card */}
          <div className="relative -mt-16 md:-mt-20 mx-4 md:mx-10">
            <div className="bg-white rounded-[1.75rem] shadow-xl border border-amber-100/70 p-8 md:p-12 max-w-2xl">
              <div className="flex items-center gap-3 mb-5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-amber-600">What We Offer</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-5 leading-[1.05] tracking-tight">
                {services.title || 'Our Services'}
              </h1>
              {services.subtitle && (
                <p className="text-gray-500 text-lg leading-relaxed font-light">{services.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-7">
                <span
                  className="px-5 py-2 text-white rounded-full text-sm font-medium"
                  style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}
                >
                  Fine Dining
                </span>
                <span className="px-5 py-2 text-amber-700 rounded-full text-sm font-medium border border-amber-200 bg-amber-50/60">
                  Private Events
                </span>
                <span className="px-5 py-2 text-amber-700 rounded-full text-sm font-medium border border-amber-200 bg-amber-50/60">
                  Delivery
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main>

        {/* FEATURE CARDS */}
        <section className="pt-6 pb-20 md:pb-28">
          <div className="max-w-7xl mx-auto px-6 md:px-12">
            <div className="flex items-center gap-4 mb-12">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold">
                Sv
              </div>
              <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">Our Services</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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

        {/* CONTENT SECTION */}
        {services.content && (
          <section className="pb-20 md:pb-28">
            <div className="max-w-4xl mx-auto px-6 md:px-12">
              <div className="flex items-center gap-4 mb-12">
                <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold">
                  Aa
                </div>
                <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">Details</span>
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
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHTML(services.content) }} />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* WHY CHOOSE US */}
        <section className="bg-white py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-6 md:px-12">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <div className="inline-flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-full border border-amber-100 mb-4">
                <Award className="w-4 h-4 text-amber-600" />
                <span className="text-amber-600 text-xs font-bold uppercase tracking-widest">Why Choose Us</span>
              </div>
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-primary mb-4 tracking-tight">
                Why Choose Our Services
              </h2>
              <p className="text-gray-500 font-light text-lg">
                We&apos;re committed to providing exceptional service and unforgettable experiences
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

        {/* GALLERY — featured + grid */}
        {galleryPhotos.length > 0 && (
          <section className="py-20 md:py-28">
            <div className="max-w-7xl mx-auto px-6 md:px-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-px bg-amber-400/40" />
                    <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">
                      Gallery
                    </span>
                  </div>
                  <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-primary tracking-tight">
                    Our Services in Action
                  </h2>
                  <p className="text-gray-400 font-light mt-2">A visual journey through our offerings</p>
                </div>
                <div className="flex items-center gap-3 text-gray-300 text-sm">
                  <span className="w-8 h-px bg-gray-200" />
                  {galleryPhotos.length} {galleryPhotos.length === 1 ? 'photo' : 'photos'}
                </div>
              </div>

              {/* Featured first image */}
              <div className="relative w-full h-[280px] md:h-105 rounded-3xl overflow-hidden group mb-6 bg-gray-100">
                <Image
                  src={galleryPhotos[0].photo_url}
                  alt={galleryPhotos[0].alt || 'Service photo 2'}
                  fill
                  sizes="100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-6 md:p-8">
                  <p className="text-white text-base font-light">{galleryPhotos[0].alt || 'Service moment'}</p>
                </div>
                <div className="absolute top-5 right-5 w-9 h-9 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white/60 text-xs">02</div>
              </div>

              {/* Remaining grid */}
              {galleryPhotos.length > 1 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
                  {galleryPhotos.slice(1).map((photo, index) => (
                    <div
                      key={photo.id}
                      className="group relative overflow-hidden rounded-2xl bg-gray-100 aspect-square transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5"
                    >
                      <Image
                        src={photo.photo_url}
                        alt={photo.alt || `Service photo ${index + 3}`}
                        fill
                        sizes="100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500">
                        <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                          <p className="text-white text-sm font-light line-clamp-2">
                            {photo.alt || `Photo ${index + 3}`}
                          </p>
                        </div>
                      </div>
                      <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white/50 text-xs font-light">
                        {String(index + 3).padStart(2, '0')}
                      </div>
                      <div className="absolute top-4 left-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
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

        {/* CTA */}
        <RestaurantCTA slug={slug} />
      </main>

      {/* FOOTER NAVIGATION */}
      <div className="bg-primary/5 backdrop-blur-sm border-t border-primary/10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href={`/restaurants/${slug}`}
              className="inline-flex items-center gap-3 text-primary/40 hover:text-primary text-sm transition-colors group"
            >
              <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
                <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              </span>
              <span>Back to Restaurant</span>
            </Link>

            <div className="flex items-center gap-6 text-primary/20 text-xs uppercase tracking-widest font-light">
              <span>{services.title}</span>
              <span className="w-4 h-px bg-primary/20" />
              <span>{new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}