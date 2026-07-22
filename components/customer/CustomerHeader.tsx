'use client';

import { useState } from 'react';
import { LogOut, ChevronDown, Menu } from 'lucide-react';
import { useUser } from '@/context/UserContext';
import NotificationBell from '@/components/NotificationBell';

interface CustomerHeaderProps {
  title: string;
  onMenuClick?: () => void; // kept optional in case a mobile drawer is added later
}

const COLORS = {
  primary:   '#513012',
  secondary: '#f5ede4',
  accent:    '#b8936a',
};

function getInitials(first: string, last: string, email: string) {
  if (first || last) return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
  return email[0]?.toUpperCase() ?? '?';
}

export default function CustomerHeader({ title, onMenuClick }: CustomerHeaderProps) {
  const { user, loading } = useUser();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const firstName = user?.first_name ?? '';
  const lastName  = user?.last_name  ?? '';
  const email     = user?.email      ?? '';
  const fullName  = `${firstName} ${lastName}`.trim() || email || 'Guest';
  const initials  = loading ? '…' : getInitials(firstName, lastName, email || 'U');

  // Same cleanup as CustomerSidebar's logout, kept identical so both entry
  // points behave the same way regardless of which one the user clicks.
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
    <header
      className="sticky top-0 z-50 px-3 sm:px-4 md:px-6 py-3"
      style={{ background: '#fffdf8', borderBottom: `1px solid ${COLORS.accent}30` }}
    >
      <div className="flex items-center justify-between gap-3">

        {/* LEFT */}
        <div className="flex items-center gap-3 min-w-0">
          {onMenuClick && (
            <button
              onClick={onMenuClick}
              className="md:hidden p-2 rounded-lg hover:bg-black/5 shrink-0"
            >
              <Menu className="w-6 h-6" style={{ color: COLORS.primary }} />
            </button>
          )}
          <div className="min-w-0">
            <p className="text-sm sm:text-lg md:text-xl font-bold truncate" style={{ color: COLORS.primary }}>
              {title}
            </p>
            {!loading && (
              <p className="text-xs sm:text-sm truncate" style={{ color: COLORS.accent }}>
                Welcome back, {firstName || fullName}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <NotificationBell />

          {/* Profile */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(p => !p)}
              className="flex items-center gap-2 rounded-xl p-1.5 sm:pr-3 hover:bg-black/5 transition-colors"
            >
              <div className="hidden md:block text-right max-w-[140px]">
                <p className="text-sm font-semibold truncate" style={{ color: COLORS.primary }}>{fullName}</p>
                <p className="text-xs truncate" style={{ color: COLORS.accent }}>{email}</p>
              </div>
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 border-white shadow-sm shrink-0"
                style={{ background: COLORS.primary, color: COLORS.secondary }}
              >
                {initials}
              </div>
              <ChevronDown className="hidden md:block w-4 h-4" style={{ color: COLORS.primary }} />
            </button>

            {showProfileMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
                <div
                  className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl py-2 z-50"
                  style={{ border: `1px solid ${COLORS.accent}30` }}
                >
                  <div className="px-4 py-3" style={{ borderBottom: `1px solid ${COLORS.accent}20` }}>
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                        style={{ background: COLORS.primary, color: COLORS.secondary }}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate" style={{ color: COLORS.primary }}>{fullName}</p>
                        <p className="text-xs truncate" style={{ color: COLORS.accent }}>{email}</p>
                      </div>
                    </div>
                  </div>
                  <div className="py-1 px-2">
                    <button
                      onClick={() => { setShowProfileMenu(false); handleLogout(); }}
                      className="w-full px-3 py-2.5 text-left text-sm rounded-xl hover:bg-red-50 flex items-center gap-3 text-red-600 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}