'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Menu, X, MapPin, UtensilsCrossed, ChevronDown  } from 'lucide-react'
import Image from 'next/image'
import BranchLocationPicker from './BranchLocationPicker'

interface Branch {
  id: number
  name: string
  address: string
  city: string
}

interface Restaurant {
  id: number
  name: string
  address?: string
  city?: string
  cover_photo?: Record<string, string>
  logo_photo?: Record<string, string>
  photos?: { id: number; photo_url: string; purpose: string }[]
}

export default function EnterpriseNavbar({ restaurant, branches = [] }: { restaurant: Restaurant; branches?: Branch[] }) {
  const [open, setOpen] = useState(false)
  // Multi-branch: carry selected branch in Order Now links
  const [orderHref, setOrderHref] = useState('/menu')
  useEffect(() => {
    const stored = localStorage.getItem('enterprise_branch_id')
    if (stored) setOrderHref(`/menu?branch=${stored}`)
  }, [])
  
  if (!restaurant) return null
  
  // Get logo from photos array or logo_photo
  const logoUrl = restaurant.photos?.find(p => p.purpose === 'logo')?.photo_url || 
                  restaurant.logo_photo?.photo_url
  
  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'About Us', href: '/about-us' },
    { label: 'Menu', href: '/menu' },
    { label: 'Services', href: '/services' },
    { label: 'Reviews', href: '/reviews' },
    { label: 'Gallery', href: '/gallery' },
  ]

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md shadow-sm border-b border-primary/5 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-20">

          {/* Logo / Name */}
          <Link href="/" className="flex items-center gap-3 group">
            {logoUrl ? (
              <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-secondary/20 group-hover:border-secondary/50 transition-all duration-300 shadow-md group-hover:shadow-lg">
                <Image
                  src={logoUrl}
                  alt={restaurant.name}
                  fill
                  sizes="100vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-linear-to-br from-secondary to-primary flex items-center justify-center shadow-md group-hover:shadow-lg transition-all duration-300">
                <UtensilsCrossed size={22} className="text-white" />
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-bold text-primary text-lg leading-tight group-hover:text-secondary transition-colors">
                {restaurant.name}
              </span>
              {restaurant.city && (
                <span className="text-[0.6rem] font-medium uppercase tracking-widest text-primary/40">
                  {restaurant.city}
                </span>
              )}
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className="relative px-4 py-2 text-sm font-medium text-primary/60 hover:text-secondary transition-colors duration-300 group"
              >
                {link.label}
                <span className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-secondary group-hover:w-1/2 group-hover:left-0 transition-all duration-300" />
                <span className="absolute bottom-0 right-1/2 w-0 h-0.5 bg-secondary group-hover:w-1/2 group-hover:right-0 transition-all duration-300" />
              </Link>
            ))}
          </nav>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-3">
            <BranchLocationPicker branches={branches} brandName={restaurant.name} />
            <Link
              href={orderHref}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold px-6 py-2.5 rounded-full transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5"
            >
              Order Now
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2.5 rounded-xl hover:bg-primary/5 transition-all duration-300"
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <X size={24} className="text-primary" />
            ) : (
              <Menu size={24} className="text-primary" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="md:hidden bg-white/95 backdrop-blur-md border-t border-primary/5 px-4 py-6 flex flex-col gap-2">
          {navLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-primary/70 hover:text-secondary hover:bg-secondary/5 py-3 px-4 rounded-xl transition-all duration-300 flex items-center justify-between group"
            >
              {link.label}
              <ChevronDown className="w-4 h-4 -rotate-90 group-hover:rotate-0 transition-transform" />
            </Link>
          ))}
          
          <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-primary/5">
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="bg-secondary text-white text-sm font-semibold px-6 py-3 rounded-xl text-center hover:bg-secondary/90 transition-all duration-300"
            >
              Contact Us
            </Link>
            <Link
              href={orderHref}
              onClick={() => setOpen(false)}
              className="bg-primary text-white text-sm font-semibold px-6 py-3 rounded-xl text-center hover:bg-primary/90 transition-all duration-300"
            >
              Order Now
            </Link>
          </div>
          
          {restaurant.address && (
            <div className="flex items-center gap-2 text-primary/40 text-xs px-2 mt-2">
              <MapPin size={12} /> 
              <span>{restaurant.address}{restaurant.city ? `, ${restaurant.city}` : ''}</span>
            </div>
          )}
        </div>
      )}
    </header>
  )
}