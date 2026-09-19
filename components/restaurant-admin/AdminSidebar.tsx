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
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Printer,
  Cctv,
  Banknote,
  Percent,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';

interface MenuItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permissionKey: null | 'viewOrders' | 'manageStaff' | 'menuSettings' | 'globalSettings'
    | 'operationsSettings'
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
    title: 'Credit / Pay later', 
    href: '/restaurant-admin/credit', 
    icon: Wallet,
    // Who owes on credit tabs, every movement, and where a shift collects a
    // repayment. It used to be buried at the bottom of the cash-drawer page.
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

/**
 * Workforce group — the long tail of staff and outlet-operations screens.
 * Kept in one place so the group's contents and its active-route check cannot
 * drift apart.
 */
// ── Persisted nav fold state ────────────────────────────────────────────────
// Kept in localStorage so the sidebar opens the way the user left it.

/** Where the fold state of every group is stored. */
const OPEN_GROUPS_KEY = 'admin_sidebar_open_groups';
/** Same-tab change signal — the native `storage` event only fires in *other* tabs. */
const OPEN_GROUPS_EVENT = 'admin-sidebar-open-groups';
const EMPTY_OPEN_GROUPS = '{}';

/** The server has no localStorage, so it renders everything unfolder-overridden. */
function getServerOpenGroups(): string {
  return EMPTY_OPEN_GROUPS;
}

function readOpenGroups(): string {
  try {
    return window.localStorage.getItem(OPEN_GROUPS_KEY) ?? EMPTY_OPEN_GROUPS;
  } catch {
    // Private mode and hardened cookie settings can throw on access.
    return EMPTY_OPEN_GROUPS;
  }
}

function subscribeOpenGroups(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(OPEN_GROUPS_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(OPEN_GROUPS_EVENT, onChange);
  };
}

/** Parse the stored map, dropping anything that is not a boolean. */
function parseOpenGroups(raw: string): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([, value]) => typeof value === 'boolean'),
    ) as Record<string, boolean>;
  } catch {
    return {};
  }
}

/** Persist one group's fold and notify this tab's subscribers. */
function writeGroupOpen(title: string, open: boolean): void {
  try {
    const next = { ...parseOpenGroups(readOpenGroups()), [title]: open };
    window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(OPEN_GROUPS_EVENT));
  } catch {
    // Storage unavailable (private mode / quota): the fold just won't persist.
  }
}

const WORKFORCE_HREFS = [
  '/restaurant-admin/staffs',
  '/restaurant-admin/attendance',
  '/restaurant-admin/operations',
  '/restaurant-admin/printers',
  '/restaurant-admin/cameras',
  '/restaurant-admin/cash-drawer',
  '/restaurant-admin/discounts',
];

/**
 * Inventory sub-groups.
 *
 * Inventory is by far the biggest section in this sidebar (sixteen pages), and
 * one flat list buries everything below the first screen. These six groups keep
 * related pages together and let each one fold away.
 *
 * The lists hold *hrefs*, not items: an item a role may not see simply leaves
 * its group empty (and an empty group renders nothing), so permission filtering
 * stays exactly where it was — in `visibleMenuItems`.
 */
interface InventorySubGroupSpec {
  /** Header text; also the fold key, namespaced by INVENTORY_GROUP_PREFIX. */
  label: string;
  /**
   * Show this group expanded before the user has ever folded it — used by the
   * one-item Overview group so the inventory dashboard stays one click away.
   * Everything else follows the route: open only while you are inside it.
   */
  defaultOpen?: boolean;
  /** Menu item hrefs, in display order. */
  hrefs: string[];
}

/** Namespaces sub-group fold keys, so a group named "Stock" cannot collide
 *  with a top-level section that happens to share its name. */
const INVENTORY_GROUP_PREFIX = 'inventory/';

