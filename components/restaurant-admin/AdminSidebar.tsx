'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
  UserCheck,
  Store, 
  Settings, 
  LogOut, 
  X,
  Menu as MenuIcon,
  QrCode,
  Camera,
  History,
  Globe,
  Star,
  FileText,
  Utensils,
  Award,
  Sparkles,
  Crown,
  Building2,
  Bell,
  LifeBuoy,
  ShieldCheck,
  Printer,
  Cctv,
  Banknote,
  Percent,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useState, useEffect, useCallback } from 'react';

interface MenuItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permissionKey: null | 'viewOrders' | 'manageStaff' | 'menuSettings' | 'globalSettings' | 'operationsSettings';
  exact?: boolean;
  premium?: boolean;
  /** When true, only the brand owner (user on the brand row) sees this item.
   *  Branch managers and staff never see brand-only pages. */
  brandOnly?: boolean;
  /** Subscription plan feature key — if set, the Pro tag shows when
   *  the user's current plan doesn't include this feature. */
  featureKey?: string;
  /** Badge key for pending count display */
  badgeKey?: string;
}

/**
 * Roles the admin sidebar belongs to. Anyone else must not be here at all —
 * `middleware.ts` keeps the operational roles out, and the filter below fails
 * closed for anything unexpected.
 */
const ADMIN_FAMILY_ROLES = ['owner', 'admin', 'super_admin', 'branch_manager'];

