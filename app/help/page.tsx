'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Fraunces, Inter } from 'next/font/google';
import {
  QrCode, LayoutDashboard, Globe, Image as ImageIcon, Star, Menu,
  MessageCircle, CheckCircle2, ArrowRight, Maximize2, X,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut,
} from 'lucide-react';
import VideoEmbed from '@/components/VideoEmbed';

const display = Fraunces({ subsets: ['latin'], weight: ['400', '600'], style: ['normal', 'italic'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body' });

const screenshots = {
  qrDashboard: '/ss4.png',
  dashboard: '/ss0.png',
  website: '/ss5.jpg',
  menu: '/ss2.jpg',
  gallery: '/ss3.jpg',
  reviews: '/ss1.png',
};

const features = [
  {
    id: 1, number: '01', icon: QrCode, short: 'QR codes',
    title: 'QR codes for your restaurant and tables',
    description:
      "Generate a QR code for your restaurant, or one for every table. A customer scans it and sees your menu right away — no one has to flag down a waiter to ask what's on offer.",
    image: screenshots.qrDashboard,
    bullets: [
      'One QR code for the main menu',
      'Separate codes for Table 1, Table 2, and so on',
      'Customers order straight from their phone',
    ],
  },
  {
    id: 2, number: '02', icon: LayoutDashboard, short: 'Dashboard',
    title: 'One dashboard for the whole restaurant',
    description:
      'Orders, menu edits, analytics, staff — everything lives in one place, so you are not switching between five different tools to run a shift.',
    image: screenshots.dashboard,
    bullets: [
      'Track orders and their status in real time',
      'See sales and performance at a glance',
      'Manage staff and branches from the same screen',
    ],
  },
  {
    id: 3, number: '03', icon: Globe, short: 'Website',
    title: 'A website that shows up on Google',
    description:
      'You get a free page for your restaurant, built to rank well. Search your restaurant name and this is what people find.',
    image: screenshots.website,
    bullets: [
      'Works well on any phone or screen size',
      'Set up for Google search from day one',
      'Brings new customers in without extra ads',
    ],
  },
  {
    id: 4, number: '04', icon: Menu, short: 'Menu',
    title: 'Menu management, without the back-and-forth',
    description: 'Add a dish, change a price, retire an item — it updates everywhere the moment you save it.',
    image: screenshots.menu,
    bullets: [
      'Add, edit, or remove items in seconds',
      'Set prices and descriptions yourself',
      'Group dishes into categories that make sense',
    ],
  },
  {
    id: 5, number: '05', icon: ImageIcon, short: 'Gallery',
    title: 'A gallery that sells the place before they arrive',
    description: 'Photos of your food and your space build trust before a customer ever walks in.',
    image: screenshots.gallery,
    bullets: [
      'Upload as many photos as you want',
      'Show off the ambience, not just the food',
      'Make the page feel like a real restaurant',
    ],
  },
  {
    id: 6, number: '06', icon: Star, short: 'Reviews',
    title: 'Reviews, straight from your customers',
    description:
      'Customers rate and review your restaurant directly on your page — good reviews do the marketing for you.',
    image: screenshots.reviews,
    bullets: [
      'Collect honest feedback after every visit',
      'Display testimonials on your public page',
      'Build a reputation you can point new customers to',
    ],
  },
];

const FALLBACK = 'https://via.placeholder.com/800x500?text=Add+Your+Screenshot+Here';
const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.onerror = null;
  e.currentTarget.src = FALLBACK;
};

/* ---------------- Lightbox (popup) ---------------- */
function Lightbox({
  index, onClose, onChange,
}: { index: number; onClose: () => void; onChange: (i: number) => void }) {
  const [zoomed, setZoomed] = useState(false);
  const total = features.length;
  const f = features[index];

  const prev = useCallback(() => { setZoomed(false); onChange((index - 1 + total) % total); }, [index, total, onChange]);
  const next = useCallback(() => { setZoomed(false); onChange((index + 1) % total); }, [index, total, onChange]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = old;
    };
  }, [onClose, prev, next]);

  const navBtn =
    'absolute top-1/2 -translate-y-1/2 z-10 grid place-items-center w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur transition-colors';

  return (
    <div
      className="yn-fade fixed inset-0 z-[100] bg-[#120d09]/90 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={f.title}
      onClick={onClose}
    >
      {/* top bar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <p className="text-[#C98A2E] text-xs font-semibold">{index + 1} / {total}</p>
          <p className="truncate text-sm sm:text-base font-medium">{f.title}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-2 px-3 h-10 rounded-full bg-white/10 hover:bg-white/20 text-sm transition-colors"
          >
            {zoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
            <span className="hidden sm:inline">{zoomed ? 'Fit to screen' : 'Zoom in'}</span>
          </button>
          <button onClick={onClose} aria-label="Close" className="grid place-items-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* image stage */}
      <div className="relative flex-1 min-h-0 px-4 sm:px-16">
        <button onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Previous" className={`${navBtn} left-2 sm:left-5`}>
          <ChevronLeft size={22} />
        </button>
        <button onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Next" className={`${navBtn} right-2 sm:right-5`}>
          <ChevronRight size={22} />
        </button>

        <div
          className={`h-full w-full flex ${zoomed ? 'overflow-auto items-start justify-start' : 'items-center justify-center'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <img
            key={f.id}
            src={f.image}
            alt={f.title}
            onError={onImgError}
            onClick={() => setZoomed((z) => !z)}
            className={`yn-pop rounded-lg shadow-2xl shadow-black/50 bg-white ${
              zoomed ? 'max-w-none w-[180%] sm:w-[150%] cursor-zoom-out' : 'max-h-full max-w-full object-contain cursor-zoom-in'
            }`}
          />
        </div>
      </div>

      {/* thumbnails */}
      <div className="flex justify-center gap-2 px-4 py-4 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
        {features.map((t, i) => (
          <button
            key={t.id}
            onClick={() => { setZoomed(false); onChange(i); }}
            aria-label={t.short}
            className={`shrink-0 w-16 h-11 sm:w-20 sm:h-14 rounded-md overflow-hidden border-2 transition-all ${
              i === index ? 'border-[#C98A2E] opacity-100' : 'border-transparent opacity-50 hover:opacity-90'
            }`}
          >
            <img src={t.image} alt="" onError={onImgError} className="w-full h-full object-cover object-top" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */
export default function DocumentationPage() {
  const [activeId, setActiveId] = useState(features[0].id);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const sectionRefs = useRef<Record<number, HTMLElement | null>>({});

  // scroll-spy: highlight the index item for the section on screen
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActiveId(Number(en.target.getAttribute('data-id')));
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    Object.values(sectionRefs.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const scrollTo = (id: number) => {
    setActiveId(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={`${display.variable} ${body.variable} min-h-screen bg-[#FAF9F6] font-[family-name:var(--font-body)]`}>
      <style>{`
        @keyframes ynFade{from{opacity:0}to{opacity:1}}
        @keyframes ynPop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
        .yn-fade{animation:ynFade .2s ease-out}
        .yn-pop{animation:ynPop .25s ease-out}
        @media (prefers-reduced-motion:reduce){.yn-fade,.yn-pop{animation:none}}
      `}</style>

      {/* ============ HERO ============ */}
      <div className="relative bg-gradient-to-br from-primary via-[#132842] to-primary py-14 px-4 overflow-hidden">
        <div className="absolute top-0 right-0 w-100 h-100 bg-accent/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-75 h-75 bg-secondary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '24px 24px' }}
        />

        <div className="relative z-10 max-w-7xl mx-auto py-12">
          <p className="text-accent text-xs font-semibold uppercase tracking-widest mb-3 text-center">User Guide</p>
          <h1 className="font-[family-name:var(--font-display)] text-white text-3xl sm:text-5xl font-semibold text-center mb-4 leading-tight">
            Everything you need to run your restaurant
            <br />
            <span className="text-accent italic">on YummyNepal.</span>
          </h1>
          <p className="text-white/70 text-sm sm:text-base text-center max-w-xl mx-auto mb-8">
            QR ordering, your own website, menu and gallery management, and customer reviews — one dashboard.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-[#C98A2E] hover:bg-[#b87a24] text-[#241C15] px-6 py-3 rounded-md font-semibold transition-colors"
            >
              Register your restaurant <ArrowRight size={18} />
            </Link>
            <button
              onClick={() => scrollTo(1)}
              className="inline-flex items-center gap-2 border border-white/25 hover:bg-white/10 text-white px-6 py-3 rounded-md font-medium transition-colors"
            >
              Browse the guide
            </button>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      </div>

      {/* ============ VIDEO TOUR ============ */}
      <section className="bg-[#FAF9F6] border-b border-[#241C15]/10">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 py-14 sm:py-16 text-center">
          <p className="text-[#C98A2E] text-xs font-semibold uppercase tracking-widest mb-3">Watch the tour</p>
          <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl text-[#241C15] mb-3 leading-tight">
            See YummyNepal in action
          </h2>
          <p className="text-[#241C15]/60 text-sm max-w-xl mx-auto mb-8">
            A 2-minute walkthrough of the dashboard, QR ordering, and everything else your restaurant gets.
          </p>
          <VideoEmbed videoId="x9RMbKLDQfM" />
          <div className="mt-8">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-[#241C15] hover:bg-[#171009] text-[#FBF4E4] px-6 py-3 rounded-md font-semibold transition-colors"
            >
              Get started <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ============ GUIDE ============ */}
      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-10 lg:gap-14">

          {/* Index */}
          <nav
            aria-label="Guide sections"
            className="sticky top-0 z-20 bg-[#FAF9F6]/95 backdrop-blur py-2 lg:py-0 lg:top-10 lg:self-start lg:bg-transparent -mx-6 px-6 lg:mx-0 lg:px-0 overflow-x-auto lg:overflow-visible"
          >
            <p className="hidden lg:block text-[11px] font-semibold tracking-widest uppercase text-[#241C15]/40 mb-3 px-3">
              In this guide
            </p>
            <ul className="flex lg:flex-col gap-1 lg:gap-0.5 min-w-max lg:min-w-0">
              {features.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => scrollTo(f.id)}
                    className={`flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-md whitespace-nowrap border-b-2 lg:border-b-0 lg:border-l-2 transition-colors ${
                      activeId === f.id
                        ? 'border-[#C98A2E] bg-[#241C15]/[0.05] text-[#241C15]'
                        : 'border-transparent text-[#241C15]/50 hover:text-[#241C15]/80'
                    }`}
                  >
                    <span className="text-xs font-[family-name:var(--font-display)] italic text-[#C98A2E]">{f.number}</span>
                    <span className="text-sm font-medium">{f.short}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Sections */}
          <div className="flex flex-col gap-20 sm:gap-28">
            {features.map((f, i) => {
              const Icon = f.icon;
              const imageFirst = i % 2 === 1;
              return (
                <section
                  key={f.id}
                  data-id={f.id}
                  ref={(el) => { sectionRefs.current[f.id] = el; }}
                  className="scroll-mt-20 lg:scroll-mt-10"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
                    <div className={imageFirst ? 'md:order-2' : ''}>
                      <div className="flex items-center gap-3 mb-4">
                        <span className="font-[family-name:var(--font-display)] italic text-5xl leading-none text-[#C98A2E]/80">
                          {f.number}
                        </span>
                        <span className="grid place-items-center w-9 h-9 rounded-full bg-[#8C3B2E]/10">
                          <Icon className="w-[18px] h-[18px] text-[#8C3B2E]" strokeWidth={1.75} />
                        </span>
                      </div>
                      <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl text-[#241C15] mb-3 leading-tight">
                        {f.title}
                      </h2>
                      <p className="text-[#241C15]/70 mb-6 leading-relaxed max-w-md">{f.description}</p>
                      <ul className="space-y-2.5">
                        {f.bullets.map((b, bi) => (
                          <li key={bi} className="flex items-start gap-2.5 text-[#241C15]/80">
                            <CheckCircle2 size={17} className="text-[#C98A2E] mt-0.5 shrink-0" />
                            <span className="text-sm">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Screenshot in browser frame — click to open popup */}
                    <div className={imageFirst ? 'md:order-1' : ''}>
                      <button
                        type="button"
                        onClick={() => setLightbox(i)}
                        aria-label={`Enlarge screenshot: ${f.title}`}
                        className="group block w-full text-left rounded-xl border border-[#241C15]/10 bg-white shadow-[0_20px_40px_-20px_rgba(36,28,21,0.35)] overflow-hidden transition-transform duration-300 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C98A2E]"
                      >
                        <div className="flex items-center gap-1.5 px-3 py-2 bg-[#241C15]/[0.04] border-b border-[#241C15]/10">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#8C3B2E]/70" />
                          <span className="w-2.5 h-2.5 rounded-full bg-[#C98A2E]/70" />
                          <span className="w-2.5 h-2.5 rounded-full bg-[#241C15]/20" />
                          <span className="ml-3 text-[11px] text-[#241C15]/40 truncate">yummynepal.com</span>
                        </div>
                        <div className="relative">
                          <img src={f.image} alt={f.title} onError={onImgError} className="w-full h-auto object-contain block" />
                          <div className="absolute inset-0 bg-[#241C15]/0 group-hover:bg-[#241C15]/25 transition-colors grid place-items-center">
                            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#241C15] text-sm font-medium shadow-lg opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all">
                              <Maximize2 size={15} /> Click to enlarge
                            </span>
                          </div>
                        </div>
                      </button>
                      <p className="mt-3 text-xs text-[#241C15]/45 text-center">Tap the screenshot to view it full size</p>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {/* ============ FINAL CTA ============ */}
      <section className="px-6 sm:px-8 pb-14">
        <div className="max-w-5xl mx-auto rounded-2xl bg-[#241C15] text-[#FBF4E4] px-8 py-12 text-center">
          <h3 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl mb-3">Ready to put your restaurant online?</h3>
          <p className="text-[#FBF4E4]/70 text-sm max-w-md mx-auto mb-7">
            Register in minutes and get your QR codes, website and dashboard set up.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 bg-[#C98A2E] hover:bg-[#b87a24] text-[#241C15] px-6 py-3 rounded-md font-semibold transition-colors"
          >
            Register your restaurant <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* ============ SUPPORT ============ */}
      <div className="border-t border-[#241C15]/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-2xl text-[#241C15] mb-1.5">Stuck on something?</h3>
            <p className="text-[#241C15]/60 text-sm max-w-sm">
              Message us and we&apos;ll walk you through it — usually within a few minutes.
            </p>
          </div>
          <Link
            href="https://wa.me/9779747957999?text=Hi!%20I%20need%20help%20with%20my%20restaurant%20dashboard."
            target="_blank"
            className="inline-flex items-center gap-2 bg-[#241C15] hover:bg-[#171009] text-[#FBF4E4] px-6 py-3 rounded-md font-semibold transition-colors shrink-0"
          >
            <MessageCircle size={18} className="text-[#25D366]" />
            Message us on WhatsApp
          </Link>
        </div>
      </div>

      {/* ============ POPUP ============ */}
      {lightbox !== null && (
        <Lightbox index={lightbox} onClose={() => setLightbox(null)} onChange={setLightbox} />
      )}
    </div>
  );
}