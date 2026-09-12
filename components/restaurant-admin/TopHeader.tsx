'use client';

import { Menu, LogOut, ChevronDown, User, PanelLeftClose, PanelLeft } from 'lucide-react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import NotificationBell from '@/components/NotificationBell';
import ThemeToggle from '@/components/ThemeToggle';
import BranchSwitcher from './BranchSwitcher';
interface TopHeaderProps {
  title: string;
  onMenuClick?: () => void;
  onToggleSidebar?: () => void;
  sidebarCollapsed?: boolean;
}

export default function TopHeader({ title, onMenuClick, onToggleSidebar, sidebarCollapsed }: TopHeaderProps) {
  const router = useRouter();
  const { logout, profile, currentUser, refetchProfile } = useAuth(); 
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [restaurantName, setRestaurantName] = useState<string>('Loading...');
  const [restaurantLogo, setRestaurantLogo] = useState<string | null>(null);
const [loading, setLoading] = useState(false);  useEffect(() => {
    const loadRestaurantName = async () => {
      setLoading(true);
      
      if (!profile?.restaurant) {
        setRestaurantName('No Restaurant');
        setLoading(false);
        return;
      }

      try {
        // First try the standard endpoint (works for brand owners)
        const res = await apiFetch(`/api/v1/restaurant/${profile.restaurant}/`);
        if (res.ok) {
         const restaurant = await res.json();

setRestaurantName(
  restaurant?.name || `Restaurant #${profile.restaurant}`
);

const logo = restaurant?.photos?.find(
  (p: any) => p.purpose === 'logo'
)?.photo_url;

setRestaurantLogo(logo || null);
        } else {
          // Branch users: fetch via public-branch-detail, then use brand name
          try {
            const branchRes = await apiFetch(`/api/v1/restaurant/public-branch-detail/?id=${profile.restaurant}`);
            if (branchRes.ok) {
              const branch = await branchRes.json();
              const brandName = branch.parent?.name || branch.name || `Restaurant #${profile.restaurant}`;
              setRestaurantName(brandName);
              const logo = branch.parent?.logo?.photo_url || branch.photos?.find((p: any) => p.purpose === 'logo')?.photo_url || null;
              setRestaurantLogo(logo);
            } else {
              setRestaurantName(`Restaurant #${profile.restaurant}`);
            }
          } catch {
            setRestaurantName(`Restaurant #${profile.restaurant}`);
          }
        }
      } catch {
        // Fallback: try branch detail for branch users
        try {
          const branchRes = await apiFetch(`/api/v1/restaurant/public-branch-detail/?id=${profile.restaurant}`);
          if (branchRes.ok) {
            const branch = await branchRes.json();
            const brandName = branch.parent?.name || branch.name || `Restaurant #${profile.restaurant}`;
            setRestaurantName(brandName);
            const logo = branch.parent?.logo?.photo_url || branch.photos?.find((p: any) => p.purpose === 'logo')?.photo_url || null;
            setRestaurantLogo(logo);
          } else {
            setRestaurantName(`Restaurant #${profile.restaurant}`);
          }
        } catch {
          setRestaurantName(`Restaurant #${profile.restaurant}`);
        }
      } finally {
        setLoading(false);
      }
    };

    loadRestaurantName();
  }, [profile?.restaurant]);
  // ✅ Use profile data directly
  const displayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : currentUser?.email?.split('@')[0] || 'Admin';

  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-primary/10 px-3 sm:px-4 md:px-6 py-3">
      <div className="flex items-center justify-between gap-3">

        {/* LEFT */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile hamburger */}
          {onMenuClick && (
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-lg hover:bg-primary/5 shrink-0"
            >
              <Menu className="w-6 h-6 text-primary" />
            </button>
          )}
          {/* Desktop sidebar toggle */}
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="hidden lg:flex p-2 rounded-lg hover:bg-primary/5 shrink-0"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed
                ? <PanelLeft className="w-5 h-5 text-primary" />
                : <PanelLeftClose className="w-5 h-5 text-primary" />
              }
            </button>
          )}
          <div className="min-w-0">
            <p className="text-sm sm:text-lg md:text-2xl font-bold text-primary truncate">
              {restaurantName}
            </p>
            <h1 className="text-xs sm:text-sm md:text-base text-primary truncate">
              {title}
            </h1>
          </div>
        </div>

        {/* RIGHT */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggle />
          <BranchSwitcher />
          <NotificationBell />
          
          {/* Profile */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(p => !p)}
              className="flex items-center gap-2 rounded-xl p-1.5 sm:pr-3 hover:bg-primary/5 transition-colors"
            >
              <div className="hidden md:block text-right max-w-35">
                <p className="text-sm font-semibold text-primary truncate">{displayName}</p>
                <p className="text-xs text-primary truncate">{restaurantName}</p>
              </div>
              {restaurantLogo ? (
  <div className="relative w-9 h-9 rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0">
    <Image
      src={restaurantLogo}
      alt={restaurantName}
      fill
      className="object-cover"
      sizes="36px"
    />
  </div>
) : (
  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary flex items-center justify-center text-white text-sm font-bold border-2 border-white shadow-sm shrink-0">
    {initials}
  </div>
)}
              <ChevronDown className="hidden md:block w-4 h-4 text-primary" />
            </button>

            {showProfileMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-primary/10 py-2 z-50">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      {restaurantLogo ? (
  <div className="relative w-9 h-9 rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0">
    <Image
      src={restaurantLogo}
      alt={restaurantName}
      fill
      className="object-cover"
      sizes="36px"
    />
  </div>
) : (
  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary flex items-center justify-center text-white text-sm font-bold border-2 border-white shadow-sm shrink-0">
    {initials}
  </div>
)}
                      <div className="min-w-0">
                        <p className="font-semibold text-primary truncate">{displayName}</p>
                        <p className="text-xs text-primary truncate">{profile?.email}</p>
                        <p className="text-xs text-secondary truncate mt-0.5">{restaurantName}</p>
                      </div>
                    </div>
                  </div>
                  <div className="py-1 px-2">
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        router.push('/restaurant-admin/profile');
                      }}
                      className="w-full px-3 py-2.5 text-left text-sm rounded-xl hover:bg-primary/5 flex items-center gap-3 text-primary transition-colors"
                    >
                      <User className="w-4 h-4" />
                      Go to Profile
                    </button>
                    <button
                      onClick={() => { setShowProfileMenu(false); logout(); }}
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