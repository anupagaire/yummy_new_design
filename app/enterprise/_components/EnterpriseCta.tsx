'use client'

import { motion, Variants } from 'framer-motion'
import { Ticket, CalendarCheck, Crown, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

const fadeUp: Variants = {
  hidden: {
    opacity: 0,
    y: 40,
  },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: 'easeOut',
    },
  },
};

export default function EnterpriseCta({ restaurant }: { restaurant: { name?: string; city?: string } | null }) {
  // Multi-branch: append ?branch=<id> to the menu link when a branch is selected
  const [menuHref, setMenuHref] = useState('/menu')
  useEffect(() => {
    const stored = localStorage.getItem('enterprise_branch_id')
    if (stored) setMenuHref(`/menu?branch=${stored}`)
  }, [])
  return (
    <section className="px-5 sm:px-10 lg:px-20 pb-14 lg:pb-20 pt-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          custom={0}
          className="relative rounded-3xl overflow-hidden bg-primary grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr]"
        >
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-secondary/10 rounded-full blur-3xl pointer-events-none" />

          {/* LEFT — info */}
          <div className="relative px-8 sm:px-12 py-14 lg:py-4 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 mb-5">
              <Ticket className="w-4 h-4 text-accent-500" />
              <span className="text-white/60 text-[10px] tracking-[0.4em] uppercase">Table Reservation</span>
            </div>
            <h3 className="font-secondary text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-light text-white leading-tight mb-4">
              Ready to Dine <span className="text-accent-500">With Us?</span>
            </h3>              <p className="text-white/60 text-sm sm:text-base font-light leading-relaxed max-w-md">
              Book your table and enjoy a memorable dining experience
              {restaurant?.city && (
                <>
                  {' '}in <span className="text-white font-medium">{restaurant.city}</span>
                </>
              )}
              .
            </p>
            <p className="text-white/35 text-xs tracking-wide mt-4">{restaurant?.name}</p>
          </div>

          {/* perforation divider */}
          <div className="relative hidden lg:flex flex-col items-center justify-between py-6">
            <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mt-2" />
            <div className="flex-1 border-l-2 border-dashed border-white/15" />
            <span className="w-4 h-4 rounded-full bg-[#FDF8F0] -mb-2" />
          </div>
          <div className="relative lg:hidden flex items-center px-8">
            <span className="w-3 h-3 rounded-full bg-[#FDF8F0] -ml-[38px]" />
            <div className="flex-1 border-t-2 border-dashed border-white/15" />
            <span className="w-3 h-3 rounded-full bg-[#FDF8F0] -mr-[38px]" />
          </div>

          {/* RIGHT — stub / action */}
          <div className="relative px-8 sm:px-12 py-14 flex flex-col justify-center items-start lg:items-center text-left lg:text-center gap-5">
            <CalendarCheck className="w-8 h-8 text-accent-500" />
            <p className="text-white/50 text-sm max-w-[220px]">
              Tear off and reserve — seats fill quickly on weekends.
            </p>
            <Link
              href={menuHref}
              className="group relative inline-flex items-center justify-center gap-2 px-9 py-3.5 rounded-full text-sm font-semibold text-primary bg-accent-500 transition-all duration-300 hover:scale-[1.04] hover:shadow-lg hover:shadow-accent-500/30"
            >
              <Crown className="w-4 h-4" />
              Reserve Your Table
              <ChevronRight size={16} />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