const menuItems: MenuItem[] = [
  { 
    title: 'Dashboard', 
    href: '/restaurant-admin', 
    icon: LayoutDashboard,
    permissionKey: null,
    exact: true,
  },
   { 
    title: 'Analytics', 
    href: '/restaurant-admin/analytics', 
    icon: Award,
      permissionKey: null,

    
  },
  { 
    title: 'Orders', 
    href: '/restaurant-admin/orders', 
    icon: Store,
    permissionKey: null,
    badgeKey: 'orders',
  },
  { 
    title: 'Hero Slider', 
    href: '/restaurant-admin/heroslider', 
    icon: Camera,
    permissionKey: null,
    premium: true,
    brandOnly: true,
    featureKey: 'hero_slider',
  },
  { 
    title: 'Menu Management', 
    href: '/restaurant-admin/menu', 
    icon: MenuIcon,
    permissionKey: null,
    brandOnly: true,
  },
  { 
    title: 'QR Codes', 
    href: '/restaurant-admin/menu/qr', 
    icon: QrCode,
    permissionKey: 'menuSettings',
  },
  { 
    title: 'Branches', 
    href: '/restaurant-admin/branches', 
    icon: Building2,
    permissionKey: 'globalSettings',
    brandOnly: true,
    featureKey: 'max_branches',
  },  { 
    title: 'Staff Management', 
    href: '/restaurant-admin/staffs', 
    icon: Users, 
    permissionKey: 'manageStaff',
    // Not brandOnly — branch managers can manage staff for their branch
  },
  { 
    title: 'Attendance', 
    href: '/restaurant-admin/attendance', 
    icon: UserCheck, 
    permissionKey: 'manageStaff',
    badgeKey: 'attendance',
    // Same audience as Staff Management (branch managers included).
  },
  { 
    title: 'Operations', 
    href: '/restaurant-admin/operations', 
    icon: ShieldCheck,
    // Outlet policy (coverage fallbacks, escalation, sweep). Owner/admin/branch
    // manager territory — `operationsSettings` keeps it off every other role's
    // nav, and the API enforces the same audience.
    permissionKey: 'operationsSettings',
  },
  { 
    title: 'Printers', 
    href: '/restaurant-admin/printers', 
    icon: Printer,
    // Automatic kitchen/counter printing. Same audience as Operations:
    // the owner and admins configure it, a branch manager tunes their own
    // outlet, and the API enforces exactly that.
    permissionKey: 'operationsSettings',
  },
  { 
    title: 'Cameras', 
    href: '/restaurant-admin/cameras', 
    icon: Cctv,
    // CCTV: counter/kitchen/entrance cameras shown on the boards the staff
    // already use. Same audience and outlet scoping as Printers.
    permissionKey: 'operationsSettings',
  },
  { 
    title: 'Cash Drawer', 
    href: '/restaurant-admin/cash-drawer', 
    icon: Banknote,
    // Shift reconciliation: starting/ending cash, cash vs online takings and
    // the variance report. Owner/admin/branch manager territory.
    permissionKey: 'operationsSettings',
  },
  { 
    title: 'Discounts', 
    href: '/restaurant-admin/discounts', 
    icon: Percent,
    // Per-staff discount caps. Visible to the admin family so everyone can see
    // their own limit; the API only lets managers change one.
    permissionKey: 'operationsSettings',
  },
  { 
    title: 'Gallery', 
    href: '/restaurant-admin/gallery', 
    icon: Camera,
    permissionKey: null,
  },
  { 
    title: 'Reviews', 
    href: '/restaurant-admin/review', 
    icon: Star,
    permissionKey: null,
  },
  { 
    title: 'Notifications', 
    href: '/restaurant-admin/notifications', 
    icon: Bell,
    permissionKey: null,
    badgeKey: 'notifications',
  },
  { 
    title: 'Subscription History', 
    href: '/restaurant-admin/subscription/history', 
    icon: History,
    permissionKey: 'globalSettings',
    brandOnly: true,
  },
  { 
    title: 'Plans and Subscription', 
    href: '/restaurant-admin/subscription', 
    icon: Sparkles,
    // Billing is brand-level (no branch scope on the payments API), so it is
    // brand-only — same audience as Subscription History below.
    permissionKey: null,
    brandOnly: true,
    badgeKey: 'subscription',
  },
  { 
    title: 'About Page', 
    href: '/restaurant-admin/about', 
    icon: FileText,
    permissionKey: null,
    brandOnly: true,
  },
  { 
    title: 'Service Page', 
    href: '/restaurant-admin/services', 
    icon: FileText,
    permissionKey: null,
    brandOnly: true,
  },
  { 
    title: 'Custom Domain', 
    href: '/restaurant-admin/custom-domain', 
    icon: Globe,
    permissionKey: null,
    premium: true,
    brandOnly: true,
    featureKey: 'custom_domain_enabled',
  },
  { 
    title: 'Support', 
    href: '/restaurant-admin/support', 
    icon: LifeBuoy,
    permissionKey: null,
  },
  { 
    title: 'Settings', 
    href: '/restaurant-admin/settings', 
    icon: Settings,
    permissionKey: 'globalSettings',
  },
];

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function AdminSidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }: AdminSidebarProps) {
  const pathname = usePathname();
  const { currentUser, logout, isBrandOwner, isLoading } = useAuth();

  // Subscription plan features
  const [planFeatures, setPlanFeatures] = useState<Record<string, any>>({});
  useEffect(() => {
    const loadPlan = async () => {
      try {
        // Use raw fetch (not apiFetch) to avoid appendBranchParam adding
        // ?branch=<id> which can cause scope issues for brand-level checks.
        const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? ''}/api/v1/subscription/subscriptions/current/`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        const data = await res.json();
        const limits = data?.current_subscription?.plan?.limits;
        if (limits && typeof limits === 'object') setPlanFeatures(limits);
      } catch { /* ignore */ }
    };
    loadPlan();
  }, []);

  /** Does the user's current plan include this feature? */
  const planHasFeature = (feature: string): boolean => {
    const val = planFeatures[feature];
    if (val === null || val === undefined) return val === null; // null = unlimited = supported
    if (typeof val === 'number') return val > 0;
    return Boolean(val);  };

  // Real-time unread notification count from NotificationContext
  const { unreadCount } = useNotifications();

  // Badge counts for pending items (orders, subscription)
  const [badges, setBadges] = useState<Record<string, number>>({});

  const fetchBadges = useCallback(async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
      const base = process.env.NEXT_PUBLIC_API_URL ?? '';
      const branchId = typeof window !== 'undefined' ? localStorage.getItem('branch_id') ?? '' : '';
      const branchSuffix = branchId && branchId !== 'null' ? `&branch=${branchId}` : '';
      const headers = { Authorization: `Bearer ${token}` };

      const [ordersRes, paymentsRes, liveRes] = await Promise.all([
        fetch(`${base}/api/v1/admin/orders/?status=pending&page_size=1${branchSuffix}`, { headers }),
        fetch(`${base}/api/v1/subscription/payments/?status=pending&page_size=1`, { headers }),
        // Live "on shift" count for the Workforce badge. Users without the
        // manageStaff permission get a 403 here, which we treat as "no badge".
        fetch(
          `${base}/api/v1/attendance/live/${branchId && branchId !== 'null' ? `?branch=${branchId}` : ''}`,
          { headers },
        ),
      ]);

      const ordersData = ordersRes.ok ? await ordersRes.json() : { count: 0 };
      const paymentsData = paymentsRes.ok ? await paymentsRes.json() : { count: 0 };
      const liveData = liveRes.ok ? await liveRes.json() : null;

      const newBadges: Record<string, number> = {};
      if (ordersData.count) newBadges.orders = ordersData.count;
      if (paymentsData.count) newBadges.subscription = paymentsData.count;
      if (liveData?.summary?.on_shift) newBadges.attendance = liveData.summary.on_shift;
      setBadges(newBadges);
    } catch { /* ignore */ }
  }, []);

  // Fetch on mount, re-fetch on navigation
  useEffect(() => { fetchBadges(); }, [fetchBadges, pathname]);


  useEffect(() => {
    const onFocus = () => fetchBadges();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchBadges]);

  
  const realtime = useRealtimeStream();
  useEffect(() => {
    if (!realtime) return;
    const refresh = () => fetchBadges();
    const unCreated = realtime.subscribe('order_created', refresh);
    const unUpdated = realtime.subscribe('order_updated', refresh);
    // A check-in/out elsewhere should move the on-shift badge immediately.
    const unAttendance = realtime.subscribe('attendance_changed', refresh);
    return () => {
      unCreated();
      unUpdated();
      unAttendance();
    };
  }, [realtime, fetchBadges]);

  const visibleMenuItems = isLoading ? [] : menuItems.filter((item) => {
    const userRole = currentUser?.role?.toLowerCase();

    // brandOnly items are hidden from branch managers and staff. The role is a
    // synchronous fallback for the async restaurant fetch that sets
    // isBrandOwner; we deliberately no longer wait for `profileLoading`, because
    // that showed every brand-only page to non-brand-owners while it loaded.
    if (item.brandOnly && !isBrandOwner) {
      if (userRole !== 'owner' && userRole !== 'admin' && userRole !== 'super_admin') return false;
    }
    
    if (item.featureKey && Object.keys(planFeatures).length > 0 && !planHasFeature(item.featureKey)) return false;
    
    // Staff can ONLY see Orders, Notifications, and Support (they can raise
    // support tickets per product decision, but nothing else).
    if (userRole === 'staff') {
      return ['/restaurant-admin/orders', '/restaurant-admin/notifications', '/restaurant-admin/support'].includes(item.href);
    }

    // Every other role must be admin family. Without this guard an unrecognised
    // role fell through to the `permissionKey: null` items below and inherited
    // the whole admin nav — content, website, plans and subscription included.
    if (!userRole || !ADMIN_FAMILY_ROLES.includes(userRole)) return false;
    
    if (item.permissionKey === null) return true;
    if (!currentUser) return false;
    if (userRole === 'owner' || userRole === 'admin' || userRole === 'branch_manager') return true;
    return currentUser.permissions?.[item.permissionKey] === true;
  });

  const handleLogout = async () => {
    await logout();
  };

  // Group menu items into logical sections
  const groupedItems = {
 overview: visibleMenuItems.filter(item => 
  ['/restaurant-admin', '/restaurant-admin/analytics'].includes(item.href)
),
    orders: visibleMenuItems.filter(item => 
      ['/restaurant-admin/orders', '/restaurant-admin/menu/qr', '/restaurant-admin/notifications'].includes(item.href)
    ),
    content: visibleMenuItems.filter(item => 
      ['/restaurant-admin/menu', '/restaurant-admin/heroslider', '/restaurant-admin/gallery', '/restaurant-admin/review'].includes(item.href)
    ),
    location: visibleMenuItems.filter(item => 
      ['/restaurant-admin/branches'].includes(item.href)
    ),
    workforce: visibleMenuItems.filter(item => 
      ['/restaurant-admin/staffs', '/restaurant-admin/attendance', '/restaurant-admin/operations', '/restaurant-admin/printers', '/restaurant-admin/cameras', '/restaurant-admin/cash-drawer', '/restaurant-admin/discounts'].includes(item.href)
    ),
    website: visibleMenuItems.filter(item => 
      ['/restaurant-admin/about', '/restaurant-admin/services', '/restaurant-admin/custom-domain'].includes(item.href)
    ),
    support: visibleMenuItems.filter(item => 
      ['/restaurant-admin/support'].includes(item.href)
    ),
    account: visibleMenuItems.filter(item => 
      [    '/restaurant-admin/subscription','/restaurant-admin/subscription/history', '/restaurant-admin/settings'].includes(item.href)
    ),
  };

  const isItemActive = (item: MenuItem) => {
    if (item.exact) {
      return pathname === item.href;
    }
    if (item.href === '/restaurant-admin') {
      return pathname === item.href;
    }
    if (pathname === item.href) {
      return true;
    }
    // Match sub-pages, but only the most specific menu item may be active —
    // otherwise /restaurant-admin/menu/qr would also highlight Menu Management.
    const base = item.href.endsWith('/') ? item.href : `${item.href}/`;
    if (!pathname.startsWith(base)) {
      return false;
    }
    return !menuItems.some(
      (other) =>
        other.href !== item.href &&
        other.href.length > item.href.length &&
        (pathname === other.href || pathname.startsWith(other.href.endsWith('/') ? other.href : `${other.href}/`))
    );
  };

  const renderNavItem = (item: MenuItem, section: string) => {
    const isActive = isItemActive(item);
    // Show Pro tag when: (a) item is marked premium AND
    // (b) if it has a featureKey, the plan doesn't include it; otherwise always show
    const needsUpgrade = item.premium && (
      item.featureKey ? !planHasFeature(item.featureKey) : true
    );
    
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onClose}
          title={collapsed ? item.title : undefined}
          className={`
  flex items-center gap-1 px-3 py-1 rounded-lg text-sm
              transition-all duration-200 group relative
            ${collapsed ? 'justify-center px-2' : ''}
            ${isActive 
              ? 'bg-gradient-to-r from-primary/10 to-primary/5 text-primary font-medium shadow-sm' 
              : 'text-gray-600 hover:bg-primary/5 hover:text-primary'
            }
          `}
        >
          <item.icon className={`
            w-4 h-4 shrink-0 transition-all
            ${isActive ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}
          `} />
          
          {!collapsed && <span className="flex-1 truncate">{item.title}</span>}
          
          {!collapsed && needsUpgrade && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-white text-[8px] font-bold uppercase tracking-wider shrink-0">
              <Crown className="w-2.5 h-2.5" />
              Pro
            </span>
          )}
          
          {!collapsed && item.badgeKey && (() => {
            const count = item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0);
            if (count <= 0 || needsUpgrade) return null;
            // The attendance badge is informational (who is working right now),
            // not a call to action, so it reads green instead of alarm-red.
            if (item.badgeKey === 'attendance') {
              return (
                <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                  {count} on shift
                </span>
              );
            }
            return (
              <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 shrink-0">
                {count > 99 ? '99+' : count}
              </span>
            );
          })()}
          
          {collapsed && item.badgeKey && (() => {
            const count = item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0);
            if (count > 0) {
              return (
                <span className={`absolute -top-1 -right-1 text-white text-[9px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5 ${item.badgeKey === 'attendance' ? 'bg-emerald-500' : 'bg-red-500'}`}>
                  {count > 9 ? '9+' : count}
                </span>
              );
            }
            return null;
          })()}
          
          {isActive && !needsUpgrade && (
            <span className={`absolute w-1 h-6 rounded-full bg-primary ${collapsed ? 'right-0' : 'right-2'}`} />
          )}
        </Link>
      </li>
    );
  };

  const renderSection = (title: string, items: MenuItem[], icon?: React.ReactNode) => {
    if (items.length === 0) return null;
    
    return (
      <div className="space-y-0.5">
        {!collapsed && (
          <div className="flex items-center gap-1.5 px-3 py-1.5">
            {icon && <span className="text-primary/40">{icon}</span>}
            <p className="text-[9px] font-bold text-primary/30 uppercase tracking-wider">
              {title}
            </p>
          </div>
        )}
        <ul className="space-y-0.5">
          {items.map(item => renderNavItem(item, title))}
        </ul>
      </div>
    );
  };

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}
    
      <div className={`
        fixed lg:static inset-y-0 left-0 z-50 
        bg-white border-r border-gray-100 
        flex flex-col transition-all duration-300 ease-in-out
        shadow-xl lg:shadow-sm
        ${collapsed ? 'lg:w-16' : 'lg:w-56'}
        w-56
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        
        <div className="p-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          {/* Logo links to the public main website, not the admin dashboard */}
          <Link
            href={process.env.NEXT_PUBLIC_SITE_URL || '/'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2"
            title="Go to main website"
          >
            {collapsed ? (
              <div className="w-10 h-10 flex items-center justify-center mx-auto">
                <Image
                  src="/logo.png"
                  alt="YN"
                  width={567}
                  height={208}
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-48 h-12 flex items-center justify-center">
                <Image
                  src="/logo.png"
                  alt="Yummy Nepal"
                  width={567}
                  height={208}
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </Link>

          <button 
            onClick={onClose}
            className="lg:hidden p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation - Compact with scroll */}
        <nav className="flex-1 px-2 py-3 overflow-y-auto scrollbar-thin scrollbar-thumb-primary/10 scrollbar-track-transparent">
        {/* <nav className="flex-1 px-2 py-3 overflow-y-hidden"> */}
          <div className="space-y-3">
            {renderSection('Overview', groupedItems.overview, <LayoutDashboard className="w-3 h-3" />)}
            {renderSection('Orders & QR', groupedItems.orders, <Store className="w-3 h-3" />)}
            {renderSection('Content', groupedItems.content, <Utensils className="w-3 h-3" />)}
            {renderSection('Locations', groupedItems.location, <Building2 className="w-3 h-3" />)}
            {renderSection('Workforce', groupedItems.workforce, <UserCheck className="w-3 h-3" />)}
            {renderSection('Website', groupedItems.website, <Globe className="w-3 h-3" />)}
            {renderSection('Help & Support', groupedItems.support, <LifeBuoy className="w-3 h-3" />)}
            {renderSection('Account', groupedItems.account, <Settings className="w-3 h-3" />)}
          </div>
        </nav>

        {/* User Info & Logout - Compact */}
        <div className="p-3 border-t border-gray-100 bg-gray-50/50 shrink-0">
          {currentUser && (
            <Link
              href="/restaurant-admin/profile"
              title={collapsed ? `${currentUser.name || 'User'}` : undefined}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg bg-primary/5 mb-2 cursor-pointer hover:bg-primary/10 transition-colors ${collapsed ? 'justify-center' : ''}`}
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white font-bold text-xs shrink-0">
                {currentUser.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-primary truncate">
                    {currentUser.name || 'User'}
                  </p>
                  <p className="text-[10px] text-primary/50 truncate">
                    {currentUser.email || 'user@restaurant.com'}
                  </p>
                </div>
              )}
            </Link>
          )}
          
          <button 
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`flex items-center gap-2 px-2 py-1.5 w-full text-red-500 hover:bg-red-50 rounded-lg text-xs font-medium transition-all duration-200 group ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    </>
  );
}