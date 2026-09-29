'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useHydrated } from '@/hooks/useHydrated';

export default function RestaurantNavbar({
  restaurant,
  slug,
  hasAbout = false,
  hasServices = false,
  branchCount = 0,
}: {
  restaurant: any;
  slug: string;
  hasAbout?: boolean;
  hasServices?: boolean;
  branchCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { currentUser, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  // Auth is restored from localStorage after hydration; gating on this keeps
  // the hydration render identical to the server-rendered skeleton.
  const hydrated = useHydrated();
  const base = `/restaurants/${slug}`;

  // Fetch user avatar
  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchAvatar = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (!token) return;
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/user/me/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const raw = await res.json();
          const data = raw.data ?? raw;
          if (data.avatar) setUserAvatar(data.avatar);
        }
      } catch { /* ignore */ }
    };
    fetchAvatar();
  }, [isAuthenticated]);

  const handleProfileClick = () => {
    const role = currentUser?.role?.toLowerCase();
    if (role === 'super_admin') router.push('/super-admin');
    else if (role === 'customer') router.push('/customer');
    else router.push('/restaurant-admin');
  };

  const logo = restaurant.photos?.find((p: any) => p.purpose === 'logo')?.photo_url;

  const handleNavClick = (href: string) => {
    router.push(href);
    setOpen(false);
  };

  // 🔽 Desktop links
  const desktopLinks = [
    { href: base, label: 'Home' },
    ...(hasAbout ? [{ href: `${base}/about-us`, label: 'About Us' }] : []),
    { href: `${base}/menu`, label: 'Menu' },
    ...(branchCount > 0 ? [{ href: `${base}/branches`, label: 'Branches' }] : []),
    { href: `${base}/reviews`, label: 'Reviews' },
    { href: `${base}/gallery`, label: 'Gallery' },
    ...(hasServices ? [{ href: `${base}/services`, label: 'Services' }] : []),
  ];

  // 🔽 Mobile links
  const mobileLinks = [
    { href: base, label: 'Home' },
    ...(hasAbout ? [{ href: `${base}/about-us`, label: 'About Us' }] : []),
    { href: `${base}/menu`, label: 'Menu' },
    ...(branchCount > 0 ? [{ href: `${base}/branches`, label: 'Branches' }] : []),
    { href: `${base}/reviews`, label: 'Reviews' },
    { href: `${base}/gallery`, label: 'Gallery' },
    ...(hasServices ? [{ href: `${base}/services`, label: 'Services' }] : []),
    { href: `/register`, label: 'List Your Venue' },
    { href: `/login`, label: 'Login' },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-primary/10 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        
        {/* Logo + Name */}
        <Link href={base} className="flex items-center gap-3">
          {logo ? (
            <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-primary/20">
              <Image src={logo} alt={restaurant.name} fill className="object-cover" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-accent font-bold text-lg">
              {restaurant.name?.[0]}
            </div>
          )}
          <span className="font-bold text-primary text-lg hidden sm:block">
            {restaurant.name}
          </span>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-4">
          {desktopLinks.map((link) => (
            <button
              key={link.label}
              onClick={() => handleNavClick(link.href)}
              className="text-base font-bold text-primary/70 hover:text-primary transition-colors"
            >
              {link.label}
            </button>
          ))}

          {/* CTA Buttons */}
          <div className="flex items-center gap-3 ml-2">
            {!hydrated || isAuthLoading ? (
              <div className="w-9 h-9 animate-pulse rounded-full bg-gray-200" />
            ) : isAuthenticated && currentUser ? (
              <button
                onClick={handleProfileClick}
                title="Go to Dashboard"
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all overflow-hidden bg-primary text-white hover:bg-secondary"
              >
                {userAvatar ? (
                  <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'
                )}
              </button>
            ) : (
              <>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-full border-2 border-primary text-primary text-sm font-semibold hover:bg-primary hover:text-accent transition-all"
                >
                  List Your Venue
                </Link>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-full bg-primary text-white text-sm font-semibold hover:bg-secondary transition-all shadow-sm"
                >
                  Login
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile hamburger */}
        <button 
          className="md:hidden p-2 rounded-lg hover:bg-primary/5 transition-colors" 
          onClick={() => setOpen(p => !p)}
        >
          {open ? <X className="w-6 h-6 text-primary" /> : <Menu className="w-6 h-6 text-primary" />}
        </button>
      </div>        {/* Mobile menu */}
      {open && (
        <div className="md:hidden bg-white border-t border-primary/10 px-4 py-3 space-y-2">
          {hydrated && isAuthenticated && currentUser ? (
            <button
              onClick={() => { handleProfileClick(); setOpen(false); }}
              className="flex items-center gap-3 w-full py-2.5 px-3 rounded-lg hover:bg-accent/20 transition-colors"
            >
              <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold overflow-hidden bg-primary text-white">
                {userAvatar ? (
                  <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'
                )}
              </div>
              <span className="text-sm font-medium text-primary">Dashboard</span>
            </button>
          ) : (
            <>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="block py-2.5 text-sm font-medium text-primary hover:bg-accent/20 px-3 rounded-lg transition-colors"
              >
                Login
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="block py-2.5 text-sm font-medium text-primary hover:bg-accent/20 px-3 rounded-lg transition-colors"
              >
                List Your Venue
              </Link>
            </>
          )}
          {mobileLinks.map(l => (
            <button
              key={l.label}
              onClick={() => handleNavClick(l.href)}
              className="block w-full text-left py-2 text-sm font-medium text-primary hover:text-primary hover:bg-accent/20 px-3 rounded-lg transition-colors"
            >
              {l.label}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
}