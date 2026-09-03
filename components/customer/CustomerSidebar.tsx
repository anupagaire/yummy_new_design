'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ShoppingBag, LogOut, Compass, Star, ChevronRight, Home, Utensils,User } from 'lucide-react';
import Image from 'next/image';

const NAV = [
    { href: '/',             label: 'Home(main page)',   icon: Utensils, exact: true },

  { href: '/customer',             label: 'Dashboard',   icon: Home, exact: true },
  { href: '/customer/explore',     label: 'Explore',     icon: Compass },
  { href: '/customer/orders',      label: 'My Orders',   icon: ShoppingBag },
  { href: '/customer/menu-review', label: 'Reviews',     icon: Star },
];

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
      {/* ── Desktop Sidebar ── */}
      <aside
        className="hidden md:flex flex-col w-64 shrink-0 min-h-screen sticky top-0"
        style={{ background: '#f5ede4', borderRight: '1px solid rgba(0,0,0,0.08)' }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-6 py-5 cursor-pointer border-b border-black/10"
          onClick={() => router.push('/customer')}
        >
          <div className="relative w-9 h-9 shrink-0">
            <Image src="/mono_chrome_logo.svg" alt="Logo" fill className="object-contain" priority />
          </div>
          <span className="font-bold text-sm tracking-wide text-black">
            FoodOrder
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : (pathname === href || pathname.startsWith(href + '/'));
            return (
              <button
                key={href}
                onClick={() => router.push(href)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left group"
                style={{
                  background: active ? 'rgba(0,0,0,0.06)' : 'transparent',
                  color: active ? '#000000' : 'rgba(0,0,0,0.5)',
                }}
              >
                <Icon 
                  size={18} 
                  style={{ 
                    color: active ? '#000000' : 'rgba(0,0,0,0.4)',
                  }} 
                />
                <span className="flex-1">{label}</span>
                {active && <ChevronRight size={14} className="text-black/40" />}
                {!active && (
                  <div className="w-3.5 h-3.5 rounded-full border border-black/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                )}
              </button>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="px-3 py-3 border-t border-black/10">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-black/5">
            <div className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center">
              <User size={16} className="text-black/60" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-black truncate">Customer</p>
              <p className="text-[10px] text-black/40">Logged in</p>
            </div>
          </div>
        </div>

        {/* Logout */}
        <div className="px-3 py-4 border-t border-black/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-black/50 hover:text-black hover:bg-black/5"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* ── Mobile Bottom Navigation ── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center"
        style={{
          background: '#f5ede4',
          borderTop: '1px solid rgba(0,0,0,0.08)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : (pathname === href || pathname.startsWith(href + '/'));
          return (
            <button
              key={href}
              onClick={() => router.push(href)}
              className="flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors relative"
              style={{ color: active ? '#000000' : 'rgba(0,0,0,0.4)' }}
            >
              <Icon size={20} strokeWidth={active ? 2 : 1.5} />
              <span>{label}</span>
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-black" />
              )}
            </button>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium text-black/30 hover:text-black/60 transition-colors"
        >
          <LogOut size={20} strokeWidth={1.5} />
          <span>Logout</span>
        </button>
      </nav>
    </>
  );
}