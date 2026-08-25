'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Menu, X, PackageSearch } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getAllRecentOrders } from '@/lib/orderTracking';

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

export default function Navbar({ logo, links, loginBtn, registerBtn, darkBg = false }: NavbarProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchMobile, setIsSearchMobile] = useState(false);
  const [isSearchDesktop, setIsSearchDesktop] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Track Your Order" — anonymous order tracking from the main site
  const [isTrackOpen, setIsTrackOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [recentOrders, setRecentOrders] = useState<ReturnType<typeof getAllRecentOrders>>([]);
  const trackRef = useRef<HTMLDivElement>(null);
  const trackInputRef = useRef<HTMLInputElement>(null);
  const { currentUser, isAuthenticated, isLoading: isAuthLoading } = useAuth(); 
  const [scrolled, setScrolled] = useState(false);
  const [isLogoLoaded, setIsLogoLoaded] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Transparent-over-hero look only applies while un-scrolled AND the page opted into darkBg.
  const isTransparent = darkBg && !scrolled;

  // Use props or fallback
  const resolvedLogo = {
    image: logo?.image?.trim() || '/logo/horizontals.svg',
    
    alt: logo?.alt || 'Logo',
  };

  const resolvedLinks = links ?? DEFAULT_LINKS;
  const resolvedLoginBtn = loginBtn ?? { text: 'Login', url: '/login' };
  const resolvedRegisterBtn = registerBtn ?? { text: 'List Your Venue', url: '/register' };

  const closeMenu = () => setIsOpen(false);


  useEffect(() => {
    setRecentOrders(getAllRecentOrders());
  }, []);

  useEffect(() => {
    if (isTrackOpen) setRecentOrders(getAllRecentOrders());
  }, [isTrackOpen]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchDesktop(false);
        setSuggestions([]);
      }
      if (trackRef.current && !trackRef.current.contains(e.target as Node)) {
        setIsTrackOpen(false);
      }
    };
    if (isSearchDesktop || isTrackOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isSearchDesktop, isTrackOpen]);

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
    <div className={dark ? 'w-full' : 'w-80'}>
      <p className={`text-xs mb-2 font-medium tracking-wide uppercase ${dark ? 'text-accent' : 'text-secondary'}`}>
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
          className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl text-sm outline-none ${dark ? 'bg-white/10 text-white placeholder:text-white/40 border border-white/20' : 'bg-white border border-gray-200 text-gray-800 placeholder:text-gray-400'}`}
        />
        <button
          type="submit"
          disabled={!trackOrderId}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-secondary text-white hover:bg-[#c9303c] disabled:opacity-40 transition-colors"
        >
          Track
        </button>
      </form>
      <p className={`text-[11px] mt-2 ${dark ? 'text-white/40' : 'text-gray-400'}`}>
        No account needed — track any order placed via a venue&apos;s QR menu.
      </p>
      {recentOrders.length > 0 && (
        <div className={`mt-3 pt-3 border-t ${dark ? 'border-white/10' : 'border-gray-100'}`}>
          <p className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${dark ? 'text-white/50' : 'text-gray-400'}`}>
            Recent orders
          </p>
          <div className="flex flex-col gap-1">
            {recentOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => goTrackOrder(String(o.id))}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${dark ? 'text-white/80 hover:bg-white/10' : 'text-gray-700 hover:bg-accent/10'}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <PackageSearch size={14} className="shrink-0" />
                  <span className="truncate">Order #{o.id}</span>
                </span>
                {o.status && (
                  <span className={`text-[11px] font-semibold capitalize shrink-0 ${dark ? 'text-accent' : 'text-secondary'}`}>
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

  useEffect(() => {
    if ((isSearchDesktop || isSearchMobile) && inputRef.current) {
      const t = setTimeout(() => inputRef.current?.focus(), 80);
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

  // Fetch user avatar on mount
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

  const renderSearchBox = (dark = false) => (
    <div className={`relative flex items-center gap-2 rounded-xl px-3 py-2 ${dark ? 'bg-white/10 border border-white/20' : 'bg-white border border-gray-200'}`}>
      <Search size={15} className={dark ? 'text-white/60' : 'text-gray-400'} />
      <input
        ref={inputRef}
        id="site-search"
        name="q"
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search restaurants, cities..."
        autoComplete="off"
        aria-label="Search restaurants and cities"
        className={`flex-1 bg-transparent text-sm outline-none ${dark ? 'text-white placeholder:text-white/40' : 'text-gray-800 placeholder:text-gray-400'}`}
      />
      {searchQuery && (
        <button onClick={() => { setSearchQuery(''); setSuggestions([]); inputRef.current?.focus(); }} className={`text-xs ${dark ? 'text-white/40 hover:text-white/70' : 'text-gray-300 hover:text-gray-500'}`}>
          <X size={14} />
        </button>
      )}
      <button onClick={() => handleSearch()} disabled={!searchQuery.trim()} className="px-3 py-1 rounded-lg text-xs font-medium bg-secondary text-white hover:bg-[#c9303c] disabled:opacity-40 transition-colors">
        Go
      </button>
      <AnimatePresence>
        {(suggestions.length > 0 || loadingSuggestions) && searchQuery.length >= 2 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden"
          >
           {loadingSuggestions ? (
  <div className="p-2 space-y-1">
    {/* Render 4 skeleton rows */}
    {[...Array(4)].map((_, i) => (
      <div key={i} className="flex items-center gap-3 px-3 py-2.5">
        <div className={`w-4 h-4 rounded animate-pulse ${dark ? 'bg-white/20' : 'bg-gray-200'}`} />
        <div className={`flex-1 h-4 rounded animate-pulse ${dark ? 'bg-white/20' : 'bg-gray-200'}`} />
      </div>
    ))}
  </div>
) : (
              suggestions.map((name, i) => (
                <button key={i} onClick={() => handleSearch(name)} className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-accent/10 hover:text-[#1A0D06] flex items-center gap-2 transition-colors border-b border-gray-50 last:border-0">
                  <Search size={12} className="text-gray-300" />
                  {name}
                </button>
              ))
            )}
            <button onClick={() => handleSearch()} className="w-full text-left px-4 py-2.5 text-xs text-secondary font-medium hover:bg-accent/10 border-t border-gray-100 flex items-center gap-1">
              <Search size={11} /> Search all results for &ldquo;{searchQuery}&rdquo;
            </button>
          </motion.div>
        )}
      </AnimatePresence>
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
      <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">

        {/* DESKTOP */}
        <div className="hidden md:flex h-20 items-center justify-between gap-8">
          <Link href="/">
            <div className="relative h-14 w-40">
  {/* Skeleton loader */}
  {!isLogoLoaded && (
    <div className={`absolute inset-0 animate-pulse rounded-lg ${isTransparent ? 'bg-white/20' : 'bg-gray-200'}`} />
  )}
  
  {resolvedLogo.image && (
    <Image
  src={resolvedLogo.image}
  alt={resolvedLogo.alt}
  fill
  sizes="160px"
  loading="eager"
  priority
  className={`object-contain object-left transition-opacity duration-500 ${
    isLogoLoaded ? "opacity-100" : "opacity-0"
  }`}
  onLoad={() => setIsLogoLoaded(true)}
/>
  )}
</div>
          </Link>

          <div className={`flex items-center gap-8 text-lg font-bold ${isTransparent ? 'text-white' : 'text-[#1A0D06]/80'}`}>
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

          <div className="flex items-center gap-3">
            <div className="relative" ref={searchRef}>
              <button
                onClick={() => { setIsSearchDesktop(!isSearchDesktop); setSearchQuery(''); setSuggestions([]); }}
                className={`flex items-center gap-6 px-4 py-2 rounded-full border transition text-sm font-medium ${
                  isSearchDesktop
                    ? 'bg-secondary border-secondary text-white'
                    : isTransparent
                      ? 'border-[#F2E8D5]/40 text-[#F2E8D5] hover:bg-[#F2E8D5]/10'
                      : 'border-[#1A0D06]/15 text-[#1A0D06] hover:bg-accent/10'
                }`}
              >
                <Search size={15} /><span>Search</span>
              </button>
              <AnimatePresence>
                {isSearchDesktop && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 top-[calc(100%+10px)] w-105 bg-[#1A0D06]/95 border border-[#F2E8D5]/10 rounded-2xl p-4 shadow-2xl"
                  >
                    <p className="text-xs mb-2 font-medium tracking-wide text-accent uppercase">Search venues</p>
                    {renderSearchBox(true)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Track Your Order — anonymous order lookup.
                Only shown when this browser has ordered via a QR menu
                (recent orders persisted in localStorage). */}
            {recentOrders.length > 0 && (
            <div className="relative" ref={trackRef}>
              <button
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
              <AnimatePresence>
                {isTrackOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 top-[calc(100%+10px)] w-80 bg-white border border-gray-100 rounded-2xl p-4 shadow-2xl"
                  >
                    {renderTrackDropdown()}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            )}           {isAuthLoading ? (
  // Skeleton for Auth State
  <div className="flex items-center gap-3">
    <div className={`w-9 h-9 animate-pulse rounded-full ${isTransparent ? 'bg-white/20' : 'bg-gray-200'}`} />
  </div>
) : isAuthenticated && currentUser ? (
              <button
  onClick={handleProfileClick}
  title="Go to Dashboard"
  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all overflow-hidden ${
    isTransparent 
      ? 'bg-secondary text-white hover:bg-primary' 
      : 'bg-secondary text-white hover:bg-primary'
  }`}>
  {userAvatar ? (
    <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
  ) : (
    currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'
  )}
</button>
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
          <Link href="/">
            <div className="relative h-12 w-28">
              {resolvedLogo.image && (
                <Image
                  src={resolvedLogo.image}
                  alt={resolvedLogo.alt}
                  fill
                  sizes="112px"
                  className={`object-contain object-left ${isTransparent  }`}
                />
              )}
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
  onClick={() => {
    setIsSearchMobile(!isSearchMobile);
    if (isOpen) setIsOpen(false);
    setSearchQuery('');
    setSuggestions([]);
  }}
  className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition ${
    isTransparent 
      ? 'border-[#F2E8D5]/40 text-[#F2E8D5] hover:bg-[#F2E8D5]/10' 
      : 'border-primary/20 text-primary hover:bg-primary/5'
  }`}
>
  <Search size={16} />
  <span>Search</span>
</button>            {isAuthenticated && currentUser && (
              <button
  onClick={handleProfileClick}
  title="Go to Dashboard"
  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all overflow-hidden ${
    isTransparent 
      ? 'bg-secondary text-white hover:bg-primary' 
      : 'bg-secondary text-white hover:bg-primary'
  }`}>
  {userAvatar ? (
    <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" />
  ) : (
    currentUser.name?.charAt(0)?.toUpperCase() || currentUser.email?.charAt(0)?.toUpperCase() || 'U'
  )}
</button>
            )}

            <button
              onClick={() => {
                setIsOpen(!isOpen);
                if (isSearchMobile) setIsSearchMobile(false);
              }}
              className={`flex items-center justify-center w-9 h-9 rounded-full transition ${
                isTransparent ? 'text-[#F2E8D5] hover:bg-[#F2E8D5]/10' : 'text-[#1A0D06] hover:bg-accent/10'
              }`}
            >
              {isOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isSearchMobile && (
            <motion.div
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="md:hidden overflow-visible border-t border-[#1A0D06]/10 px-4 py-4 bg-[#1A0D06]"
            >
              {renderSearchBox(true)}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="md:hidden border-t border-[#1A0D06]/10 px-4 py-6 bg-white max-h-[calc(100vh-4rem)] overflow-y-auto"
            >
              <div className="flex flex-col gap-5 text-base">
                {resolvedLinks.map((link) => (
                  <Link key={link.url} href={link.url} onClick={closeMenu} className="text-[#1A0D06] hover:text-secondary transition font-medium">
                    {link.name}
                  </Link>
                ))}

                {/* Track Your Order — anonymous order lookup (mobile).
                    Only shown when this browser has ordered via a QR menu
                    (recent orders persisted in localStorage). */}
                {recentOrders.length > 0 && (
                <div className="pt-4 border-t border-[#1A0D06]/10">
                  <p className="text-xs font-semibold uppercase tracking-wider text-secondary mb-2 flex items-center gap-1.5">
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
                      {recentOrders.map((o) => (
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
                  {!isAuthenticated && (
                    <>
                      <Link
                        href={resolvedLoginBtn.url}
                        onClick={closeMenu}
                        className="block w-full text-center px-5 py-3 rounded-full border border-[#1A0D06]/15 text-[#1A0D06] font-medium hover:bg-accent/10 transition"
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
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
}