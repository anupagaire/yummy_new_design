import { notFound } from 'next/navigation'
import Image from 'next/image'
import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

interface Photo {
  id: number
  photo_url: string
  alt: string
  purpose: string
}

interface AboutData {
  id: number
  restaurant: number
  section_type: string
  title: string
  subtitle: string
  content: string
  meta_title: string
  meta_description: string
  is_published: boolean
  photos: Photo[]
}

function resolvePhotoUrl(url?: string | null): string | null {
  if (!url) return null
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

async function getAboutPage(restaurantId: number): Promise<AboutData | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant-site/restaurant/${restaurantId}/about/`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    const data = await res.json()
    let photos: Photo[] = []
    if (data.id) {
      try {
        const photosRes = await fetch(
          `${BASE_URL}/api/v1/photo/?type=restaurant_website_section&purpose=about&object_id=${data.id}`,
          { cache: 'no-store' }
        )
        if (photosRes.ok) {
          const photosData = await photosRes.json()
          const photosList = photosData.results || photosData || []
          photos = photosList.map((p: any) => ({
            id: p.id,
            photo_url: resolvePhotoUrl(p.photo_url) || '',
            alt: p.alt || '',
            purpose: p.purpose || 'about',
          }))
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
    }
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers()
  const restaurantId = Number(headersList.get('x-restaurant-id'))
  const about = await getAboutPage(restaurantId)
  if (!about) return { title: 'About Us' }
  return {
    title: about.meta_title || about.title || 'About Us',
    description: about.meta_description || about.subtitle,
  }
}

export default async function EnterpriseAboutPage() {
  const headersList = await headers()
  const restaurantId = Number(headersList.get('x-restaurant-id') ?? '8') // ← Number() fix

  if (!restaurantId) return notFound()

  const about = await getAboutPage(restaurantId)

  if (!about) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-4xl">
            🍽️
          </div>
          <h1 className="text-2xl font-bold text-primary mb-2">About Page Not Available</h1>
          <p className="text-gray-500 mb-8 font-light">This restaurant hasn&apos;t created their about page yet.</p>
          <Link href="/" className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Home
          </Link>
        </div>
      </div>
    )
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
          <Link href="/" className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-700 font-semibold text-sm uppercase tracking-widest transition-colors">
            ← Back to Home
          </Link>
        </div>
      </div>
    )
  }

  const validPhotos = (about.photos || []).filter((p) => p.photo_url)
  const heroPhoto = validPhotos[0]
  const galleryPhotos = validPhotos.slice(1)

  return (
    <div className="min-h-screen bg-[#faf8f5]">

      {/* FRAMED HERO — boutique card style */}
      <section className="relative pt-10 pb-28 md:pt-14 md:pb-36 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(217,163,74,0.08) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(217,163,74,0.06) 0%, transparent 40%)' }}
        />
        <div className="max-w-7xl mx-auto px-6 md:px-12 relative">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-primary/40 hover:text-primary mb-8 text-sm transition-colors group"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to Home
          </Link>

          <div className="relative rounded-[2.25rem] overflow-hidden h-[58vh] min-h-[380px] shadow-2xl shadow-black/10">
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
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-5 leading-[1.05] tracking-tight">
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

      {/* CONTENT SECTION */}
      <section className="pt-6 pb-20 md:pb-28">
        <div className="max-w-4xl mx-auto px-6 md:px-12">
          <div className="flex items-center gap-4 mb-12">
            <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xs font-bold">
              Aa
            </div>
            <span className="text-[0.6rem] font-bold uppercase tracking-[0.3em] text-amber-600">About Us</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <div
            className="prose prose-lg prose-gray max-w-none
                        prose-headings:text-primary
                        prose-p:text-gray-600 prose-p:leading-[2] prose-p:font-light
                        prose-strong:text-primary
                        prose-a:text-amber-600 prose-a:no-underline hover:prose-a:underline
                        prose-blockquote:border-l-amber-400 prose-blockquote:bg-amber-50/50 prose-blockquote:p-6 prose-blockquote:rounded-r-xl
                        [&>*:first-child]:bg-amber-50/60 [&>*:first-child]:border [&>*:first-child]:border-amber-100
                        [&>*:first-child]:rounded-2xl [&>*:first-child]:p-6 [&>*:first-child]:md:p-8 [&>*:first-child]:italic [&>*:first-child]:text-primary/80"
          >
            {about.content ? (
              <div dangerouslySetInnerHTML={{ __html: about.content }} />
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <span className="text-6xl mb-4">📝</span>
                <p className="text-gray-400 font-light text-lg">No content available.</p>
              </div>
            )}
          </div>

          {/* Signature */}
          <div className="mt-16 pt-8 border-t border-gray-200">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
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
        <section className="bg-white py-20 md:py-28">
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
                  Moments &amp; Memories
                </h2>
                <p className="text-gray-400 font-light mt-2">Capturing the essence of our story</p>
              </div>
              <div className="flex items-center gap-3 text-gray-300 text-sm">
                <span className="w-8 h-px bg-gray-200" />
                {galleryPhotos.length} {galleryPhotos.length === 1 ? 'photo' : 'photos'}
              </div>
            </div>

            {/* Featured first image */}
            <div className="relative w-full h-70 md:h-105 rounded-3xl overflow-hidden group mb-6 bg-gray-100">
              <Image
                src={galleryPhotos[0].photo_url}
                alt={galleryPhotos[0].alt || 'Photo 2'}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                unoptimized
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-6 md:p-8">
                <p className="text-white text-base font-light">{galleryPhotos[0].alt || 'Memory 2'}</p>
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
                      alt={photo.alt || `Photo ${index + 3}`}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500">
                      <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                        <p className="text-white text-sm font-light line-clamp-2">
                          {photo.alt || `Memory ${index + 3}`}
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
      <div className="relative py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #c8914a, #a8722e)' }}>
        <div className="absolute -top-12 -right-12 w-52 h-52 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="max-w-[600px] mx-auto px-6 text-center relative z-10">
          <div className="w-14 h-14 mx-auto mb-6 rounded-full border border-white/30 flex items-center justify-center bg-white/10">
            <span className="text-white text-xl">✦</span>
          </div>
          <p className="text-2xl md:text-3xl italic text-white mb-8 font-light">
            Ready to experience it yourself?
          </p>
          <Link
            href="/menu"
            className="inline-flex items-center gap-2.5 bg-white hover:bg-amber-50 text-amber-700 font-semibold px-8 py-4 rounded-full transition-all hover:-translate-y-0.5 hover:shadow-lg mb-5"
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

      {/* FOOTER NAVIGATION */}
      <div className="bg-primary/5 backdrop-blur-sm border-t border-primary/10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-3 text-primary/40 hover:text-primary text-sm transition-colors group"
            >
              <span className="w-8 h-8 rounded-full border border-primary/10 flex items-center justify-center group-hover:border-primary/30 transition-all group-hover:scale-110">
                <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" viewBox="0 0 16 16" fill="none">
                  <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span>Back to Home</span>
            </Link>

            <div className="flex items-center gap-6 text-primary/20 text-xs uppercase tracking-widest font-light">
              <span>{about.title}</span>
              <span className="w-4 h-px bg-primary/20" />
              <span>{new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}