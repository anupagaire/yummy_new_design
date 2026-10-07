'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Fraunces, Inter } from 'next/font/google';
import {
  QrCode, Smartphone, ChefHat, ConciergeBell, LayoutDashboard, BarChart3, Users,
  Wallet, Boxes, Globe, ShieldCheck, Printer, Clock, BadgePercent, MonitorSmartphone,
  Headset, ArrowRight, Phone, Check, Maximize2, X, type LucideIcon,
} from 'lucide-react';

const display = Fraunces({ subsets: ['latin'], weight: ['400', '600'], style: ['normal', 'italic'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body' });

const PRODUCT = 'Yummy POS';

type Group = { title: string; icon: LucideIcon; blurb: string; items: string[]; image?: string };

const steps: { t: string; d: string; icon: LucideIcon }[] = [
  { t: 'Scan', d: 'Guest scans the QR code on the table and opens your menu.', icon: QrCode },
  { t: 'Order', d: 'They browse, pick dishes and place the order from their own phone.', icon: Smartphone },
  { t: 'Cook', d: 'The ticket prints in the kitchen or bar and shows on the live order screen.', icon: ChefHat },
  { t: 'Serve', d: 'The waiter sees what to serve, and the guest tracks the order status.', icon: ConciergeBell },
];

const groups: Group[] = [
  {
    title: 'Customer ordering', icon: QrCode, image: '/ss4.png',
    blurb: 'Let guests order for themselves, with nothing to install.',
    items: ['QR code menu and ordering', 'Call a waiter with a single tap', 'Order tracking from kitchen to table', 'Dine-in, takeaway and delivery in one view'],
  },
  {
    title: 'Kitchen and floor', icon: ChefHat,
    blurb: 'Every order reaches the right screen and the right printer.',
    items: ['Live order screen with pending count', 'Auto-print tickets to kitchen, bar or cashier', 'Reprint in one tap', 'Waiter app shows what to serve at which table', 'Order history with preparing, served and cancelled status'],
  },
  {
    title: 'Sales and analytics', icon: BarChart3, image: '/ss0.png',
    blurb: 'Know how the business is doing without opening a notebook.',
    items: ["Today's revenue, order count and sales trend", 'Best-selling dishes and peak hours', 'Item performance and profit insights'],
  },
  {
    title: 'Team management', icon: Users,
    blurb: 'Give each person the access they need and nothing more.',
    items: ['Staff accounts with roles and permissions', 'Check-in and check-out with face verification and photo proof', 'See who is on shift right now', 'Per-staff discount limits'],
  },
  {
    title: 'Cash and discounts', icon: Wallet,
    blurb: 'Full control over money coming in and discounts going out.',
    items: ['Cash drawer with opening and closing cash', 'Cash vs online payment reconciliation', 'Spot cash shortages straight away', 'Credit and pay-later tracking for regulars', 'Every discount logged with who gave it'],
  },
  {
    title: 'Smart inventory', icon: Boxes,
    blurb: 'Stop losing money to waste and surprise stock-outs.',
    items: ['Live ingredient stock across all branches', 'Recipes auto-deduct stock on every order', 'Low stock and expiry alerts', 'Purchase orders and suppliers', 'Wastage log, stock count and branch transfer', 'Stock valuation and cost per dish'],
  },
  {
    title: 'Your own website', icon: Globe, image: '/ss5.jpg',
    blurb: 'A professional site for your restaurant, no designer needed.',
    items: ['Mobile-friendly branded website', 'Your own domain, like yourrestaurant.com', 'SEO-ready so guests find you on Google', 'Photos, hero banner, about and services sections'],
  },
  {
    title: 'Security and scale', icon: ShieldCheck,
    blurb: 'Keep an eye on every outlet from one login.',
    items: ['CCTV live feeds and playback in the dashboard', 'Multi-branch management under one brand', 'In-app notifications', 'A support team you can call'],
  },
];

const stats: { v: string; l: string; icon: LucideIcon }[] = [
  { v: '30 min', l: 'to get started', icon: Clock },
  { v: '0%', l: 'commission on orders', icon: BadgePercent },
  { v: '1 month', l: 'free, no card needed', icon: Wallet },
  { v: 'Any device', l: 'phone or laptop', icon: MonitorSmartphone },
];

const why: { t: string; d: string; icon: LucideIcon }[] = [
  { t: 'Live in 30 minutes', d: 'No IT team and no long setup.', icon: Clock },
  { t: 'Zero commission', d: 'We take nothing from your orders.', icon: BadgePercent },
  { t: 'Works on any device', d: 'Any phone or laptop, nothing to install.', icon: MonitorSmartphone },
  { t: 'Local support', d: 'Direct help over the phone.', icon: Headset },
];

const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.onerror = null;
  e.currentTarget.style.visibility = 'hidden';
};

export default function YummyPosView() {
  const [tab, setTab] = useState(0);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const g = groups[tab];
  const GIcon = g.icon;

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(null);
    window.addEventListener('keydown', onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = old; };
  }, [zoom]);

  return (
    <div className={`${display.variable} ${body.variable} min-h-screen bg-[#FAF9F6] text-[#241C15] font-[family-name:var(--font-body)]`}>
      <style>{`
        @keyframes ynFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        @keyframes ynFade{from{opacity:0}to{opacity:1}}
        @keyframes ynPop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
        .yn-float{animation:ynFloat 5s ease-in-out infinite}
        .yn-float2{animation:ynFloat 6s ease-in-out infinite .8s}
        .yn-fade{animation:ynFade .2s ease-out}.yn-pop{animation:ynPop .25s ease-out}
        @media (prefers-reduced-motion:reduce){.yn-float,.yn-float2,.yn-fade,.yn-pop{animation:none}}
      `}</style>

      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden bg-[#1c1510] text-white">
        <div className="absolute -top-32 right-0 h-96 w-96 rounded-full bg-[#C98A2E]/20 blur-[110px]" />
        <div className="absolute -bottom-32 left-0 h-80 w-80 rounded-full bg-[#8C3B2E]/30 blur-[110px]" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative mx-auto max-w-7xl px-5 pb-24 pt-12 sm:px-8 sm:pb-32 sm:pt-16 lg:pt-24">
          {/* ─── 3-COLUMN LAYOUT: Phone | Text | Dashboard ─── */}
          <div className="grid items-center gap-10 lg:grid-cols-[280px_1fr_1fr] xl:grid-cols-[320px_1fr_1.1fr] lg:gap-12">

            {/* ─── LEFT: Phone Mockup (desktop only) ─── */}
            <div className="hidden lg:block relative">
              <div className="absolute inset-0 bg-gradient-to-br from-[#C98A2E]/30 via-[#8C3B2E]/20 to-transparent blur-3xl rounded-full opacity-70" />
              <div className="relative animate-[ynFloat_6s_ease-in-out_infinite]">
                <div className="relative bg-[#0f0b08] rounded-[2.5rem] p-2.5 shadow-2xl shadow-black/60 ring-1 ring-white/10">
                  <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-20 h-4 bg-[#0f0b08] rounded-b-xl z-20" />
                  <div className="relative w-full aspect-[9/19] bg-white rounded-[2rem] overflow-hidden">
                    <img
                      src="/qr_mneu.png"
                      alt="Yummy POS mobile view"
                      className="h-full w-full object-cover object-top"
                      onError={onImgError}
                    />
                  </div>
                </div>
                <div className="absolute -right-6 top-20 bg-white rounded-xl shadow-xl shadow-black/40 px-3 py-2 flex items-center gap-2 border border-white/20">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center">
                    <span className="text-xs">💰</span>
                  </div>
                  <div>
                    <p className="text-[9px] text-gray-400 font-medium leading-none">Today</p>
                    <p className="text-[11px] font-bold text-gray-900 mt-0.5">Rs 48,200</p>
                  </div>
                </div>
              </div>
            </div>

            {/* ─── MIDDLE: Text Content ─── */}
            <div className="text-center lg:text-left py-12 sm:py-12">
              <h1 className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-5xl xl:text-6xl">
                One dashboard to run your{' '}
                <span className="italic text-[#C98A2E]">whole restaurant.</span>
              </h1>

              <p className="mt-5 mx-auto lg:mx-0 max-w-lg text-white/70 text-sm sm:text-base lg:text-lg">
                Orders, kitchen, staff, stock and cash usually live in notebooks and phone
                chats. {PRODUCT} puts them in one place, so you spend less time on paperwork
                and more on your food and guests.
              </p>

              <div className="mt-8 flex flex-wrap gap-3 justify-center lg:justify-start">
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-md bg-[#C98A2E] px-6 py-3 font-semibold text-[#241C15] transition-colors hover:bg-[#b87a24]"
                >
                  Start 1 month free <ArrowRight size={18} />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center rounded-md border border-white/25 px-6 py-3 font-medium transition-colors hover:bg-white/10"
                >
                  Explore features
                </a>
              </div>
            </div>

            {/* ─── RIGHT: Dashboard Mockup ─── */}
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-tr from-[#8C3B2E]/20 via-[#C98A2E]/20 to-transparent blur-3xl rounded-full opacity-60" />

              <button
                type="button"
                onClick={() => setZoom({ src: '/dashboard.jpg', alt: `${PRODUCT} dashboard` })}
                aria-label="Enlarge dashboard screenshot"
                className="group relative block w-full overflow-hidden rounded-xl border border-white/15 bg-white shadow-2xl shadow-black/50"
              >
                <div className="flex items-center gap-1.5 border-b border-black/10 bg-[#f1ece4] px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8C3B2E]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C98A2E]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-black/20" />
                </div>

                <div className="relative aspect-[4/3] bg-[#f5f1ea]">
                  <img
                    src="/dashboard.jpg"
                    alt={`${PRODUCT} dashboard`}
                    onError={onImgError}
                    className="h-full w-full object-cover object-top"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/25">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#241C15] opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                      <Maximize2 size={15} /> Click to enlarge
                    </span>
                  </span>
                </div>
              </button>

              <div className="absolute -left-6 bottom-10 hidden sm:flex bg-white rounded-xl shadow-xl shadow-black/40 px-3 py-2 items-center gap-2 border border-white/20">
                <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center">
                  <span className="text-xs">✅</span>
                </div>
                <div>
                  <p className="text-[9px] text-gray-400 font-medium leading-none">New order</p>
                  <p className="text-[11px] font-bold text-gray-900 mt-0.5">Table 5</p>
                </div>
              </div>
            </div>
          </div>

          {/* ─── Mobile-only: Phone below on small screens ─── */}
          <div className="mt-10 lg:hidden flex justify-center">
            <div className="relative w-52 sm:w-64">
              <div className="relative bg-[#0f0b08] rounded-[2.5rem] p-2.5 shadow-2xl shadow-black/60 ring-1 ring-white/10">
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-20 h-4 bg-[#0f0b08] rounded-b-xl z-20" />
                <div className="relative w-full aspect-[9/19] bg-white rounded-[2rem] overflow-hidden">
                  <img
                    src="/qr_mneu.png"
                    alt="Yummy POS mobile view"
                    className="h-full w-full object-cover object-top"
                    onError={onImgError}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ STATS ============ */}
      <section className="relative z-10 mx-auto -mt-16 max-w-5xl px-5 sm:px-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#241C15]/10 bg-[#241C15]/10 shadow-xl shadow-[#241C15]/10 md:grid-cols-4">
          {stats.map((s) => {
            const I = s.icon;
            return (
              <div key={s.l} className="bg-white px-4 py-5 sm:px-5 sm:py-6 text-center">
                <I className="mx-auto mb-2 h-5 w-5 text-[#8C3B2E]" strokeWidth={1.75} />
                <p className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-semibold">{s.v}</p>
                <p className="text-[11px] sm:text-xs text-[#241C15]/60">{s.l}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ============ ABOUT ============ */}
      <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20 text-center">
        <h2 className="font-[family-name:var(--font-display)] text-2xl leading-tight sm:text-4xl">
          Built for how restaurants really work
        </h2>
        <p className="mt-4 text-sm sm:text-base text-[#241C15]/70 leading-relaxed">
          Running a restaurant means handling orders, staff, stock, money and customers all at once. {PRODUCT} brings them into one simple system that works on any phone or laptop, with local support when you need it.
        </p>
      </section>

      {/* ============ ORDER FLOW ============ */}
      <section className="px-5 pb-16 sm:px-8 sm:pb-20">
        <div className="mx-auto max-w-6xl rounded-3xl bg-[#241C15] px-5 py-12 text-[#FBF4E4] sm:px-10 sm:py-14">
          <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl">From table to kitchen in four taps</h2>
          <p className="mt-2 text-sm sm:text-base text-[#FBF4E4]/65">Guests order from their own phone. No app download.</p>

          <ol className="relative mt-10 sm:mt-12 grid gap-8 md:grid-cols-4">
            <span className="absolute left-[12%] right-[12%] top-8 hidden h-px bg-gradient-to-r from-transparent via-[#C98A2E]/60 to-transparent md:block" />
            {steps.map((x, i) => {
              const I = x.icon;
              return (
                <li key={x.t} className="relative text-center">
                  <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#C98A2E]/50 bg-[#35271d]">
                    <I className="h-7 w-7 text-[#C98A2E]" strokeWidth={1.6} />
                    <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-[#C98A2E] text-xs font-semibold text-[#241C15]">{i + 1}</span>
                  </span>
                  <h3 className="mt-4 font-[family-name:var(--font-display)] text-lg sm:text-xl">{x.t}</h3>
                  <p className="mx-auto mt-1 max-w-[16rem] text-sm leading-relaxed text-[#FBF4E4]/65">{x.d}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ============ FEATURE EXPLORER ============ */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-8 px-5 pb-16 sm:px-8 sm:pb-20">
        <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl">Everything in one place</h2>
        <p className="mt-2 mb-8 sm:mb-10 max-w-xl text-sm sm:text-base text-[#241C15]/65">Pick a module to see what it does.</p>

        <div className="grid gap-6 sm:gap-8 lg:grid-cols-[250px_1fr]">
          {/* Tabs — horizontal scroll on mobile, vertical on desktop */}
          <div
            role="tablist"
            aria-label="Features"
            className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0 scrollbar-hide"
          >
            {groups.map((x, i) => {
              const I = x.icon;
              const on = i === tab;
              return (
                <button
                  key={x.title}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setTab(i)}
                  className={`flex shrink-0 items-center gap-2.5 sm:gap-3 rounded-lg border px-3.5 py-2.5 sm:px-4 sm:py-3 text-left text-xs sm:text-sm font-medium transition-colors ${
                    on
                      ? 'border-[#C98A2E] bg-white text-[#241C15] shadow-sm'
                      : 'border-transparent text-[#241C15]/55 hover:bg-white/60 hover:text-[#241C15]'
                  }`}
                >
                  <span className={`grid h-7 w-7 sm:h-8 sm:w-8 place-items-center rounded-full ${on ? 'bg-[#C98A2E]/20' : 'bg-[#241C15]/5'}`}>
                    <I size={15} className={on ? 'text-[#8C3B2E]' : ''} />
                  </span>
                  <span className="whitespace-nowrap">{x.title}</span>
                </button>
              );
            })}
          </div>

          {/* Feature panel */}
          <div
            key={tab}
            className="yn-fade grid items-center gap-6 sm:gap-8 rounded-2xl border border-[#241C15]/10 bg-white p-5 shadow-sm sm:p-8 md:grid-cols-2"
          >
            <div>
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-full bg-[#8C3B2E]/10">
                <GIcon className="h-5 w-5 text-[#8C3B2E]" strokeWidth={1.75} />
              </span>
              <h3 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl">{g.title}</h3>
              <p className="mt-2 mb-5 text-sm text-[#241C15]/65">{g.blurb}</p>
              <ul className="space-y-2.5">
                {g.items.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-sm text-[#241C15]/85">
                    <Check size={16} className="mt-0.5 shrink-0 text-[#C98A2E]" strokeWidth={2.5} /> {it}
                  </li>
                ))}
              </ul>
            </div>

            {g.image ? (
              <button
                type="button"
                onClick={() => setZoom({ src: g.image!, alt: g.title })}
                aria-label={`Enlarge screenshot: ${g.title}`}
                className="group w-full overflow-hidden rounded-xl border border-[#241C15]/10 bg-[#f5f1ea] text-left"
              >
                <div className="relative flex items-center justify-center">
                  <img
                    src={g.image}
                    alt={g.title}
                    onError={onImgError}
                    className="block h-auto w-full object-contain"
                    loading="lazy"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/25">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                      <Maximize2 size={15} /> Click to enlarge
                    </span>
                  </span>
                </div>
              </button>
            ) : (
              <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-[#241C15] to-[#4a3022]">
                <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#C98A2E]/25 blur-3xl" />
                <GIcon className="relative h-20 w-20 sm:h-24 sm:w-24 text-[#C98A2E]" strokeWidth={1.1} />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-20">
        <h2 className="mb-6 sm:mb-8  text-2xl sm:text-4xl">Why owners choose {PRODUCT}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {why.map((w) => {
            const I = w.icon;
            return (
              <div key={w.t} className="rounded-2xl border border-[#241C15]/10 bg-white p-5 sm:p-6">
                <span className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-[#C98A2E]/15">
                  <I size={18} className="text-secondary" strokeWidth={1.75} />
                </span>
                <h3 className=" text-base sm:text-lg">{w.t}</h3>
                <p className="mt-1 text-sm text-[#241C15]/65">{w.d}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-primary px-6 py-12 text-center text-white sm:px-8 sm:py-14">
          <div className="absolute -left-10 -top-10 h-48 w-48 rounded-full bg-[#C98A2E]/30 blur-3xl" />
          <h2 className="relative  text-2xl sm:text-4xl">See it in your own restaurant</h2>
          <p className="relative mx-auto mt-3 mb-8 max-w-lg text-sm sm:text-base text-white/80">
            Try it free for 1 month, no credit card needed. Want a short demo first? Call us and we will show you how {PRODUCT} fits your restaurant.
          </p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 font-semibold text-[#8C3B2E] transition-colors hover:bg-[#FBF4E4]"
            >
              View pricing <ArrowRight size={18} />
            </Link>
            <a
              href="tel:+9779747957999"
              className="inline-flex items-center gap-2 rounded-md border border-white/40 px-6 py-3 font-medium transition-colors hover:bg-white/10"
            >
              <Phone size={17} /> +977-9747957999
            </a>
          </div>
        </div>
      </section>

      {/* ============ POPUP ============ */}
      {zoom && (
        <div
          className="yn-fade fixed inset-0 z-[100] flex flex-col bg-[#120d09]/90 p-4 backdrop-blur-sm sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={zoom.alt}
          onClick={() => setZoom(null)}
        >
          <button
            onClick={() => setZoom(null)}
            aria-label="Close"
            className="ml-auto grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X size={20} />
          </button>
          <div className="flex min-h-0 flex-1 items-center justify-center pt-3">
            <img
              src={zoom.src}
              alt={zoom.alt}
              onError={onImgError}
              onClick={(e) => e.stopPropagation()}
              className="yn-pop max-h-full max-w-full rounded-lg bg-white object-contain shadow-2xl shadow-black/50"
            />
          </div>
        </div>
      )}
    </div>
  );
}