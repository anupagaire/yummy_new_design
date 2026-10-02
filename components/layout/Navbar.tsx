'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Menu, X, PackageSearch,  LogOut,  LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useHydrated } from '@/hooks/useHydrated';
import {
  getTodayRecentOrders,
  refreshTrackedOrderStatuses,
  getAllRecentOrders,
  type TrackedOrder,
} from '@/lib/orderTracking';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface NavLink { name: string; url: string; }
interface NavButton { text: string; url: string; }
interface SiteLogo { image: string; alt: string; }
interface NavbarProps {
  logo?: SiteLogo;
  links?: NavLink[];
  loginBtn?: NavButton;
  registerBtn?: NavButton;
  darkBg?: boolean;
}

const DEFAULT_LINKS: NavLink[] = [
  { name: 'Home', url: '/' },
  { name: 'About Us', url: '/about' },
  { name: 'Venues', url: '/restaurants' },
  { name: 'Pricing', url: '/pricing' },
  { name: 'Contact', url: '/contact' },
];

/**
 * The navbar's dropdowns used to be `AnimatePresence` + `motion.div`. Because the
 * navbar is mounted in the root layout, that pulled framer-motion (~170 KB) into
 * *every* route's initial bundle — so the first interaction on any page (typing
 * the login email, tapping a sidebar link) waited on parsing and hydrating it.
 * The animations here are 180–250 ms fades/slides, which CSS does for free, so
 * the panels now stay mounted and toggle classes instead.
 *
 * While closed the panel is `invisible`, which also takes it out of the tab
 * order and the accessibility tree, plus `pointer-events-none` so it can never
 * swallow a click meant for the page behind it.
 */
function Panel({
  open,
  duration = 180,
  closedTransform = 'translate-y-2 scale-[0.97]',
  className = '',
  children,
  style,
  ref,
  ...rest
}: React.ComponentPropsWithRef<'div'> & {
  open: boolean;
  /** Milliseconds — mirrors the `transition={{ duration }}` it replaced. */
  duration?: number;
  /** The closed-state transform, so a panel keeps its own slide direction. */
  closedTransform?: string;
}) {
  return (
    <div
      ref={ref}
      {...rest}
      className={`${className} transition-all ease-out ${
        open
          ? 'visible translate-y-0 scale-100 opacity-100'
          : `invisible pointer-events-none opacity-0 ${closedTransform}`
      }`}
      style={{ ...style, transitionDuration: `${duration}ms` }}
    >
      {children}
    </div>
  );
}

