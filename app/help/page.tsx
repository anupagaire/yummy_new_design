'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { Fraunces, Inter } from 'next/font/google';
import {
  QrCode, LayoutDashboard, Globe, Image as ImageIcon,
  Star, Menu, MessageCircle, CheckCircle2, ArrowRight,
} from 'lucide-react';
import VideoEmbed from '@/components/VideoEmbed'
const display = Fraunces({ subsets: ['latin'], weight: ['400', '600'], style: ['normal', 'italic'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body' });

const screenshots = {
  qrDashboard: '/ss4.png',
  dashboard: '/ss0.png',
  website: '/ss5.png',
  menu: '/ss2.png',
  gallery: '/ss3.png',
  reviews: '/ss1.png',
};

const features = [
  {
    id: 1,
    number: '01',
    icon: QrCode,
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
    id: 2,
    number: '02',
    icon: LayoutDashboard,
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
    id: 3,
    number: '03',
    icon: Globe,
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
    id: 4,
    number: '04',
    icon: Menu,
    title: 'Menu management, without the back-and-forth',
    description:
      'Add a dish, change a price, retire an item — it updates everywhere the moment you save it.',
    image: screenshots.menu,
    bullets: [
      'Add, edit, or remove items in seconds',
      'Set prices and descriptions yourself',
      'Group dishes into categories that make sense',
    ],
  },
  {
    id: 5,
    number: '05',
    icon: ImageIcon,
    title: 'A gallery that sells the place before they arrive',
    description:
      'Photos of your food and your space build trust before a customer ever walks in.',
    image: screenshots.gallery,
    bullets: [
      'Upload as many photos as you want',
      'Show off the ambience, not just the food',
      'Make the page feel like a real restaurant',
    ],
  },
  {
    id: 6,
    number: '06',
    icon: Star,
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

export default function DocumentationPage() {
  const [activeId, setActiveId] = useState(features[0].id);
const sectionRefs = useRef<Record<number, HTMLElement | null>>({});

  const scrollTo = (id: number) => {
    setActiveId(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={`${display.variable} ${body.variable} min-h-screen bg-[#FAF9F6] font-[family-name:var(--font-body)]`}>
 <div className="relative bg-gradient-to-br from-primary via-[#132842] to-primary py-14 px-4 overflow-hidden">
  {/* Background Blobs */}
  <div className="absolute top-0 right-0 w-100 h-100 bg-accent/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4" />
  <div className="absolute bottom-0 left-0 w-75 h-75 bg-secondary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />
  
  <div className="relative z-10 max-w-7xl mx-auto py-12">
    <p className="text-accent text-xs font-semibold uppercase tracking-widest mb-3 text-center">
      User Guide
    </p>
    <h1 className="text-white text-3xl sm:text-4xl font-bold text-center mb-2 leading-tight">
      Everything you need to run your restaurant 
      <br />
      <span className="text-accent">on YummyNepal.</span>
    </h1>
    <p className="text-white/70 text-sm text-center mb-8">
      QR ordering, your own website, menu and gallery management, and customer
      reviews —  one dashboard.
    </p>

    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
      <Link
        href="/register"
        className="inline-flex items-center gap-2 bg-[#C98A2E] hover:bg-[#b87a24] text-[#241C15] px-6 py-3 rounded-md font-semibold transition-colors"
      >
        Register your restaurant <ArrowRight size={18} />
      </Link>
    </div>
  </div>
  
  <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
</div>

     {/* ============ VIDEO TOUR ============ */}
<section className="bg-[#FAF9F6] border-b border-[#241C15]/10">
  <div className="max-w-4xl mx-auto px-6 sm:px-8 py-14 sm:py-16 text-center">
    <p className="text-[#C98A2E] text-xs font-semibold uppercase tracking-widest mb-3">
      Watch the tour
    </p>
    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl text-[#241C15] mb-3 leading-tight">
      See YummyNepal in action
    </h2>
    <p className="text-[#241C15]/60 text-sm max-w-xl mx-auto mb-8">
      A 2-minute walkthrough of the dashboard, QR ordering, and everything else
      your restaurant gets.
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

      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-10 lg:gap-14">

          {/* Index — sticky on desktop, horizontal scroll on mobile */}
          <nav className="lg:sticky lg:top-10 lg:self-start -mx-6 px-6 lg:mx-0 lg:px-0 overflow-x-auto lg:overflow-visible">
            <ul className="flex lg:flex-col gap-1 lg:gap-0.5 min-w-max lg:min-w-0">
              {features.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => scrollTo(f.id)}
                    className={`flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-md whitespace-nowrap lg:whitespace-normal border-l-2 transition-colors ${
                      activeId === f.id
                        ? 'border-[#C98A2E] bg-[#241C15]/[0.04] text-[#241C15]'
                        : 'border-transparent text-[#241C15]/50 hover:text-[#241C15]/80'
                    }`}
                  >
                    <span className="text-xs font-[family-name:var(--font-display)] italic text-[#C98A2E]">
                      {f.number}
                    </span>
                    <span className="text-sm font-medium">{f.title.split(' for ')[0].split(',')[0]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Sections */}
          <div className="flex flex-col gap-16 sm:gap-20">
            {features.map((f, i) => {
              const Icon = f.icon;
              const imageFirst = i % 2 === 1;
              return (
                <section
                  key={f.id}
ref={(el) => {
  sectionRefs.current[f.id] = el;
}}                  className="scroll-mt-10"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10 items-center">
                    <div className={imageFirst ? 'md:order-2' : ''}>
                      <div className="flex items-center gap-3 mb-4">
                        <span className="font-[family-name:var(--font-display)] italic text-2xl text-[#C98A2E]">
                          {f.number}
                        </span>
                        <Icon className="w-5 h-5 text-[#8C3B2E]" strokeWidth={1.75} />
                      </div>
                      <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl text-[#241C15] mb-3 leading-tight">
                        {f.title}
                      </h2>
                      <p className="text-[#241C15]/70 mb-6 leading-relaxed max-w-md">
                        {f.description}
                      </p>
                      <ul className="space-y-2.5">
                        {f.bullets.map((b, bi) => (
                          <li key={bi} className="flex items-start gap-2.5 text-[#241C15]/80">
                            <CheckCircle2 size={17} className="text-[#C98A2E] mt-0.5 shrink-0" />
                            <span className="text-sm">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className={imageFirst ? 'md:order-1' : ''}>
                      <div className="rounded-lg border border-[#241C15]/10 bg-white p-1.5 shadow-sm">
                        <img
                          src={f.image}
                          alt={f.title}
                          className="w-full h-auto rounded object-contain"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://via.placeholder.com/800x500?text=Add+Your+Screenshot+Here';
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {/* ============ SUPPORT ============ */}
      <div className="border-t border-[#241C15]/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-2xl text-[#241C15] mb-1.5">
              Stuck on something?
            </h3>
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
    </div>
  );
}