const INVENTORY_SUB_GROUPS: InventorySubGroupSpec[] = [
  {
    label: 'Overview',
    defaultOpen: true,
    hrefs: ['/restaurant-admin/inventory'],
  },
  {
    label: 'Stock',
    hrefs: [
      '/restaurant-admin/inventory/stock',
      '/restaurant-admin/inventory/alerts',
      '/restaurant-admin/inventory/stock-counts',
      '/restaurant-admin/inventory/transfers',
    ],
  },
  {
    label: 'Purchasing',
    hrefs: [
      '/restaurant-admin/inventory/purchase-orders',
      '/restaurant-admin/inventory/receiving',
      '/restaurant-admin/inventory/suppliers',
    ],
  },
  {
    label: 'Operations',
    hrefs: [
      '/restaurant-admin/inventory/wastage',
      '/restaurant-admin/inventory/recipes',
    ],
  },
  {
    label: 'Catalog',
    hrefs: [
      '/restaurant-admin/inventory/items',
      '/restaurant-admin/inventory/categories',
      '/restaurant-admin/inventory/units',
    ],
  },
  {
    label: 'Insights',
    hrefs: [
      '/restaurant-admin/inventory/reports',
      '/restaurant-admin/inventory/valuation',
      '/restaurant-admin/inventory/audit',
    ],
  },
];

/** A built inventory sub-group: its fold key plus the items this role can see. */
interface InventoryGroup {
  key: string;
  label: string;
  defaultOpen: boolean;
  items: MenuItem[];
}

/**
 * Attach the visible inventory items to their sub-groups.
 *
 * A visible item none of the specs list would otherwise vanish from the sidebar
 * (its group would render nothing), so those land in a trailing "More" group:
 * forgetting to file a new page degrades to an extra header rather than an
 * unreachable route.
 */