export default function Navbar({ logo, links, loginBtn, registerBtn, darkBg }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchMobile, setIsSearchMobile] = useState(false);
  const [isSearchDesktop, setIsSearchDesktop] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The mobile copy of the search box; both panels now stay mounted (see `Panel`).
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const [isTrackOpen, setIsTrackOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [recentOrders, setRecentOrders] = useState<TrackedOrder[]>([]);
  const trackRef = useRef<HTMLDivElement>(null);
  const trackInputRef = useRef<HTMLInputElement>(null);
  const { currentUser, isAuthenticated, isLoading: isAuthLoading, logout } = useAuth(); 
  const [scrolled, setScrolled] = useState(false);
  // Auth lives in localStorage, so it is only known after hydration. Rendering
  // the logged-in controls on the hydration pass would mismatch the skeleton
  // the server streamed into the Suspense boundary (see useHydrated).
  const hydrated = useHydrated();
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
const mobileMenuRef = useRef<HTMLDivElement>(null);
  // Triggers, so a popover dismissed with Escape hands focus back to the
  // control that opened it instead of dropping the keyboard user on <body>.
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const mobileSearchBtnRef = useRef<HTMLButtonElement>(null);
  const trackBtnRef = useRef<HTMLButtonElement>(null);
  const userMenuBtnRef = useRef<HTMLButtonElement>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement>(null);
  // Passive + rAF-coalesced: a bare scroll listener ran on every scroll event
  // (dozens per frame during a flick) and `setScrolled` re-renders the whole
  // navbar. One update per animation frame keeps the main thread free for the
  // interaction being measured at the same time.
  useEffect(() => {
    let frame: number | null = null;
    const handleScroll = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        setScrolled(window.scrollY > 50);
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);

  // The home page uses a transparent navbar over the hero. This used to be
  // passed in by ClientLayout, but the navbar is now streamed in as a prop, so
  // it derives the default from the pathname itself.
  const isTransparent = (darkBg ?? pathname === '/') && !scrolled;

  const resolvedLogo = {
    image: logo?.image?.trim() || '/logo/horizontals.svg',
    // Brand-correct fallback: the logo alt is read by search engines, so it must
    // not fall back to a generic "Logo" or a stale brand name.
    alt: logo?.alt?.trim() || 'Yummy Nepal',
  };

  const resolvedLinks = (links && links.length > 0) ? links : DEFAULT_LINKS;
  const resolvedLoginBtn = loginBtn ?? { text: 'Login', url: '/login' };
  const resolvedRegisterBtn = registerBtn ?? { text: 'List Your Venue', url: '/register' };

  const closeMenu = () => setIsOpen(false);

  // Only today's orders, with their *live* status (localStorage only holds the
  // status from checkout time, which made the list look permanently "pending").
  const loadRecentOrders = useCallback(async () => {
    const today = getTodayRecentOrders();
    setRecentOrders(today);
    if (today.length === 0) return;
    const fresh = await refreshTrackedOrderStatuses(today);
    setRecentOrders(fresh);
  }, []);

  useEffect(() => {
    loadRecentOrders();
  }, [loadRecentOrders]);

  useEffect(() => {
    if (isTrackOpen) loadRecentOrders();
  }, [isTrackOpen, loadRecentOrders]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      // Existing refs (अरू हरू जस्तै)
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchDesktop(false);
        setSuggestions([]);
      }
      if (trackRef.current && !trackRef.current.contains(e.target as Node)) {
        setIsTrackOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }

      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isSearchDesktop || isTrackOpen || showUserMenu || isOpen) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [isSearchDesktop, isTrackOpen, showUserMenu, isOpen]);

  // Escape closes whichever of the navbar's popovers is open and restores focus
  // to its trigger. (Outside-click already handles the pointer path.)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isSearchDesktop) { setIsSearchDesktop(false); setSuggestions([]); searchBtnRef.current?.focus(); return; }
      if (isSearchMobile) { setIsSearchMobile(false); mobileSearchBtnRef.current?.focus(); return; }
      if (isTrackOpen) { setIsTrackOpen(false); trackBtnRef.current?.focus(); return; }
      if (showUserMenu) { setShowUserMenu(false); userMenuBtnRef.current?.focus(); return; }
      if (isOpen) { setIsOpen(false); mobileMenuBtnRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isSearchDesktop, isSearchMobile, isTrackOpen, showUserMenu, isOpen]);
  useEffect(() => {
    if (isTrackOpen && trackInputRef.current) {
      const t = setTimeout(() => trackInputRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [isTrackOpen]);

  const goTrackOrder = (rawId?: string) => {
    const value = (rawId ?? trackOrderId).trim();
    if (!value || !/^\d+$/.test(value)) return;
    setIsTrackOpen(false);
    setTrackOrderId('');
    if (isOpen) setIsOpen(false);
    if (isSearchDesktop) setIsSearchDesktop(false);
    if (isSearchMobile) setIsSearchMobile(false);
    // Look up tracking token from localStorage recent orders
    const orderId = Number(value);
    const recent = getAllRecentOrders();
    const match = recent.find((o) => o.id === orderId);
    const tokenParam = match?.tracking_token ? `?token=${match.tracking_token}` : '';
    router.push(`/track-order/${value}${tokenParam}`);
  };

  const renderTrackDropdown = (dark = false) => (
    <div className={dark ? 'w-full' : 'w-72 sm:w-80'}>
      <p className={`text-[10px] sm:text-xs mb-2 font-medium tracking-wide uppercase ${dark ? 'text-accent' : 'text-secondary'}`}>
        Track Your Order
      </p>
      <form
        onSubmit={(e) => { e.preventDefault(); goTrackOrder(); }}
        className="flex items-center gap-2"
      >
        <input
          ref={trackInputRef}
          id="track-order-number"
          name="order_number"
          type="text"
          inputMode="numeric"
          pattern="\d*"
          value={trackOrderId}
          onChange={(e) => setTrackOrderId(e.target.value.replace(/\D/g, ''))}
          placeholder="Enter order number"
          autoComplete="off"
          aria-label="Enter order number"
          className={`flex-1 min-w-0 px-3 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none ${
            dark 
              ? 'bg-white/10 text-white placeholder:text-white/40 border border-white/20' 
              : 'bg-white border border-gray-200 text-gray-800 placeholder:text-gray-400'
          }`}
        />
        <button
          type="submit"
          disabled={!trackOrderId}
          className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-secondary text-white hover:bg-[#c9303c] disabled:opacity-40 transition-colors"
        >
          Track
        </button>
      </form>
      <p className={`text-[10px] sm:text-[11px] mt-2 ${dark ? 'text-white/40' : 'text-gray-400'}`}>
        No account needed — track any order placed via a venue&apos;s QR menu.
      </p>
      {recentOrders.length > 0 && (
        <div className={`mt-3 pt-3 border-t ${dark ? 'border-white/10' : 'border-gray-100'}`}>
          <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${dark ? 'text-white/50' : 'text-gray-400'}`}>
            Today&apos;s orders
          </p>
          <div className="flex flex-col gap-1">
            {recentOrders.slice(0, 5).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => goTrackOrder(String(o.id))}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm transition-colors ${
                  dark ? 'text-white/80 hover:bg-white/10' : 'text-gray-700 hover:bg-accent/10'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <PackageSearch size={14} className="shrink-0" />
                  <span className="truncate">Order #{o.id}</span>
                </span>
                {o.status && (
                  <span className={`text-[10px] sm:text-[11px] font-semibold capitalize shrink-0 ${dark ? 'text-accent' : 'text-secondary'}`}>
                    {o.status}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // Desktop and mobile search inputs are both in the DOM now, so each needs its
  // own ref — a single shared one would resolve to whichever comes last in the
  // document (the hidden mobile copy) and focus nothing on desktop.
  useEffect(() => {
    const target = isSearchMobile ? mobileInputRef.current : inputRef.current;
    if ((isSearchDesktop || isSearchMobile) && target) {
      const t = setTimeout(() => target.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [isSearchDesktop, isSearchMobile]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!searchQuery.trim() || searchQuery.length < 2) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(
          `${BASE_URL}/api/v1/restaurant/?status=true&search=${encodeURIComponent(searchQuery)}&page_size=6`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions((data.results ?? []).map((r: { name: string }) => r.name));
      } catch { setSuggestions([]); }
      finally { setLoadingSuggestions(false); }
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchAvatar = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (!token) return;
        const res = await fetch(`${BASE_URL}/api/v1/user/me/`, {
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
    if (role === "super_admin") {
      router.push("/super-admin");
    } else if (role === "customer") {
      router.push("/customer");
    } else {
      router.push("/restaurant-admin");
    }
    setShowUserMenu(false);
  };

  const handleLogout = async () => {
    await logout();
    setShowUserMenu(false);
    router.push('/');
  };

  const handleSearch = (query?: string) => {
    const q = (query ?? searchQuery).trim();
    if (!q) return;
    setIsSearchDesktop(false);
    setIsSearchMobile(false);
    setSuggestions([]);
    setSearchQuery('');
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch();
  };

  const renderSearchBox = (
    dark = false,
    { ref = inputRef, inputId = 'site-search' }: {
      ref?: React.RefObject<HTMLInputElement | null>;
      inputId?: string;
    } = {},
  ) => (
    <div className={`relative flex items-center gap-2 rounded-xl px-3 py-2 ${
      dark ? 'bg-white/10 border border-white/20' : 'bg-white border border-gray-200'
    }`}>
      <Search size={15} className={dark ? 'text-white/60' : 'text-gray-400'} />
      <input
        ref={ref}
        id={inputId}
        name="q"
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search restaurants, cities..."
        autoComplete="off"
        aria-label="Search restaurants and cities"
        className={`flex-1 bg-transparent text-sm outline-none ${
          dark ? 'text-white placeholder:text-white/40' : 'text-gray-800 placeholder:text-gray-400'
        }`}
      />
      {searchQuery && (
        <button onClick={() => { setSearchQuery(''); setSuggestions([]); ref.current?.focus(); }} 
          className={`text-xs ${dark ? 'text-white/40 hover:text-white/70' : 'text-gray-300 hover:text-gray-500'}`}>
          <X size={14} />
        </button>
      )}
      <button onClick={() => handleSearch()} disabled={!searchQuery.trim()} 
        className="px-3 py-1 rounded-lg text-xs font-medium bg-secondary text-white hover:bg-[#c9303c] disabled:opacity-40 transition-colors">
        Go
      </button>
      {(suggestions.length > 0 || loadingSuggestions) && searchQuery.length >= 2 && (
          <div
            className="animate-in fade-in slide-in-from-top-1 duration-150 absolute top-full left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden"
          >
            {loadingSuggestions ? (
              <div className="p-2 space-y-1">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                    <div className={`w-4 h-4 rounded animate-pulse ${dark ? 'bg-white/20' : 'bg-gray-200'}`} />
                    <div className={`flex-1 h-4 rounded animate-pulse ${dark ? 'bg-white/20' : 'bg-gray-200'}`} />
                  </div>
                ))}
              </div>
            ) : (
              suggestions.map((name, i) => (
                <button key={i} onClick={() => handleSearch(name)} 
                  className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-accent/10 hover:text-[#1A0D06] flex items-center gap-2 transition-colors border-b border-gray-50 last:border-0">
                  <Search size={12} className="text-gray-300" />
                  {name}
                </button>
              ))
            )}
            <button onClick={() => handleSearch()} 
              className="w-full text-left px-4 py-2.5 text-xs text-secondary font-medium hover:bg-accent/10 border-t border-gray-100 flex items-center gap-1">
              <Search size={11} /> Search all results for &ldquo;{searchQuery}&rdquo;
            </button>
          </div>
        )}
    </div>
  );

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isTransparent
          ? 'bg-transparent'
          : 'bg-white/95 backdrop-blur-sm shadow-md'
      }`}
    >
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* DESKTOP */}
        <div className="hidden md:flex h-20 items-center justify-between gap-6 lg:gap-8">
          <Link href="/" className="shrink-0">
            {/* Rendered visible immediately (no opacity gate): the above-the-fold
                logo is a common LCP element, and hiding it behind onLoad held up
                the paint until the image finished decoding. */}
            <div className="relative h-14 w-36 lg:w-40">
              {resolvedLogo.image && (
                <Image
                  src={resolvedLogo.image}
                  alt={resolvedLogo.alt}
                  fill
                  sizes="160px"
                  loading="eager"
                  priority
                  className="object-contain object-left"
                />
              )}
            </div>
          </Link>

          <div className={`flex items-center gap-6 lg:gap-8 text-sm lg:text-base font-bold ${
            isTransparent ? 'text-white' : 'text-[#1A0D06]/80'
          }`}>
            {resolvedLinks.map((link) => (
              <Link
                key={link.url}
                href={link.url}
                className="hover:text-accent transition-colors whitespace-nowrap"
              >
                {link.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2 lg:gap-3">
            <div className="relative" ref={searchRef}>
              <button
                ref={searchBtnRef}
                type="button"
                aria-expanded={isSearchDesktop}
                aria-controls="desktop-search-panel"
                onClick={() => { setIsSearchDesktop(!isSearchDesktop); setSearchQuery(''); setSuggestions([]); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border transition text-sm font-medium ${
                  isSearchDesktop
                    ? 'bg-secondary border-secondary text-white'
                    : isTransparent
                      ? 'border-[#F2E8D5]/40 text-[#F2E8D5] hover:bg-[#F2E8D5]/10'
                      : 'border-[#1A0D06]/15 text-[#1A0D06] hover:bg-accent/10'
                }`}
              >
                <Search size={15} /><span>Search</span>
              </button>
              <Panel
                open={isSearchDesktop}
                id="desktop-search-panel"
                className="absolute right-0 top-[calc(100%+10px)] w-[340px] origin-top-right bg-ink-warm/95 border border-parchment/10 rounded-2xl p-4 shadow-2xl"
              >
                <p className="text-xs mb-2 font-medium tracking-wide text-accent uppercase">Search venues</p>
                {renderSearchBox(true)}
              </Panel>
            </div>

            {recentOrders.length > 0 && (
              <div className="relative" ref={trackRef}>
                <button
                  ref={trackBtnRef}
                  type="button"
                  aria-expanded={isTrackOpen}
                  aria-controls="desktop-track-panel"
                  onClick={() => { setIsTrackOpen(!isTrackOpen); if (isSearchDesktop) setIsSearchDesktop(false); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full border transition text-sm font-medium whitespace-nowrap ${
                    isTrackOpen
                      ? 'bg-secondary border-secondary text-white'
                      : isTransparent
                        ? 'border-[#F2E8D5]/40 text-[#F2E8D5] hover:bg-[#F2E8D5]/10'
                        : 'border-[#1A0D06]/15 text-[#1A0D06] hover:bg-accent/10'
                  }`}
                >
                  <PackageSearch size={15} /><span>Track Order</span>
                </button>
                <Panel
                  open={isTrackOpen}
                  id="desktop-track-panel"
                  className="absolute right-0 top-[calc(100%+10px)] origin-top-right bg-white border border-gray-100 rounded-2xl p-4 shadow-2xl"
                  style={{ width: '320px' }}
                >
                  {renderTrackDropdown()}
                </Panel>
              </div>
            )}

            {!hydrated || isAuthLoading ? (
              <div className={`w-9 h-9 animate-pulse rounded-full ${isTransparent ? 'bg-white/20' : 'bg-gray-200'}`} />
            ) : isAuthenticated && currentUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userMenuBtnRef}
                  type="button"
                  aria-expanded={showUserMenu}
                  aria-haspopup="menu"
                  aria-controls="user-menu-panel"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all overflow-hidden ring-2 ring-offset-2 ${
                    isTransparent ? 'ring-white/30 ring-offset-transparent' : 'ring-secondary/20'
                  }`}
                >
                  {userAvatar ? (
                    <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className={`w-full h-full flex items-center justify-center ${
                      isTransparent ? 'bg-secondary text-white' : 'bg-secondary text-white'
                    }`}>
                      {currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                </button>
                <Panel
                  open={showUserMenu}
                  id="user-menu-panel"
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-56 origin-top-right bg-white border border-gray-100 rounded-2xl shadow-2xl overflow-hidden"
                >
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-gray-800 truncate">
                          {currentUser.name || 'User'}
                        </p>
                        <p className="text-xs text-gray-500 truncate">{currentUser.email}</p>
                      </div>
                      <div className="p-1">
                        <button
                          role="menuitem"
                          onClick={handleProfileClick}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-700 hover:bg-accent/10 transition-colors"
                        >
                          <LayoutDashboard size={16} />
                          Dashboard
                        </button>
                        <button
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <LogOut size={16} />
                          Logout
                        </button>
                      </div>
                </Panel>
              </div>
            ) : (
              <>
                <Link
                  href={resolvedLoginBtn.url}
                  className={`whitespace-nowrap px-4 py-2 rounded-full border text-sm font-medium transition ${
                    isTransparent ? 'border-[#F2E8D5]/40 text-[#F2E8D5] hover:bg-[#F2E8D5]/10' : 'border-[#1A0D06]/15 text-[#1A0D06] hover:bg-accent/10'
                  }`}
                >
                  {resolvedLoginBtn.text}
                </Link>
                <Link
                  href={resolvedRegisterBtn.url}
                  className="whitespace-nowrap px-5 py-2 rounded-full bg-secondary hover:bg-[#c9303c] text-white text-sm font-medium transition-colors"
                >
                  {resolvedRegisterBtn.text}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* MOBILE */}
        <div className="md:hidden h-16 flex items-center justify-between">
          <Link href="/" className="shrink-0">
            <div className="relative h-12 w-28">
              {resolvedLogo.image && (
                <Image
                  src={resolvedLogo.image}
                  alt={resolvedLogo.alt}
                  fill
                  sizes="112px"
                  loading="eager"
                  priority
                  className={`object-contain object-left ${isTransparent ? '' : ''}`}
                />
              )}
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setIsSearchMobile(!isSearchMobile);
                if (isOpen) setIsOpen(false);
                if (isTrackOpen) setIsTrackOpen(false);
                setSearchQuery('');
                setSuggestions([]);
              }}
            ref={mobileSearchBtnRef}
            type="button"
            aria-expanded={isSearchMobile}
            aria-controls="mobile-search-panel"
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 text-xs font-bold shadow-md transition-all duration-200 ${
  isSearchMobile
    ? 'bg-secondary border-secondary text-white shadow-secondary/30'
    : isTransparent 
      ? 'border-[#F2E8D5]/50 text-[#F2E8D5] hover:bg-[#F2E8D5]/20' 
      : 'bg-ink-warm text-white border-transparent hover:scale-105'
}`}
            >
              <Search size={15} />
              <span>Search</span>
            </button>

            {hydrated && isAuthenticated && currentUser && (
              <button
                onClick={handleProfileClick}
                title="Go to Dashboard"
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all overflow-hidden"
              >
                {userAvatar ? (
                  <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className={`w-full h-full flex items-center justify-center ${
                    isTransparent ? 'bg-secondary text-white' : 'bg-secondary text-white'
                  }`}>
                    {currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
              </button>
            )}

            <button
              onClick={() => {
                setIsOpen(!isOpen);
                if (isSearchMobile) setIsSearchMobile(false);
                if (isTrackOpen) setIsTrackOpen(false);
              }}
              ref={mobileMenuBtnRef}
              type="button"
              aria-expanded={isOpen}
              aria-controls="mobile-menu-panel"
              className={`flex items-center justify-center w-9 h-9 rounded-full transition ${
                isTransparent ? 'text-[#F2E8D5] hover:bg-[#F2E8D5]/10' : 'text-[#1A0D06] hover:bg-accent/10'
              }`}
            >
              {isOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* framer-motion animated `height: 0 → auto` here; a 0fr→1fr CSS grid
            row does the same without measuring anything, so this panel needs no
            JS either. */}
        <div
          id="mobile-search-panel"
          className={`md:hidden grid overflow-hidden transition-all duration-[250ms] ease-out ${
            isSearchMobile
              ? 'grid-rows-[1fr] opacity-100'
              : 'invisible grid-rows-[0fr] pointer-events-none opacity-0'
          }`}
        >
          <div className="min-h-0 border-t border-[#1A0D06]/10 px-4 py-4 bg-ink-warm">
            {renderSearchBox(true, { ref: mobileInputRef, inputId: 'site-search-mobile' })}
          </div>
        </div>

      <Panel
        open={isOpen}
        ref={mobileMenuRef}
        duration={250}
        closedTransform="-translate-y-2.5 scale-[0.98]"
        id="mobile-menu-panel"
        className="md:hidden absolute inset-x-4 top-full mt-2 rounded-3xl overflow-hidden bg-ink-warm border border-white/10 shadow-2xl max-h-[calc(100vh-80px)] overflow-y-auto"
      >
      <div className="flex flex-col gap-4 p-6 text-base">
        {/* Links */}
        {resolvedLinks.map((link) => (
          <Link 
            key={link.url} 
            href={link.url} 
            onClick={closeMenu} 
            className="text-white/90 hover:text-accent hover:bg-white/5 px-4 py-2 rounded-xl transition font-medium"
          >
            {link.name}
          </Link>
        ))}
        
                {/* Track Your Order - Mobile */}
                {recentOrders.length > 0 && (
                  <div className="pt-4 border-t border-[#1A0D06]/10">
                    <p className="text-xs font-semibold uppercase tracking-wider text-secondary mb-3 flex items-center gap-1.5">
                      <PackageSearch size={14} /> Track Your Order
                    </p>
                    <form
                      onSubmit={(e) => { e.preventDefault(); goTrackOrder(); }}
                      className="flex items-center gap-2"
                    >
                      <input
                        id="track-order-number-mobile"
                        name="order_number"
                        type="text"
                        inputMode="numeric"
                        pattern="\d*"
                        value={trackOrderId}
                        onChange={(e) => setTrackOrderId(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter order number"
                        autoComplete="off"
                        aria-label="Enter order number"
                        className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-sm border border-[#1A0D06]/15 text-[#1A0D06] placeholder:text-gray-400 outline-none focus:border-secondary transition-colors"
                      />
                      <button
                        type="submit"
                        disabled={!trackOrderId}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-secondary text-white hover:bg-[#c9303c] disabled:opacity-40 transition-colors"
                      >
                        Track
                      </button>
                    </form>
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Recent orders</p>
                      <div className="flex flex-col gap-1">
                        {recentOrders.slice(0, 5).map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => goTrackOrder(String(o.id))}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-accent/10 transition-colors text-left"
                          >
                            <span className="min-w-0">Order #{o.id}</span>
                            {o.status && (
                              <span className="text-[11px] font-semibold capitalize text-secondary shrink-0">{o.status}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-[#1A0D06]/10 flex flex-col gap-3">
                  {/* Auth is read from localStorage, so the server and the first
                      client render must both stay blank until hydration — the
                      desktop controls use the same guard. Rendering the guest
                      CTAs here instead mismatched the logged-in branch React
                      produced on hydration. */}
                  {!hydrated || isAuthLoading ? null : !isAuthenticated ? (
                    <>
                      <Link
                        href={resolvedLoginBtn.url}
                        onClick={closeMenu}
                        className="block w-full text-center px-5 py-3 rounded-full border border-white text-white font-medium hover:bg-accent/10 transition"
                      >
                        {resolvedLoginBtn.text}
                      </Link>
                      <Link
                        href={resolvedRegisterBtn.url}
                        onClick={closeMenu}
                        className="block w-full text-center px-5 py-3 rounded-full text-white font-medium bg-secondary hover:bg-[#c9303c] transition"
                      >
                        {resolvedRegisterBtn.text}
                      </Link>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => { handleProfileClick(); closeMenu(); }}
                        className="block w-full text-center px-5 py-3 rounded-full border border-[#1A0D06]/15 text-[#1A0D06] font-medium hover:bg-accent/10 transition"
                      >
                        Dashboard
                      </button>
                      <button
                        onClick={() => { handleLogout(); closeMenu(); }}
                        className="block w-full text-center px-5 py-3 rounded-full border border-red-200 text-red-600 font-medium hover:bg-red-50 transition"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
        </Panel>
      </div>
    </nav>
  );
}