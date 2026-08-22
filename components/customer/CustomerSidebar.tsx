'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ShoppingBag, LogOut, Compass, Star, ChevronRight } from 'lucide-react';
import Image from 'next/image';

const NAV = [
  { href: '/customer',             label: 'Dashboard',   icon: Compass, exact: true },
  { href: '/customer/explore',     label: 'Explore',     icon: Compass },
  { href: '/customer/orders',      label: 'My Orders',   icon: ShoppingBag },
  { href: '/customer/menu-review', label: 'Reviews',     icon: Star },
];

const COLORS = {
  primary:   '#513012',
  secondary: '#f5ede4',
  accent:    '#b8936a',
};

export default function CustomerSidebar() {
  const pathname = usePathname();
  const router   = useRouter();
  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('restaurant_id');
    localStorage.removeItem('qr_menu_auth');
    document.cookie = 'access_token=; path=/; max-age=0';
    document.cookie = 'role=; path=/; max-age=0';
    window.location.href = '/login';
  };

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside
        className="hidden md:flex flex-col w-64 shrink-0 min-h-screen sticky top-0"
        style={{ background: COLORS.secondary, borderRight: `1px solid ${COLORS.accent}30` }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-6 py-5 cursor-pointer"
          style={{ borderBottom: `1px solid ${COLORS.accent}30` }}
          onClick={() => router.push('/customer')}
        >
          <div className="relative w-9 h-9 shrink-0">
            <Image src="/mono_chrome_logo.svg" alt="Logo" fill className="object-contain" priority />
          </div>
          <span className="font-bold text-sm tracking-wide" style={{ color: COLORS.primary }}>
            FoodOrder
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : (pathname === href || pathname.startsWith(href + '/'));
            return (
              <button
                key={href}
                onClick={() => router.push(href)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left"
                style={{
                  background: active ? `${COLORS.primary}10` : 'transparent',
                  color: active ? COLORS.primary : COLORS.accent,
                }}
              >
                <Icon size={16} style={{ color: active ? COLORS.primary : COLORS.accent }} />
                {label}
                {active && <ChevronRight size={14} className="ml-auto" style={{ color: COLORS.accent }} />}
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4" style={{ borderTop: `1px solid ${COLORS.accent}30` }}>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all"
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(220,38,38,0.1)';
              (e.currentTarget as HTMLButtonElement).style.color      = '#f87171';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              (e.currentTarget as HTMLButtonElement).style.color      = COLORS.accent;
            }}
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center"
        style={{
          background:  COLORS.secondary,
          borderTop:   `1px solid ${COLORS.accent}30`,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : (pathname === href || pathname.startsWith(href + '/'));
          return (
            <button
              key={href}
              onClick={() => router.push(href)}
              className="flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors relative"
              style={{ color: active ? COLORS.primary : COLORS.accent }}
            >
              <Icon size={20} />
              {label}
              {active && (
                <span
                  className="absolute bottom-0 w-8 h-0.5 rounded-full"
                  style={{ background: COLORS.accent }}
                />
              )}
            </button>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium"
          style={{ color: COLORS.accent }}
        >
          <LogOut size={20} />
          Logout
        </button>
      </nav>
    </>
  );
}