function buildInventoryGroups(visibleItems: MenuItem[]): InventoryGroup[] {
  const byHref = new Map(visibleItems.map((item) => [item.href, item]));
  const placed = new Set<string>();

  const groups: InventoryGroup[] = INVENTORY_SUB_GROUPS.map((spec) => {
    const items = spec.hrefs
      .map((href) => byHref.get(href))
      .filter((item): item is MenuItem => item !== undefined);
    items.forEach((item) => placed.add(item.href));
    return {
      key: INVENTORY_GROUP_PREFIX + spec.label,
      label: spec.label,
      defaultOpen: spec.defaultOpen === true,
      items,
    };
  });

  const unlisted = visibleItems.filter((item) => !placed.has(item.href));
  if (unlisted.length > 0) {
    groups.push({
      key: INVENTORY_GROUP_PREFIX + 'More',
      label: 'More',
      defaultOpen: false,
      items: unlisted,
    });
  }

  return groups;
}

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
    // One order usually produces a *burst* of events (a status change per
    // batch, item edits, dispatch + coverage in the same second), and badges
    // cost three requests. Firing them per event hammered the API during a rush
    // for information nobody reads that precisely — coalesce each burst into a
    // single refresh, which is still well within "the badge is right".
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fetchBadges();
      }, 1500);
    };
    const unCreated = realtime.subscribe('order_created', refresh);
    const unUpdated = realtime.subscribe('order_updated', refresh);
    // A check-in/out elsewhere should move the on-shift badge immediately.
    const unAttendance = realtime.subscribe('attendance_changed', refresh);
    return () => {
      if (timer) clearTimeout(timer);
      unCreated();
      unUpdated();
      unAttendance();
    };
  }, [realtime, fetchBadges]);

  /**
   * Manual fold state per group title.
   *
   * `undefined` means "follow the route": an untouched group shows its items
   * only while the current page lives inside it — a folded sidebar by default,
   * with the group you are in expanded. An explicit value is the user's choice,
   * saved across reloads.
   *
   * Read through `useSyncExternalStore` rather than an effect: the server renders
   * the default snapshot while the client reads the saved one, so there is no
   * hydration mismatch, and another tab's change is picked up for free.
   */
  const openGroupsRaw = useSyncExternalStore(
    subscribeOpenGroups,
    readOpenGroups,
    getServerOpenGroups,
  );
  const openGroups = useMemo(() => parseOpenGroups(openGroupsRaw), [openGroupsRaw]);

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

    // Inventory is a paid module (Yearly / Premium/Enterprise only). Gating by
    // href prefix instead of adding `featureKey` to all sixteen inventory items
    // means a page added later cannot ship visible on a plan that does not pay
    // for it. An empty `planFeatures` (endpoint still loading, or it failed)
    // keeps the previous visible-by-default behaviour; the API rejects those
    // requests regardless, so the nav is a convenience, not the enforcement.
    if (
      item.href.startsWith('/restaurant-admin/inventory') &&
      Object.keys(planFeatures).length > 0 &&
      !planHasFeature('inventory_enabled')
    ) {
      return false;
    }

    // Staff see Orders/Notifications/Support plus their branch inventory
    // pages (Stock, Alerts, Wastage, Stock Counts, Transfers, Receiving).
    if (userRole === 'staff') {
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
    workforce: visibleMenuItems.filter(item => WORKFORCE_HREFS.includes(item.href)),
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

  // Inventory is grouped rather than flat (see INVENTORY_SUB_GROUPS). The flat
  // list is derived from the groups so the icon rail shows the same pages in
  // the same order as the expanded nav.
  const inventoryGroups = buildInventoryGroups(groupedItems.inventory);
  const inventoryItems = inventoryGroups.flatMap((group) => group.items);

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

  const renderNavItem = (item: MenuItem, section: string, compact = false) => {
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
          // `compact` is the nested style used inside a sub-group: a smaller icon
          // and a tighter row, so the group's own label stays the visual parent
          // instead of looking like a caption above full-size buttons.
          className={`group relative flex items-center font-medium transition-colors ${
            compact
              ? 'gap-2.5 rounded-lg px-3 py-2 text-[13px]'
              : `gap-3 rounded-xl text-sm ${collapsed ? 'justify-center p-2.5' : 'px-4 py-3'}`
          } ${
            isActive
              ? 'bg-primary text-white'
              : 'text-gray-700 hover:bg-primary/5 hover:text-primary'
          }`}
        >
          <item.icon className={`shrink-0 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`} />
          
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
          

        </Link>
      </li>
    );
  };

  /**
   * One foldable sub-group of a section.
   *
   * Deliberately lighter than `renderSection`: no card of its own and a smaller
   * header, so a section that folds into groups reads as a hierarchy instead of
   * two competing rows of chevrons.
   *
   * Only called while the sidebar is expanded — the icon rail has no room for
   * headers and renders the section's flat item list instead.
   */
  const renderSubGroup = (group: InventoryGroup) => {
    if (group.items.length === 0) return null;

    const expanded = openGroups[group.key]
      ?? (group.defaultOpen || group.items.some((item) => isItemActive(item)));

    return (
      <li key={group.key}>
        <button
          type="button"
          onClick={() => writeGroupOpen(group.key, !expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-primary/5"
        >
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
          <span className="flex-1 truncate text-xs font-semibold uppercase tracking-wider text-gray-500">
            {group.label}
          </span>
          {/* While folded, the count stands in for the rows the user cannot
              see, so a group never looks empty. */}
          {!expanded && (
            <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500">
              {group.items.length}
            </span>
          )}
        </button>
        {expanded && (
          // Nested rows are indented and compact (see renderNavItem's `compact`)
          // so the label above them reads as their parent, not a sibling.
          <ul className="mt-0.5 space-y-0.5 pl-2">
            {group.items.map((item) => renderNavItem(item, group.label, true))}
          </ul>
        )}
      </li>
    );
  };

  /**
   * A nav group: a bordered card whose header toggles its items, matching the
   * super-admin sidebar so the two consoles read the same.
   *
   * The icon rail has no room for a header, so there the items always show —
   * folding them would leave those pages unreachable.
   */
  const renderSection = (title: string, items: MenuItem[], groups?: InventoryGroup[]) => {
    if (items.length === 0) return null;

    // Named `expanded` so it cannot be confused with the drawer's `isOpen` prop.
    const expanded = collapsed
      || (openGroups[title] ?? items.some(item => isItemActive(item)));

    // A folded header must still carry the signals its rows would have shown,
    // otherwise folding silently hides a pending-orders or on-shift count.
    const foldedBadges = items
      .filter((item): item is MenuItem & { badgeKey: string } => Boolean(item.badgeKey))
      .map((item) => ({
        key: item.badgeKey,
        count: item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0),
      }))
      .filter((entry) => entry.count > 0);

    return (
      <div className={collapsed ? '' : 'overflow-hidden rounded-xl border border-primary/10'}>
        {!collapsed && (
          <button
            type="button"
            onClick={() => writeGroupOpen(title, !expanded)}
            aria-expanded={expanded}
            className="flex w-full items-center justify-between gap-2 bg-primary/5 px-4 py-3 transition-colors hover:bg-primary/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold text-primary">{title}</span>
              {/* Only while folded — the rows carry these themselves once the
                  group is open. */}
              {!expanded && foldedBadges.length > 0 && (
                <span className="flex shrink-0 items-center gap-1">
                  {foldedBadges.map((entry) => (
                    entry.key === 'attendance' ? (
                      <span key={entry.key} className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {entry.count} on shift
                      </span>
                    ) : (
                      <span key={entry.key} className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {entry.count > 99 ? '99+' : entry.count}
                      </span>
                    )
                  ))}
                </span>
              )}
            </span>
            {expanded
              ? <ChevronDown className="h-4 w-4 shrink-0 text-primary" />
              : <ChevronRight className="h-4 w-4 shrink-0 text-primary" />}
          </button>
        )}
        {expanded && (
          // Sub-groups instead of a flat list, but never in the icon rail:
          // there the flat `items` keep every page reachable.
          groups && !collapsed ? (
            <ul className="space-y-0.5 p-2">
              {groups.map(renderSubGroup)}
            </ul>
          ) : (
            <ul className={collapsed ? 'space-y-0.5' : 'space-y-1 p-2'}>
              {items.map(item => renderNavItem(item, title))}
            </ul>
          )
        )}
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
    
      {/* Same expanded width as the super-admin sidebar (w-[280px] md:w-72).
          The icon rail keeps its own narrow width. */}
      <div className={`
        fixed lg:static inset-y-0 left-0 z-50 
        bg-white border-r border-gray-100 
        flex flex-col transition-all duration-300 ease-in-out
        shadow-xl lg:shadow-sm
        w-[280px] md:w-72
        ${collapsed ? 'lg:w-16' : ''}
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
          <div className={collapsed ? 'space-y-1' : 'space-y-3'}>
            {renderSection('Overview', groupedItems.overview)}
            {renderSection('Orders & QR', groupedItems.orders)}
            {renderSection('Content', groupedItems.content)}
            {renderSection('Locations', groupedItems.location)}
            {renderSection('Workforce', groupedItems.workforce)}
            {/* Inventory is a standard collapsible card, same header as
                Overview / Workforce, but its body is six foldable sub-groups
                so sixteen pages never land in one flat list. */}
            {renderSection('Inventory', inventoryItems, inventoryGroups)}
            {renderSection('Website', groupedItems.website)}
            {renderSection('Help & Support', groupedItems.support)}
            {renderSection('Account', groupedItems.account)}
          </div>
        </nav>

        {/* Logout. The account block that used to sit above it is gone — the
            header's user menu (right side) already shows the avatar, name,
            email and a "Go to Profile" action. */}
        <div className="p-3 border-t border-gray-100 bg-gray-50/50 shrink-0">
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