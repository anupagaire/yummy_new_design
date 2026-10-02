'use client'

import { motion, Variants } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import { Star, Users, Leaf, Award, ChefHat, Truck, Shield, Heart } from 'lucide-react'
import { amenityText } from '@/lib/amenities'
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 25 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut', delay: i * 0.05 },
  }),
}
const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.6 } },
}
const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.95 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.8, ease: 'easeOut' } },
}
const TicketNotches = () => (
  <>
    <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FDF8F0]" />
    <span className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FDF8F0]" />
  </>
)
const SkeletonPillars = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="rounded-2xl p-6 border border-primary/8 bg-white animate-pulse">
        <div className="w-10 h-10 rounded-xl bg-primary/5" />
        <div className="mt-4 space-y-2">
          <div className="h-4 bg-primary/5 rounded w-3/4" />
          <div className="h-3 bg-primary/5 rounded w-full" />
        </div>
      </div>
    ))}
  </div>
)

interface Restaurant {
  name: string
  city?: string
  address?: string
  amenities?: string | string[]
  availability?: string
  venue_type?: 'restaurant' | 'hotel'
  table_count?: number
  room_count?: number
  menus_count?: number
  cover_photo?: Record<string, string>
  photos?: { id: number; photo_url: string; purpose?: string }[] 
}

interface Props {
  restaurant: Restaurant
  coverPhotoUrl?: string | null
}

