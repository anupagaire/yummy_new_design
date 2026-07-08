import Link from 'next/link';

export default function CTASection() {
  return (
    <section className="relative bg-[#FDF8F0] overflow-hidden py-16 sm:py-20 md:py-4">


      {/* Decorative circles */}
      <div
        aria-hidden="true"
        className="absolute -left-24 sm:-left-32 top-1/2 -translate-y-1/2 w-[220px] sm:w-[320px] md:w-[420px] h-[220px] sm:h-[320px] md:h-[420px] rounded-full border border-accent/8 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -left-16 sm:-left-20 top-1/2 -translate-y-1/2 w-[150px] sm:w-[210px] md:w-[280px] h-[150px] sm:h-[210px] md:h-[280px] rounded-full border border-accent/6 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -right-24 sm:-right-32 top-1/2 -translate-y-1/2 w-[220px] sm:w-[320px] md:w-[420px] h-[220px] sm:h-[320px] md:h-[420px] rounded-full border border-accent/8 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -right-16 sm:-right-20 top-1/2 -translate-y-1/2 w-[150px] sm:w-[210px] md:w-[280px] h-[150px] sm:h-[210px] md:h-[280px] rounded-full border border-accent/6 pointer-events-none"
      />

      {/* Scattered dots (desktop / tablet only) */}
      <div
        aria-hidden="true"
        className="hidden md:block absolute top-10 right-[26%] w-40 h-24"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(217,119,6,0.35) 1.5px, transparent 1.5px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* ---- Food images: desktop ---- */}
      {/* Top-left: pasta plate */}
      <div className="hidden lg:block absolute -top-6 left-6 w-44 h-44 rounded-full overflow-hidden shadow-xl rotate-[-6deg] ring-4 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=400&q=80"
          alt="Pasta plate"
          className="w-full h-full object-cover"
        />
      </div>
      {/* Bottom-right: salad bowl */}
      <div className="hidden lg:block absolute -bottom-8 right-10 w-56 h-56 rounded-full overflow-hidden shadow-xl rotate-[4deg] ring-4 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=500&q=80"
          alt="Fresh salad bowl"
          className="w-full h-full object-cover"
        />
      </div>
      {/* Small drink glass, sits between the salad and edge */}
      <div className="hidden lg:block absolute bottom-14 right-[19%] w-20 h-20 rounded-full overflow-hidden shadow-lg ring-4 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=200&q=80"
          alt="Drink glass"
          className="w-full h-full object-cover"
        />
      </div>
      {/* Floating leaf accents */}
      <div className="hidden lg:block absolute top-24 left-40 text-2xl rotate-12 opacity-70" aria-hidden="true">🌿</div>
      <div className="hidden lg:block absolute bottom-28 left-16 text-xl -rotate-12 opacity-60" aria-hidden="true">🌿</div>

      {/* ---- Food images: tablet ---- */}
      <div className="hidden sm:block lg:hidden absolute -top-4 -left-2 w-28 h-28 rounded-full overflow-hidden shadow-lg rotate-[-6deg] ring-4 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=300&q=80"
          alt="Pasta plate"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="hidden sm:block lg:hidden absolute -bottom-6 right-2 w-36 h-36 rounded-full overflow-hidden shadow-lg rotate-[4deg] ring-4 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=350&q=80"
          alt="Fresh salad bowl"
          className="w-full h-full object-cover"
        />
      </div>

      {/* ---- Food images: mobile ---- */}
      <div className="sm:hidden absolute -top-3 -left-3 w-16 h-16 rounded-full overflow-hidden shadow-md rotate-[-6deg] ring-2 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=160&q=80"
          alt="Pasta plate"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="sm:hidden absolute -bottom-4 -right-3 w-20 h-20 rounded-full overflow-hidden shadow-md rotate-[4deg] ring-2 ring-white/70">
        <img
          src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=200&q=80"
          alt="Fresh salad bowl"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 sm:px-10 text-center">
        {/* Title */}
        <h2 className="text-3xl sm:text-4xl md:text-6xl lg:text-7xl font-light leading-[1.1] tracking-tight mb-4 sm:mb-6">
          Ready to Enjoy{' '}
          <span className="block sm:inline italic text-secondary">
            Great Food?
          </span>
        </h2>

        {/* Subtitle */}
        <p className="text-base sm:text-lg md:text-xl font-light leading-relaxed mb-8 sm:mb-10 md:mb-12 max-w-xl mx-auto text-neutral-600">
          Scan the QR code on your table and start ordering now
        </p>

        {/* CTA Button */}
        <Link href="/contact">
          <span className="group inline-flex items-center gap-3 cursor-pointer">
            <span className="relative inline-flex items-center gap-3 bg-secondary text-white px-8 sm:px-10 py-3.5 sm:py-4 rounded-full text-sm sm:text-base font-medium tracking-wide transition-all duration-300 hover:shadow-lg hover:shadow-accent/20 hover:-translate-y-0.5">
              Contact Us
              <svg
                className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}