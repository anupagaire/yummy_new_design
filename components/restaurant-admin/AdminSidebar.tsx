'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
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
  Package,
  PackagePlus,
  FolderTree,
  Scale,
  Truck,
  PackageCheck,
  ChefHat,
  ClipboardCheck,
  ArrowLeftRight,
  Boxes,
  AlertTriangle,
  DollarSign,
  BarChart3,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useState, useEffect, useCallback } from 'react';

interface MenuItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permissionKey: null | 'viewOrders' | 'manageStaff' | 'menuSettings' | 'globalSettings'
    | 'inventory' | 'inventoryItems' | 'inventoryCategories' | 'inventoryUnits'
    | 'inventorySuppliers' | 'inventoryPurchaseOrders' | 'inventoryReceiving'
    | 'inventoryRecipes' | 'inventoryWastage' | 'inventoryStockCounts'
    | 'inventoryTransfers' | 'inventoryStock' | 'inventoryAlerts'
    | 'inventoryValuation' | 'inventoryReports' | 'inventoryAudit'
    | 'inventorySettings';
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

const menuItems: MenuItem[] = [
  { 
    title: 'Dashboard', 
    href: '/restaurant-admin', 
    icon: LayoutDashboard,
    permissionKey: null,
    exact: true,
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
  },
  { 
    title: 'Staff Management', 
    href: '/restaurant-admin/staffs', 
    icon: Users,
    permissionKey: 'manageStaff',
    // Not brandOnly — branch managers can manage staff for their branch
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
    permissionKey: null,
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
  // ── Inventory (backend: /api/v1/inventory/*) ───────────────────────────
  { 
    title: 'Inventory', 
    href: '/restaurant-admin/inventory', 
    icon: Package,
    permissionKey: 'inventory',
    exact: true,
  },
  { 
    title: 'Items', 
    href: '/restaurant-admin/inventory/items', 
    icon: PackagePlus,
    permissionKey: 'inventoryItems',
  },
  { 
    title: 'Categories', 
    href: '/restaurant-admin/inventory/categories', 
    icon: FolderTree,
    permissionKey: 'inventoryCategories',
    brandOnly: true,
  },
  { 
    title: 'Units & Conversions', 
    href: '/restaurant-admin/inventory/units', 
    icon: Scale,
    permissionKey: 'inventoryUnits',
    brandOnly: true,
  },
  { 
    title: 'Suppliers', 
    href: '/restaurant-admin/inventory/suppliers', 
    icon: Truck,
    permissionKey: 'inventorySuppliers',
    brandOnly: true,
  },
  { 
    title: 'Purchase Orders', 
    href: '/restaurant-admin/inventory/purchase-orders', 
    icon: FileText,
    permissionKey: 'inventoryPurchaseOrders',
  },
  { 
    title: 'Receiving', 
    href: '/restaurant-admin/inventory/receiving', 
    icon: PackageCheck,
    permissionKey: 'inventoryReceiving',
  },
  { 
    title: 'Recipes', 
    href: '/restaurant-admin/inventory/recipes', 
    icon: ChefHat,
    permissionKey: 'inventoryRecipes',
    brandOnly: true,
  },
  { 
    title: 'Wastage', 
    href: '/restaurant-admin/inventory/wastage', 
    icon: Trash2,
    permissionKey: 'inventoryWastage',
  },
  { 
    title: 'Stock Counts', 
    href: '/restaurant-admin/inventory/stock-counts', 
    icon: ClipboardCheck,
    permissionKey: 'inventoryStockCounts',
  },
  { 
    title: 'Transfers', 
    href: '/restaurant-admin/inventory/transfers', 
    icon: ArrowLeftRight,
    permissionKey: 'inventoryTransfers',
  },
  { 
    title: 'Stock & Ledger', 
    href: '/restaurant-admin/inventory/stock', 
    icon: Boxes,
    permissionKey: 'inventoryStock',
  },
  { 
    title: 'Alerts', 
    href: '/restaurant-admin/inventory/alerts', 
    icon: AlertTriangle,
    permissionKey: 'inventoryAlerts',
  },
  { 
    title: 'Valuation', 
    href: '/restaurant-admin/inventory/valuation', 
    icon: DollarSign,
    permissionKey: 'inventoryValuation',
    brandOnly: true,
  },
  { 
    title: 'Reports', 
    href: '/restaurant-admin/inventory/reports', 
    icon: BarChart3,
    permissionKey: 'inventoryReports',
    brandOnly: true,
  },
  { 
    title: 'Audit Trail', 
    href: '/restaurant-admin/inventory/audit', 
    icon: History,
    permissionKey: 'inventoryAudit',
    brandOnly: true,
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
  const { currentUser, logout, isBrandOwner, isLoading, profileLoading } = useAuth();

  // Collapsible Inventory group: expanded state is remembered per-browser and
  // auto-opens whenever the user is on an inventory page.
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('inv_sidebar_open') === '1';
  });

  useEffect(() => {
    if (pathname.startsWith('/restaurant-admin/inventory')) setInventoryOpen(true);
  }, [pathname]);

  const toggleInventory = () => {
    setInventoryOpen((prev) => {
      const next = !prev;
      try { localStorage.setItem('inv_sidebar_open', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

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

      const [ordersRes, paymentsRes] = await Promise.all([
        fetch(`${base}/api/v1/admin/orders/?status=pending&page_size=1${branchSuffix}`, { headers }),
        fetch(`${base}/api/v1/subscription/payments/?status=pending&page_size=1`, { headers }),
      ]);

      const ordersData = ordersRes.ok ? await ordersRes.json() : { count: 0 };
      const paymentsData = paymentsRes.ok ? await paymentsRes.json() : { count: 0 };

      const newBadges: Record<string, number> = {};
      if (ordersData.count) newBadges.orders = ordersData.count;
      if (paymentsData.count) newBadges.subscription = paymentsData.count;
      setBadges(newBadges);
    } catch { /* ignore */ }
  }, []);

  // Fetch on mount, re-fetch on navigation
  useEffect(() => { fetchBadges(); }, [fetchBadges, pathname]);

  // Re-fetch badges when the window regains focus (e.g. user returns from
  // subscription page after cancelling a payment)
  useEffect(() => {
    const onFocus = () => fetchBadges();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchBadges]);

  const visibleMenuItems = isLoading ? [] : menuItems.filter((item) => {
    // brandOnly items are hidden from branch managers and staff.
    // Use both isBrandOwner AND role as fallback — the async restaurant
    // fetch that sets isBrandOwner may fail or be slow, but the role
    // (set synchronously from localStorage) is always available.
    if (item.brandOnly && !profileLoading && !isBrandOwner) {
      const userRole = currentUser?.role?.toLowerCase();
      if (userRole !== 'owner' && userRole !== 'admin' && userRole !== 'super_admin') return false;
    }
    
    // NOTE: We no longer hide Branches when hasBranches=false.
    // Enterprise plan admins need this link to CREATE their first branch.
    // The featureKey check below already hides it for plans that don't support branches.
    
    // Feature-gated items: if the plan doesn't support the feature, hide it.
    // Only apply when planFeatures has been loaded (non-empty).
    if (item.featureKey && Object.keys(planFeatures).length > 0 && !planHasFeature(item.featureKey)) return false;
    
    // Staff see Orders/Notifications/Support plus their branch inventory
    // pages (Stock, Alerts, Wastage, Stock Counts, Transfers, Receiving).
    if (currentUser?.role === 'staff') {
      return [
        '/restaurant-admin/orders',
        '/restaurant-admin/notifications',
        '/restaurant-admin/support',
        '/restaurant-admin/inventory',
        '/restaurant-admin/inventory/stock',
        '/restaurant-admin/inventory/alerts',
        '/restaurant-admin/inventory/wastage',
        '/restaurant-admin/inventory/stock-counts',
        '/restaurant-admin/inventory/transfers',
        '/restaurant-admin/inventory/receiving',
      ].includes(item.href);
    }
    
    if (item.permissionKey === null) return true;
    if (!currentUser) return false;
    const role = currentUser.role?.toLowerCase();
    if (role === 'owner' || role === 'admin' || role === 'branch_manager') return true;
    return currentUser.permissions?.[item.permissionKey] === true;
  });

  const handleLogout = async () => {
    await logout();
  };

  // Group menu items into logical sections
  const groupedItems = {
    overview: visibleMenuItems.filter(item => 
      ['/restaurant-admin'].includes(item.href)
    ),
    orders: visibleMenuItems.filter(item => 
      ['/restaurant-admin/orders', '/restaurant-admin/menu/qr', '/restaurant-admin/notifications'].includes(item.href)
    ),
    content: visibleMenuItems.filter(item => 
      ['/restaurant-admin/menu', '/restaurant-admin/heroslider', '/restaurant-admin/gallery', '/restaurant-admin/review'].includes(item.href)
    ),
    location: visibleMenuItems.filter(item => 
      ['/restaurant-admin/branches', '/restaurant-admin/staffs'].includes(item.href)
    ),
    website: visibleMenuItems.filter(item => 
      ['/restaurant-admin/about', '/restaurant-admin/services', '/restaurant-admin/custom-domain'].includes(item.href)
    ),
    inventory: visibleMenuItems.filter(item =>
      item.href.startsWith('/restaurant-admin/inventory')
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
            if (count > 0 && !needsUpgrade) {
              return (
                <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 shrink-0">
                  {count > 99 ? '99+' : count}
                </span>
              );
            }
            return null;
          })()}
          
          {collapsed && item.badgeKey && (() => {
            const count = item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0);
            if (count > 0) {
              return (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5">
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

  /**
   * Inventory section as a collapsible accordion: a parent "Inventory" row
   * (linking to the overview page) plus a chevron that expands/collapses the
   * sub-pages underneath. Keeps the sidebar compact instead of listing 15+
   * inventory links flat. Sub-pages are also reachable from the in-page
   * InventoryNav tabs on every inventory page.
   */
  const renderInventorySection = () => {
    const parent = groupedItems.inventory.find(item => item.href === '/restaurant-admin/inventory');
    const children = groupedItems.inventory.filter(item => item.href !== '/restaurant-admin/inventory');
    if (!parent && children.length === 0) return null;
    const isActive = parent ? isItemActive(parent) : false;

    return (
      <div className="space-y-0.5">
        {!collapsed && (
          <div className="flex items-center gap-1.5 px-3 py-1.5">
            <Package className="w-3 h-3 text-primary/40" />
            <p className="text-[9px] font-bold text-primary/30 uppercase tracking-wider">Inventory</p>
          </div>
        )}
        <ul className="space-y-0.5">
          {parent && (
            <li>
              <div className="flex items-center gap-0">
                <Link
                  href={parent.href}
                  onClick={onClose}
                  title={collapsed ? parent.title : undefined}
                  className={`
                    flex items-center gap-1 px-3 py-1 rounded-lg text-sm transition-all duration-200 group relative flex-1 min-w-0
                    ${collapsed ? 'justify-center px-2' : ''}
                    ${isActive
                      ? 'bg-gradient-to-r from-primary/10 to-primary/5 text-primary font-medium shadow-sm'
                      : 'text-gray-600 hover:bg-primary/5 hover:text-primary'
                    }
                  `}
                >
                  <Package className={`w-4 h-4 shrink-0 transition-all ${isActive ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
                  {!collapsed && <span className="flex-1 truncate">{parent.title}</span>}
                  {isActive && !collapsed && (
                    <span className="absolute w-1 h-6 rounded-full bg-primary right-2" />
                  )}
                </Link>
                {!collapsed && (
                  <button
                    onClick={toggleInventory}
                    title={inventoryOpen ? 'Collapse inventory' : 'Expand inventory'}
                    aria-expanded={inventoryOpen}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 ${inventoryOpen ? 'text-primary' : 'text-gray-400 hover:text-primary hover:bg-primary/5'}`}
                  >
                    {inventoryOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </li>
          )}
          {!collapsed && inventoryOpen && children.map(item => renderNavItem(item, 'Inventory'))}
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
            {renderInventorySection()}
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