export default function EnterpriseAbout({ restaurant, coverPhotoUrl }: Props) {
  const coverPhoto = restaurant.photos?.find(p => p.purpose === 'cover')
  const imageUrl = coverPhotoUrl ?? (coverPhoto?.photo_url ?? null)


const isLoading = false
const pillars = [
    {
      icon: Star,
      no: '01',
      label: 'Authentic Flavors',
      desc: 'Traditional recipes passed through generations with a modern touch.',
    },
    {
      icon: Users,
      no: '02',
      label: 'Expert Chefs',
      desc: 'Our culinary masters craft each dish with precision and passion.',
    },
    {
      icon: Leaf,
      no: '03',
      label: 'Fresh Ingredients',
      desc: 'Sourced daily from local farms for the freshest, highest quality produce.',
    },
    {
      icon: Award,
      no: '04',
      label: 'Premium Quality',
      desc: 'Every detail perfected to deliver an exceptional dining experience.',
    },
  ]
  const valueProps = [
    {
      icon: ChefHat,
      label: 'Expertly Crafted',
      desc: 'Each dish is meticulously prepared with years of culinary expertise',
    },
    {
      icon: Truck,
      label: 'Fresh Daily',
      desc: 'Ingredients sourced from local farms and markets every morning',
    },
    {
      icon: Shield,
      label: 'Hygienic & Safe',
      desc: 'Your health and safety are our top priority with strict protocols',
    },
    {
      icon: Heart,
      label: 'Warm Hospitality',
      desc: 'We treat every guest like family with personalized service',
    },
  ]


const isHotel = restaurant.venue_type === 'hotel'
  const locationCount = isHotel ? restaurant.room_count : restaurant.table_count

  const stats = [
    { icon: '🏆', value: '5+', label: 'Years Open', color: '#f97316' },
    { icon: '🍽️', value: `${restaurant.menus_count ?? '50'}+`, label: 'Menu Items', color: '#f97316' },
    { icon: isHotel ? '🛏️' : '🪑', value: `${locationCount ?? (isHotel ? '10' : '20')}+`, label: isHotel ? 'Rooms' : 'Tables', color: '#f97316' },
  ]
  return (
    <section className="w-full bg-white py-10 px-4 sm:px-8 lg:px-12 font-sans overflow-hidden">
      <div className="relative w-full flex flex-col lg:flex-row items-stretch justify-between min-h-115 gap-6 lg:gap-0 max-w-6xl mx-auto">

        {/* ── LEFT CONTENT ── */}
        <div className="w-full lg:w-[54%] flex flex-col justify-between gap-5 z-10 pr-0 lg:pr-10">

          {/* Headers */}
          <div className="space-y-3">
            <motion.h1
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={0}
              className="text-3xl sm:text-4xl md:text-[52px] font-secondary tracking-tight leading-[1.05] text-gray-900"
            >
              Welcome to{' '}
              <span className="text-accent-500">{restaurant.name}</span>
            </motion.h1>

            {/* Subtitle */}
            <motion.div
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={1}
              className="flex items-center border-l-4 border-accent-500 pl-3 py-0.5"
            >
              <p className="text-sm sm:text-base font-bold text-gray-700">
                {restaurant.city ? `Fine Dining in ${restaurant.city}` : 'A Premium Dining Experience'}
              </p>
            </motion.div>

            {/* Tagline */}
            <motion.p
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={2}
              className="text-sm sm:text-base font-extrabold italic text-accent-500"
            >
              &quot;Every meal, an unforgettable memory.&quot;
            </motion.p>

            {/* Description */}
            <motion.p
              variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={3}
              className="text-primary font-medium text-[13.5px] leading-relaxed max-w-lg"
            >
              {amenityText(restaurant.amenities) ??
                `${restaurant.name} offers an exceptional dining experience crafted with the finest ingredients, expert chefs, and warm hospitality. Come discover flavors that tell a story.`}
            </motion.p>
          </div>

          {/* Stats Row */}
          <motion.div
            variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={4}
            className="flex items-center gap-6 max-w-lg flex-wrap"
          >
            {stats.map((stat, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-accent-50 flex items-center justify-center shadow-sm shrink-0">
                  <span className="text-lg">{stat.icon}</span>
                </div>
                <div>
                  <div className="text-2xl font-secondary text-accent-500 leading-none">{stat.value}</div>
                  <div className="text-[10.5px] font-bold text-primary mt-0.5">{stat.label}</div>
                </div>
                {i < stats.length - 1 && <div className="h-10 w-px bg-gray-200 ml-3" />}
              </div>
            ))}
          </motion.div>

<section className="px-5 sm:px-10 lg:px-20 py-14 lg:py-14">
  <div className="max-w-7xl mx-auto">
 
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="text-center mb-16"
    >
      <div className="inline-flex items-center gap-3 mb-4">
        <span className="w-6 h-px" style={{ background: 'rgba(17,24,39,0.25)' }} />
        <span className="text-[11px] font-bold tracking-[0.35em] uppercase" style={{ color: '#e11d48' }}>
          House Specialties
        </span>
        <span className="w-6 h-px" style={{ background: 'rgba(17,24,39,0.25)' }} />
      </div>
      <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900">
        What Makes Us{' '}
        <span className="italic" style={{ color: '#e11d48' }}>
          Special
        </span>
      </h2>
    </motion.div>
 
    {isLoading ? (
      <SkeletonPillars />
    ) : (
      <motion.div
        variants={fadeIn}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-2"
      >
        {pillars.map((p, i) => {
          const Icon = p.icon;
          const ticketNo = String(i + 1).padStart(2, '0');
          return (
            <motion.div
              key={i}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={i + 1}
              className="group relative"
            >
              {/* Ticket stub card — off-white paper tone, top color strip like a real stub */}
              <div
                className="relative rounded-lg px-5 pt-8 pb-6 border border-primary/8 shadow-sm transition-all duration-300 group-hover:shadow-xl group-hover:-translate-y-1.5 group-hover:rotate-[-0.6deg]"
                style={{ background: '#fffdf9' }}
              >
                {/* Top color strip — the printed band along a stub's edge */}
                <div
                  className="absolute top-0 left-0 right-0 h-1.5 rounded-t-lg"
                  style={{ background: 'linear-gradient(90deg, #e11d48, rgba(225,29,72,0.3))' }}
                />
 
                <TicketNotches />
 
                {/* Ticket number — corner detail true to the artifact, not a ranking */}
                <span
                  className="absolute top-3.5 right-4 text-[10px] font-bold tracking-widest"
                  style={{ color: 'rgba(17,24,39,0.28)', fontFamily: "'Courier New', monospace" }}
                >
                  NO.{ticketNo}
                </span>
 
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center mb-4 transition-transform duration-300 group-hover:rotate-[8deg]"
                  style={{
                    background: 'rgba(225,29,72,0.08)',
                    border: '1.5px dashed rgba(225,29,72,0.35)',
                  }}
                >
                  <Icon className="w-4.5 h-4.5" style={{ color: '#e11d48' }} strokeWidth={1.75} />
                </div>
 
                <div
                  className="border-b border-dashed mb-4"
                  style={{ borderColor: 'rgba(17,24,39,0.15)' }}
                />
 
                <div className="text-base font-semibold text-primary mb-1.5 font-serif">
                  {p.label}
                </div>
                <div className="text-sm font-light text-primary leading-relaxed">
                  {p.desc}
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    )}
  </div>
</section>
 
         
<section className="px-5 sm:px-10 lg:px-20 py-10 lg:py-6">
  <div className="max-w-7xl mx-auto">
    <motion.div
      variants={fadeIn}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10 pt-4"
    >
      {valueProps.map((prop, i) => {
        const Icon = prop.icon;
        return (
          <motion.div
            key={i}
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            custom={i + 1}
            className="group relative pt-4"
          >
            {/* String — as if the tag hangs from a shelf above, like a real
                kraft tag tied to a spice jar or hamper. Sways slightly on hover. */}
            <svg
              width="14"
              height="18"
              viewBox="0 0 14 18"
              className="absolute -top-1 left-6 transition-transform duration-300 origin-top group-hover:rotate-[10deg]"
              style={{ overflow: 'visible' }}
            >
              <path
                d="M7 18 C 7 10, 1 10, 1 2"
                stroke="rgba(17,24,39,0.28)"
                strokeWidth="1.2"
                fill="none"
                strokeDasharray="2 2"
              />
              <circle cx="1" cy="2" r="2" fill="none" stroke="rgba(17,24,39,0.35)" strokeWidth="1.2" />
            </svg>
 
            {/* Tag body — rounded rect with one corner cut off, like a real
                paper price/gift tag. clip-path does the cut corner. */}
            <div
              className="relative bg-white border border-primary/10 p-5 pl-6 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg group-hover:rotate-[-1deg]"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%)',
                borderRadius: '2px 14px 10px 10px',
              }}
            >
              {/* Grommet — the punched hole the string threads through */}
              <span
                className="absolute top-4 left-3 w-2.5 h-2.5 rounded-full bg-[#faf8f5]"
                style={{ border: '1.5px solid rgba(17,24,39,0.3)' }}
              />
 
              {/* Stamped icon mark */}
              <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-primary group-hover:bg-secondary transition-colors duration-300 mb-3 ml-1">
                <Icon className="w-4 h-4 text-accent group-hover:text-white transition-colors" />
              </div>
 
              <h4 className="text-sm font-semibold text-primary mb-1 ml-1">{prop.label}</h4>
              <p className="text-xs text-primary/45 leading-relaxed ml-1">{prop.desc}</p>
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  </div>
</section>
 

          {/* CTA buttons */}
          <motion.div
            variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={6}
            className="flex gap-3 flex-wrap"
          >
           
            <Link
              href="/menu"
              className="inline-flex items-center gap-2 border border-accent-500 text-white bg-secondary hover:bg-accent-600 font-semibold px-6 py-2.5 rounded-full text-sm transition-all"
            >
              Find Your Favorite Menu
            </Link>
          </motion.div>
        </div>

        {/* ── RIGHT IMAGE FRAME ── */}
        <motion.div
          variants={scaleIn} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="w-full lg:w-[44%] relative min-h-100 lg:min-h-full flex items-stretch"
        >
          {/* Curved container */}
          <div className="relative w-full h-full min-h-100 rounded-t-[14rem] lg:rounded-t-none lg:rounded-l-[24rem] overflow-hidden border-t-[10px] lg:border-t-0 lg:border-l-10 border-accent-500 shadow-2xl bg-gray-200">

       
            <div className="absolute inset-0 z-10 border-t-[3px] lg:border-t-0 lg:border-l-[3px] border-accent-300 rounded-t-[14rem] lg:rounded-t-none lg:rounded-l-[24rem] pointer-events-none" />

            {/* Dot-grid overlay */}
            <div className="absolute inset-0 z-10 opacity-20 mix-blend-screen bg-[radial-gradient(#f97316_1px,transparent_1px)] [background-size:18px_18px] pointer-events-none" />

            {/* Ambient glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-accent-400/20 blur-[90px] z-10 pointer-events-none" />

            {/* Main image */}
            {imageUrl ? (
              <Image
                src={imageUrl.startsWith('http') ? imageUrl : `${process.env.NEXT_PUBLIC_API_URL}${imageUrl}`}
                alt={restaurant.name}
                fill
                sizes="100vw"
                className="object-cover object-center scale-105 transition-transform duration-1000 hover:scale-110"
                priority
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-accent-900 to-gray-900 flex items-center justify-center">
                <span className="text-8xl opacity-20">🍽️</span>
              </div>
            )}

            {/* accent wave bottom */}
            <div
              className="absolute bottom-0 left-0 right-0 h-18 bg-accent-500 z-10 pointer-events-none"
              style={{ clipPath: 'ellipse(110% 100% at 50% 100%)' }}
            />
          </div>

          {/* Floating Card — Location */}
          <div className="absolute top-4 right-2 sm:top-8 sm:right-3 lg:right-8 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-white/70 p-2 sm:p-2.5 flex items-center gap-2 sm:gap-2.5 w-36 sm:w-44 z-20">
            <span className="text-lg bg-accent-50 p-1.5 rounded-xl shrink-0">📍</span>
            <div>
              <span className="text-[11.5px] font-secondary text-gray-900 leading-tight block">
                {restaurant.city ?? 'Our Location'}
              </span>
              <span className="text-[9px] font-bold text-primary mt-0.5 block">
                {restaurant.address ?? 'Visit Us Today'}
              </span>
            </div>
          </div>
          <div className="absolute bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 lg:left-6 lg:translate-x-0 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-white/70 px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3 z-20 whitespace-nowrap">
            <div className="w-6 h-6 rounded-full bg-accent-500 flex items-center justify-center shrink-0">
              <span className="text-white text-[10px] font-extrabold">✓</span>
            </div>
            <div>
              <div className="text-[9.5px] font-bold text-primary leading-none">Est.</div>
              <div className="text-[15px] font-secondary text-accent-500 leading-tight mt-0.5">
                {restaurant.name}
              </div>
            </div>
          </div>

          {/* Three color dots */}
          <div className="absolute bottom-5 right-8 flex items-center gap-1.5 z-20">
            <span className="w-2 h-2 rounded-full bg-accent-500" />
            <span className="w-2 h-2 rounded-full bg-gray-800" />
            <span className="w-2 h-2 rounded-full bg-accent-300" />
          </div>
        </motion.div>
      </div>
    </section>
  )
}