import { sanitizeHTML } from "@/lib/sanitize";
import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { enterpriseCanonical } from '@/lib/seo';
import { fetchRestaurantById } from '@/lib/restaurant';
import { CheckCircle, Utensils, Truck, Users, Clock, Star, Award, ChevronRight } from 'lucide-react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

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
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const restaurantId = Number(headersList.get('x-restaurant-id'));
  if (!restaurantId) return { title: 'Services - Restaurant Not Found' };

  const services = await getServicesPage(restaurantId);
  if (!services || !services.is_published) return { title: 'Services - Not Available', robots: 'noindex, nofollow' };

  const host = headersList.get('host') ?? '';
  const restaurant = await fetchRestaurantById(String(restaurantId));
  const name = restaurant?.name ?? services.title ?? 'Restaurant';
  const pageUrl = enterpriseCanonical(host, '/services');
  const title = services.meta_title || `${services.title} - Services`;
  const description = services.meta_description || services.subtitle || `Explore the services offered by ${name}.`;
  const coverPhoto =
    restaurant?.seo?.open_graph?.['og:image'] ??
    (restaurant?.photos?.[0]?.photo_url
      ? (restaurant.photos[0].photo_url.startsWith('http')
          ? restaurant.photos[0].photo_url
          : `${process.env.NEXT_PUBLIC_API_URL ?? ''}${restaurant.photos[0].photo_url.startsWith('/') ? '' : '/'}${restaurant.photos[0].photo_url}`)
      : null);

  return {
    title,
    description,
    keywords: [name, services.title, 'Restaurant Services', 'Dining'].filter(Boolean),
    openGraph: {
      title,
      description,
      type: 'website',
      url: pageUrl,
      siteName: name,
      ...(coverPhoto && { images: [{ url: coverPhoto, width: 1200, height: 630, alt: title }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(coverPhoto && { images: [coverPhoto] }),
    },
    alternates: { canonical: pageUrl },
    robots: 'index,follow',
  };
}

export default async function EnterpriseServicesPage() {
  const headersList = await headers();
  const restaurantId = Number(headersList.get('x-restaurant-id'));

  if (!restaurantId) return notFound();

  const services = await getServicesPage(restaurantId);

  if (!services) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🍽️
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">Services Page Not Available</h1>
          <p className="text-gray-500 mb-8 font-light">This restaurant hasn&apos;t created their services page yet.</p>
          <Link href="/" className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Home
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
          <Link href="/" className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Home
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
    { icon: <CheckCircle className="w-5 h-5 text-amber-600" />, title: 'Quality Ingredients', desc: 'We source only the freshest, highest quality ingredients for every dish.' },
    { icon: <Clock className="w-5 h-5 text-amber-600" />, title: 'Timely Service', desc: 'Punctual delivery and efficient service for your convenience.' },
    { icon: <Star className="w-5 h-5 text-amber-600" />, title: 'Expert Chefs', desc: 'Our experienced chefs bring passion and skill to every meal.' },
    { icon: <Users className="w-5 h-5 text-amber-600" />, title: 'Customer Focus', desc: 'Your satisfaction is our priority with personalized attention.' },
  ];

  return (
<div className="min-h-screen bg-[#faf8f5] overflow-x-hidden">

      {/* FRAMED HERO — boutique card style */}
      <section className="relative pt-6 pb-20 sm:pt-10 sm:pb-28 md:pt-14 md:pb-36 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(217,163,74,0.08) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(217,163,74,0.06) 0%, transparent 40%)' }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 relative">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-primary/40 hover:text-primary mb-6 sm:mb-8 text-sm transition-colors group"
          >
            <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110 shrink-0">
              <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            </span>
            Back to Home
          </Link>

          <div className="relative rounded-2xl sm:rounded-[2.25rem] overflow-hidden h-[42vh] min-h-[240px] sm:h-[52vh] sm:min-h-[340px] md:h-[58vh] md:min-h-95 shadow-2xl shadow-black/10">
            {heroPhoto ? (
              <>
                <Image src={heroPhoto.photo_url} alt={heroPhoto.alt || services.title || 'Services'} fill priority className="object-cover" unoptimized />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <span className="text-6xl sm:text-8xl opacity-20">🍴</span>
              </div>
            )}
            <div className="absolute inset-4 border border-white/20 rounded-[1.85rem] pointer-events-none hidden sm:block" />
          </div>

          {/* Overlapping title card */}
          <div className="relative -mt-10 sm:-mt-16 md:-mt-20 mx-0 sm:mx-4 md:mx-10">
            <div className="bg-white rounded-2xl sm:rounded-[1.75rem] shadow-xl border border-amber-100/70 p-6 sm:p-8 md:p-12 max-w-2xl">
              <div className="flex items-center gap-3 mb-4 sm:mb-5">
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-[0.3em] text-amber-600">What We Offer</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-4 sm:mb-5 leading-[1.08] tracking-tight break-words">
                {services.title || 'Our Services'}
              </h1>
              {services.subtitle && (
                <p className="text-gray-500 text-base sm:text-lg leading-relaxed font-light">{services.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-6 sm:mt-7">
                <span
                  className="px-4 sm:px-5 py-2 text-white rounded-full text-xs sm:text-sm font-medium"
                  style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}
                >
                  Fine Dining
                </span>
                <span className="px-4 sm:px-5 py-2 text-amber-700 rounded-full text-xs sm:text-sm font-medium border border-amber-200 bg-amber-50/60">
                  Events
                </span>
                <span className="px-4 sm:px-5 py-2 text-amber-700 rounded-full text-xs sm:text-sm font-medium border border-amber-200 bg-amber-50/60">
                  Delivery
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main>

        {/* FEATURE CARDS */}
        <section className="pt-6 pb-16 sm:pb-20 md:pb-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12">
            <div className="flex items-center gap-3 sm:gap-4 mb-8 sm:mb-12">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold shrink-0">
                Sv
              </div>
              <span className="text-[0.55rem] sm:text-[0.6rem] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] text-amber-600">Our Services</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {featureCards.map((card, index) => (
                <div
                  key={index}
                  className="group relative bg-white rounded-2xl border border-amber-100/70 p-6 sm:p-8 shadow-sm hover:shadow-xl transition-all duration-500 hover:-translate-y-1.5 overflow-hidden"
                >
                  <span className="absolute top-4 right-5 text-4xl sm:text-5xl font-bold text-amber-50 leading-none select-none">
                    {card.number}
                  </span>
                  <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-50 flex items-center justify-center mb-4 sm:mb-5 group-hover:scale-110 transition-transform duration-300">
                    {card.icon}
                  </div>
                  <h3 className="relative text-lg sm:text-xl font-bold text-primary mb-2 sm:mb-3 group-hover:text-amber-600 transition-colors">
                    {card.title}
                  </h3>
                  <p className="relative text-gray-500 font-light leading-relaxed text-sm sm:text-base">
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
          <section className="pb-16 sm:pb-20 md:pb-28">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-12">
              <div className="flex items-center gap-3 sm:gap-4 mb-8 sm:mb-12">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold shrink-0">
                  Aa
                </div>
                <span className="text-[0.55rem] sm:text-[0.6rem] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] text-amber-600">Details</span>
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
        <section className="bg-white py-16 sm:py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12">
            <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
              <div className="inline-flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-full border border-amber-100 mb-4">
                <Award className="w-4 h-4 text-amber-600" />
                <span className="text-amber-600 text-xs font-bold uppercase tracking-widest">Why Us</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-primary mb-4 tracking-tight">
                Why Choose Our Services
              </h2>
              <p className="text-gray-500 font-light text-base sm:text-lg">
                We&apos;re committed to providing exceptional service and unforgettable experiences
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {whyItems.map((item, index) => (
                <div
                  key={index}
                  className="group bg-[#faf8f5] border border-amber-100/70 rounded-2xl p-5 sm:p-6 hover:bg-amber-50/70 hover:shadow-lg transition-all duration-500 hover:-translate-y-1"
                >
                  <div className="flex items-start gap-4 sm:gap-5">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-100/70 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                      {item.icon}
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-bold text-primary mb-1">{item.title}</h4>
                      <p className="text-gray-500 font-light text-sm sm:text-base">{item.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {galleryPhotos.length > 0 && (
          <section className="py-16 sm:py-20 md:py-28">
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
                    Our Services in Action
                  </h2>
                  <p className="text-gray-400 font-light mt-2 text-sm sm:text-base">A visual journey through our offerings</p>
                </div>
                <div className="flex items-center gap-3 text-gray-300 text-sm">
                  <span className="w-8 h-px bg-gray-200" />
                  {galleryPhotos.length} {galleryPhotos.length === 1 ? 'photo' : 'photos'}
                </div>
              </div>

              <div className="relative w-full h-[220px] sm:h-75 md:h-105 rounded-2xl sm:rounded-3xl overflow-hidden group mb-5 sm:mb-6 bg-gray-100">
                <Image
                  src={galleryPhotos[0].photo_url}
                  alt={galleryPhotos[0].alt || 'Service photo'}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-5 sm:p-8">
                  <p className="text-white text-sm sm:text-base font-light">{galleryPhotos[0].alt || 'Service moment'}</p>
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
                        alt={photo.alt || `Service photo ${index + 3}`}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500">
                        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                          <p className="text-white text-xs sm:text-sm font-light line-clamp-2">
                            {photo.alt || `Photo ${index + 3}`}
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

        {/* CTA */}
        <div className="relative py-14 sm:py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}>
          <div className="absolute -top-12 -right-12 w-52 h-52 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="max-w-150 mx-auto px-6 text-center relative z-10">
            <div className="w-14 h-14 mx-auto mb-6 rounded-full border border-white/30 flex items-center justify-center bg-white/10">
              <span className="text-white text-xl">✦</span>
            </div>
            <p className="text-xl sm:text-2xl md:text-3xl italic text-white mb-6 sm:mb-8 font-light">
              Ready to experience our services yourself?
            </p>
            <Link
              href="/menu"
              className="inline-flex items-center gap-2.5 bg-white hover:bg-amber-50 text-amber-700 font-semibold px-6 sm:px-8 py-3.5 sm:py-4 rounded-full transition-all hover:-translate-y-0.5 hover:shadow-lg mb-5 text-sm sm:text-base"
            >
              Reserve a Table
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <div>
              <Link href="/" className="text-white/70 hover:text-white text-sm transition-colors">← Back to Home</Link>
            </div>
          </div>
        </div>
      </main>

      {/* FOOTER NAVIGATION */}
      <div className="bg-primary/5 backdrop-blur-sm border-t border-primary/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-5 sm:py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-3 text-primary/40 hover:text-primary text-sm transition-colors group"
            >
              <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
                <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              </span>
              <span>Back to Home</span>
            </Link>

            <div className="flex items-center gap-4 sm:gap-6 text-primary/20 text-xs uppercase tracking-widest font-light">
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