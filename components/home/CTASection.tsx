'use client';

import Link from 'next/link';
import Image from 'next/image';

export default function CTASection() {
  return (
    <section className="relative bg-[#FDF8F0] overflow-hidden py-12 sm:py-4">

    
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/2 -translate-y-1/2 w-72 h-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(239,179,8,0.13) 0%, rgba(234,179,8,0.04) 55%, transparent 75%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 -translate-y-1/2 w-72 h-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(220,38,38,0.1) 0%, rgba(220,38,38,0.03) 55%, transparent 75%)',
        }}
      />

      {/* Dot-grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(180,130,40,0.22) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 100%)',
        }}
      />

      {/* SVG grain overlay */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.035] mix-blend-multiply"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.65"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>

      {/* Thin concentric rings */}
      {[160, 260, 370].map((size, i) => (
        <div
          key={size}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full border border-amber-400/10 top-1/2 left-1/2"
          style={{
            width: size,
            height: size,
            transform: 'translate(-50%, -50%)',
            animationDelay: `${i * 0.6}s`,
          }}
        />
      ))}

      {/* ── Floating food photos ── */}

      {/* Top-left pasta */}
      <div
        className="hidden lg:block absolute -top-5 left-10 w-28 h-28 rounded-full overflow-hidden
                   ring-4 ring-white/80 shadow-xl animate-[floatA_5s_ease-in-out_infinite]"
      >
        <Image
          src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=400&q=80"
          alt="Pasta"
          fill
          className="object-cover"
        />
      </div>

      {/* Bottom-right salad */}
      <div
        className="hidden lg:block absolute -bottom-6 right-12 w-36 h-36 rounded-full overflow-hidden
                   ring-4 ring-white/80 shadow-xl animate-[floatB_6s_ease-in-out_infinite]"
      >
        <Image
          src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=500&q=80"
          alt="Salad"
          fill
          className="object-cover"
        />
      </div>

      {/* Small drink */}
      <div
        className="hidden lg:block absolute bottom-10 right-[21%] w-16 h-16 rounded-full overflow-hidden
                   ring-[3px] ring-white/80 shadow-lg animate-[floatC_4.5s_ease-in-out_infinite_0.4s]"
      >
        <Image
          src="https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=200&q=80"
          alt="Drink"
          fill
          className="object-cover"
        />
      </div>

      {/* Leaves */}
      <span aria-hidden="true" className="hidden lg:block absolute top-14 left-44 text-xl animate-[leaf1_4s_ease-in-out_infinite] opacity-70">🌿</span>
      <span aria-hidden="true" className="hidden lg:block absolute bottom-16 left-10 text-base animate-[leaf2_5s_ease-in-out_infinite] opacity-60">🌿</span>

      {/* Tablet photos */}
      <div className="hidden sm:block lg:hidden absolute -top-3 -left-2 w-20 h-20 rounded-full overflow-hidden ring-4 ring-white/80 shadow-lg -rotate-6">
        <Image src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=200&q=80" alt="Pasta" fill className="object-cover" />
      </div>
      <div className="hidden sm:block lg:hidden absolute -bottom-5 right-2 w-28 h-28 rounded-full overflow-hidden ring-4 ring-white/80 shadow-lg rotate-[4deg]">
        <Image src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=280&q=80" alt="Salad" fill className="object-cover" />
      </div>

      {/* Mobile photos */}
      <div className="sm:hidden absolute -top-3 -left-3 w-14 h-14 rounded-full overflow-hidden ring-2 ring-white/80 shadow-md -rotate-6">
        <Image src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=140&q=80" alt="Pasta" fill className="object-cover" />
      </div>
      <div className="sm:hidden absolute -bottom-3 -right-3 w-18 h-18 rounded-full overflow-hidden ring-2 ring-white/80 shadow-md rotate-[4deg]">
        <Image src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=180&q=80" alt="Salad" fill className="object-cover" />
      </div>

      {/* ── Content ── */}
      <div className="relative z-10 max-w-xl mx-auto px-6 text-center">

        {/* Pill badge */}
        <span className="inline-flex items-center gap-1.5 bg-red-50 text-red-600 text-xs font-medium tracking-wide px-3 py-1 rounded-full mb-5 border border-red-100">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
          Now taking orders
        </span>

        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 leading-tight mb-3">
          Ready to Enjoy{' '}
          <span className="relative inline-block">
            <span className="text-red-500 italic">Great Food?</span>
            {/* shimmer underline */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 right-0 h-[3px] rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, #dc2626, #f97316, #dc2626)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 2.5s linear infinite',
              }}
            />
          </span>
        </h2>

        <p className="text-sm sm:text-base text-neutral-500 font-light leading-relaxed mb-7 max-w-sm mx-auto">
          Scan the QR code on your table and start ordering — fresh, fast, and made to order.
        </p>

        {/* CTA */}
        <Link href="/contact">
          <span className="group inline-flex items-center gap-2.5 cursor-pointer">
            <span
              className="relative inline-flex items-center gap-2.5 bg-gray-900 text-white
                         px-7 py-3 rounded-full text-sm font-medium tracking-wide
                         transition-all duration-300
                         hover:bg-red-600 hover:shadow-lg hover:shadow-red-500/25 hover:-translate-y-0.5"
            >
              Contact Us
              <svg
                className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
                fill="none" stroke="currentColor" strokeWidth={2}
                viewBox="0 0 24 24" aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </span>
          </span>
        </Link>

        {/* QR hint */}
        <p className="mt-4 text-xs text-neutral-400 flex items-center justify-center gap-1.5">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
            <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="3" height="3"/>
            <rect x="19" y="14" width="2" height="2"/><rect x="14" y="19" width="2" height="2"/><rect x="19" y="19" width="2" height="2"/>
          </svg>
          Scan at your table to order instantly
        </p>
      </div>

      {/* Keyframes — add to your globals.css */}
      <style>{`
        @keyframes floatA {
          0%, 100% { transform: translateY(0) rotate(-6deg); }
          50% { transform: translateY(-10px) rotate(-4deg); }
        }
        @keyframes floatB {
          0%, 100% { transform: translateY(0) rotate(4deg); }
          50% { transform: translateY(-12px) rotate(6deg); }
        }
        @keyframes floatC {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-8px) rotate(3deg); }
        }
        @keyframes leaf1 {
          0%, 100% { transform: rotate(12deg) translateY(0); }
          50% { transform: rotate(18deg) translateY(-6px); }
        }
        @keyframes leaf2 {
          0%, 100% { transform: rotate(-12deg) translateY(0); }
          50% { transform: rotate(-8deg) translateY(-5px); }
        }
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
      `}</style>
    </section>
  );
}