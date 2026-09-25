import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Store,
  Settings,
  Menu,
  QrCode,
  Camera,
  History,
  Globe,
  Star,
  FileText,
  Award,
  Sparkles,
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
  Printer,
  Cctv,
  Banknote,
  Percent,
  Wallet,
} from 'lucide-react';

/**
 * The restaurant-admin navigation model.
 *
 * The sidebar and the dashboard hub both render from this one list. Keeping it
 * in a single module means a page can never be reachable from the sidebar and
 * missing from the hub (or the reverse — the Credit page was added to the item
 * list but never filed into a section, so it silently never rendered), and the
 * role/plan rules are written once instead of drifting between two copies.
 */

/** Permission flags the API hands back with the user profile. */
export type AdminPermissionKey =
  | null
  | 'viewOrders'
  | 'manageStaff'
  | 'menuSettings'
  | 'globalSettings'
  | 'operationsSettings'
  | 'inventory'
  | 'inventoryItems'
  | 'inventoryCategories'
  | 'inventoryUnits'
  | 'inventorySuppliers'
  | 'inventoryPurchaseOrders'
  | 'inventoryReceiving'
  | 'inventoryRecipes'
  | 'inventoryWastage'
  | 'inventoryStockCounts'
  | 'inventoryTransfers'
  | 'inventoryStock'
  | 'inventoryAlerts'
  | 'inventoryValuation'
  | 'inventoryReports'
  | 'inventoryAudit'
  | 'inventorySettings';

export interface AdminNavItem {
  title: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  permissionKey: AdminPermissionKey;
  exact?: boolean;
  premium?: boolean;
  /** When true, only the brand owner (user on the brand row) sees this item.
   *  Branch managers and staff never see brand-only pages. */
  brandOnly?: boolean;
  /**
   * Owner and admin only — narrower than the permission key it sits beside.
   *
   * The permission keys are outlet-policy keys, and a branch manager passes
   * every one of them. CCTV is the exception the shop asked for: the camera
   * wall shows the counter, the till and the safe, so it stays with the owner
   * and the admins they appoint. The API enforces the same rule.
   */
  adminOnly?: boolean;
  /** Subscription plan feature key — the item is hidden when the current plan
   *  doesn't include this feature, and shows a Pro tag when it's premium. */
  featureKey?: string;
  /** Badge key for pending count display */
  badgeKey?: string;
  /**
   * One short line shown on the dashboard hub tile. The sidebar never renders
   * these (a 40-item nav has no room), so they exist purely to make the hub
   * scannable without opening every page.
   */
  description?: string;
}

/**
 * Roles the admin console belongs to. Anyone else must not be here at all —
 * `middleware.ts` keeps the operational roles out, and the filter below fails
 * closed for anything unexpected.
 */
export const ADMIN_FAMILY_ROLES = ['owner', 'admin', 'super_admin', 'branch_manager'];

/** Every inventory page lives under this prefix (the paid inventory module). */
export const INVENTORY_HREF_PREFIX = '/restaurant-admin/inventory';

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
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
    description: 'Revenue, orders and trends',
  },
  {
    title: 'Orders',
    href: '/restaurant-admin/orders',
    icon: Store,
    permissionKey: null,
    badgeKey: 'orders',
    description: 'Live orders, status and dispatch',
  },
  {
    title: 'Hero Slider',
    href: '/restaurant-admin/heroslider',
    icon: Camera,
    permissionKey: null,
    premium: true,
    brandOnly: true,
    featureKey: 'hero_slider',
    description: 'Homepage banner slides',
  },
  {
    title: 'Menu Management',
    href: '/restaurant-admin/menu',
    icon: Menu,
    permissionKey: null,
    brandOnly: true,
    description: 'Items, categories and prices',
  },
  {
    title: 'QR Codes',
    href: '/restaurant-admin/menu/qr',
    icon: QrCode,
    permissionKey: 'menuSettings',
    description: 'Generate table and room QR codes',
  },
  {
    title: 'Branches',
    href: '/restaurant-admin/branches',
    icon: Building2,
    permissionKey: 'globalSettings',
    brandOnly: true,
    featureKey: 'max_branches',
    description: 'Locations under this brand',
  },
  {
    title: 'Staff Management',
    href: '/restaurant-admin/staffs',
    icon: Users,
    permissionKey: 'manageStaff',
    // Not brandOnly — branch managers can manage staff for their branch
    description: 'Team, roles and permissions',
  },
  {
    title: 'Attendance',
    href: '/restaurant-admin/attendance',
    icon: UserCheck,
    permissionKey: 'manageStaff',
    badgeKey: 'attendance',
    // Same audience as Staff Management (branch managers included).
    description: 'Shifts, check-in and absences',
  },
  {
    title: 'Operations',
    href: '/restaurant-admin/operations',
    icon: ShieldCheck,
    // Outlet policy (coverage fallbacks, escalation, sweep). Owner/admin/branch
    // manager territory — `operationsSettings` keeps it off every other role's
    // nav, and the API enforces the same audience.
    permissionKey: 'operationsSettings',
    description: 'Timings, coverage and escalation',
  },
  {
    title: 'Printers',
    href: '/restaurant-admin/printers',
    icon: Printer,
    // Automatic kitchen/counter printing. Same audience as Operations:
    // the owner and admins configure it, a branch manager tunes their own
    // outlet, and the API enforces exactly that.
    permissionKey: 'operationsSettings',
    description: 'Kitchen and counter printing',
  },
  {
    title: 'Cameras',
    href: '/restaurant-admin/cameras',
    icon: Cctv,
    // CCTV: counter/kitchen/entrance cameras. Owner and admin only — a branch
    // manager can configure everything else at the outlet, but not this.
    permissionKey: 'operationsSettings',
    adminOnly: true,
    // CCTV is a paid module (Yearly and Premium/Enterprise). The API enforces
    // the same flag, so hiding this entry is a courtesy, not the guard.
    premium: true,
    featureKey: 'cctv_enabled',
    description: 'CCTV feeds for the boards',
  },
  {
    title: 'Cash Drawer',
    href: '/restaurant-admin/cash-drawer',
    icon: Banknote,
    // Shift reconciliation: starting/ending cash, cash vs online takings and
    // the variance report. Owner/admin/branch manager territory.
    permissionKey: 'operationsSettings',
    description: 'Shift cash and reconciliation',
  },
  {
    title: 'Credit / Pay later',
    href: '/restaurant-admin/credit',
    icon: Wallet,
    // Who owes on credit tabs, every movement, and where a shift collects a
    // repayment. It used to be buried at the bottom of the cash-drawer page.
    permissionKey: 'operationsSettings',
    description: 'Who owes, and record repayments',
  },
  {
    title: 'Discounts',
    href: '/restaurant-admin/discounts',
    icon: Percent,
    // Per-staff discount caps. Visible to the admin family so everyone can see
    // their own limit; the API only lets managers change one.
    permissionKey: 'operationsSettings',
    description: 'Per-staff discount limits',
  },
  {
    title: 'Gallery',
    href: '/restaurant-admin/gallery',
    icon: Camera,
    permissionKey: null,
    description: 'Photos shown on your page',
  },
  {
    title: 'Reviews',
    href: '/restaurant-admin/review',
    icon: Star,
    permissionKey: null,
    description: 'Ratings from your guests',
  },
  {
    title: 'Notifications',
    href: '/restaurant-admin/notifications',
    icon: Bell,
    permissionKey: null,
    badgeKey: 'notifications',
    description: 'Your alerts and updates',
  },
  {
    title: 'Subscription History',
    href: '/restaurant-admin/subscription/history',
    icon: History,
    permissionKey: 'globalSettings',
    brandOnly: true,
    description: 'Past payments and invoices',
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
    description: 'Your plan, renewals and requests',
  },
  {
    title: 'About Page',
    href: '/restaurant-admin/about',
    icon: FileText,
    permissionKey: null,
    brandOnly: true,
    description: 'Your story on the website',
  },
  {
    title: 'Service Page',
    href: '/restaurant-admin/services',
    icon: FileText,
    permissionKey: null,
    brandOnly: true,
    description: 'What you offer',
  },
  {
    title: 'Custom Domain',
    href: '/restaurant-admin/custom-domain',
    icon: Globe,
    permissionKey: null,
    premium: true,
    brandOnly: true,
    featureKey: 'custom_domain_enabled',
    description: 'Your own web address',
  },
  // ── Inventory (backend: /api/v1/inventory/*) ───────────────────────────
  {
    title: 'Inventory',
    href: INVENTORY_HREF_PREFIX,
    icon: Package,
    permissionKey: 'inventory',
    exact: true,
    description: 'Stock at a glance',
  },
  {
    title: 'Items',
    href: `${INVENTORY_HREF_PREFIX}/items`,
    icon: PackagePlus,
    permissionKey: 'inventoryItems',
    description: 'Ingredients and supplies',
  },
  {
    title: 'Categories',
    href: `${INVENTORY_HREF_PREFIX}/categories`,
    icon: FolderTree,
    permissionKey: 'inventoryCategories',
    brandOnly: true,
    description: 'Group inventory items',
  },
  {
    title: 'Units & Conversions',
    href: `${INVENTORY_HREF_PREFIX}/units`,
    icon: Scale,
    permissionKey: 'inventoryUnits',
    brandOnly: true,
    description: 'Measurement units',
  },
  {
    title: 'Suppliers',
    href: `${INVENTORY_HREF_PREFIX}/suppliers`,
    icon: Truck,
    permissionKey: 'inventorySuppliers',
    brandOnly: true,
    description: 'Vendors you buy from',
  },
  {
    title: 'Purchase Orders',
    href: `${INVENTORY_HREF_PREFIX}/purchase-orders`,
    icon: FileText,
    permissionKey: 'inventoryPurchaseOrders',
    description: 'Order from suppliers',
  },
  {
    title: 'Receiving',
    href: `${INVENTORY_HREF_PREFIX}/receiving`,
    icon: PackageCheck,
    permissionKey: 'inventoryReceiving',
    description: 'Check goods on arrival',
  },
  {
    title: 'Recipes',
    href: `${INVENTORY_HREF_PREFIX}/recipes`,
    icon: ChefHat,
    permissionKey: 'inventoryRecipes',
    brandOnly: true,
    description: 'What each dish consumes',
  },
  {
    title: 'Wastage',
    href: `${INVENTORY_HREF_PREFIX}/wastage`,
    icon: Trash2,
    permissionKey: 'inventoryWastage',
    description: 'Log spoilage and loss',
  },
  {
    title: 'Stock Counts',
    href: `${INVENTORY_HREF_PREFIX}/stock-counts`,
    icon: ClipboardCheck,
    permissionKey: 'inventoryStockCounts',
    description: 'Count and reconcile stock',
  },
  {
    title: 'Transfers',
    href: `${INVENTORY_HREF_PREFIX}/transfers`,
    icon: ArrowLeftRight,
    permissionKey: 'inventoryTransfers',
    description: 'Move stock between branches',
  },
  {
    title: 'Stock & Ledger',
    href: `${INVENTORY_HREF_PREFIX}/stock`,
    icon: Boxes,
    permissionKey: 'inventoryStock',
    description: 'Live balances and movements',
  },
  {
    title: 'Alerts',
    href: `${INVENTORY_HREF_PREFIX}/alerts`,
    icon: AlertTriangle,
    permissionKey: 'inventoryAlerts',
    description: 'Low stock and expiry',
  },
  {
    title: 'Valuation',
    href: `${INVENTORY_HREF_PREFIX}/valuation`,
    icon: DollarSign,
    permissionKey: 'inventoryValuation',
    brandOnly: true,
    description: 'What your stock is worth',
  },
  {
    title: 'Reports',
    href: `${INVENTORY_HREF_PREFIX}/reports`,
    icon: BarChart3,
    permissionKey: 'inventoryReports',
    brandOnly: true,
    description: 'Consumption and cost reports',
  },
  {
    title: 'Audit Trail',
    href: `${INVENTORY_HREF_PREFIX}/audit`,
    icon: History,
    permissionKey: 'inventoryAudit',
    brandOnly: true,
    description: 'Who changed what',
  },
  {
    title: 'Support',
    href: '/restaurant-admin/support',
    icon: LifeBuoy,
    permissionKey: null,
    description: 'Get help from our team',
  },
  {
    title: 'Settings',
    href: '/restaurant-admin/settings',
    icon: Settings,
    permissionKey: 'globalSettings',
    description: 'Restaurant profile and configuration',
  },
];

// ── Sections ────────────────────────────────────────────────────────────────


export interface AdminNavSection {
  key: string;
  /** Header text; also the sidebar fold key (stored in localStorage). */
  title: string;
  /** One line under the heading on the dashboard hub. */
  blurb: string;
  /** Item hrefs in display order, or null for the inventory module, which is
   *  rendered from INVENTORY_SUB_GROUPS instead of one flat list. */
  hrefs: string[] | null;
}

export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    key: 'overview',
    title: 'Overview',
    blurb: 'Where you are and how the outlet is performing',
    hrefs: ['/restaurant-admin', '/restaurant-admin/analytics'],
  },
  {
    key: 'orders',
    title: 'Orders & QR',
    blurb: 'Service, table codes and your alerts',
    hrefs: [
      '/restaurant-admin/orders',
      '/restaurant-admin/menu/qr',
      '/restaurant-admin/notifications',
    ],
  },
  {
    key: 'content',
    title: 'Content',
    blurb: 'What guests see on your website and menu',
    hrefs: [
      '/restaurant-admin/menu',
      '/restaurant-admin/heroslider',
      '/restaurant-admin/gallery',
      '/restaurant-admin/review',
    ],
  },
  {
    key: 'location',
    title: 'Locations',
    blurb: 'Branches under this brand',
    hrefs: ['/restaurant-admin/branches'],
  },
  {
    key: 'workforce',
    title: 'Workforce',
    blurb: 'Your team, and the money and policy at the counter',
    hrefs: [
      '/restaurant-admin/staffs',
      '/restaurant-admin/attendance',
      '/restaurant-admin/operations',
      '/restaurant-admin/printers',
      '/restaurant-admin/cameras',
      '/restaurant-admin/cash-drawer',
      '/restaurant-admin/credit',
      '/restaurant-admin/discounts',
    ],
  },
  {
    key: 'inventory',
    title: 'Inventory',
    blurb: 'Purchasing, stock, recipes and cost control',
    hrefs: null,
  },
  {
    key: 'website',
    title: 'Website',
    blurb: 'Your public pages and address',
    hrefs: [
      '/restaurant-admin/about',
      '/restaurant-admin/services',
      '/restaurant-admin/custom-domain',
    ],
  },
  {
    key: 'support',
    title: 'Help & Support',
    blurb: 'Get unstuck',
    hrefs: ['/restaurant-admin/support'],
  },
  {
    key: 'account',
    title: 'Account',
    blurb: 'Your plan and restaurant settings',
    hrefs: [
      '/restaurant-admin/subscription',
      '/restaurant-admin/subscription/history',
      '/restaurant-admin/settings',
    ],
  },
];

// ── Inventory sub-groups ────────────────────────────────────────────────────

/**
 * Inventory sub-groups.
 *
 * Inventory is by far the biggest section (sixteen pages), and one flat list
 * buries everything below the first screen. These six groups keep related pages
 * together and let each one fold away in the sidebar; the hub renders the same
 * groups as columns.
 */
export interface InventorySubGroupSpec {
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
export const INVENTORY_GROUP_PREFIX = 'inventory/';

export const INVENTORY_SUB_GROUPS: InventorySubGroupSpec[] = [
  {
    label: 'Overview',
    defaultOpen: true,
    hrefs: [INVENTORY_HREF_PREFIX],
  },
  {
    label: 'Stock',
    hrefs: [
      `${INVENTORY_HREF_PREFIX}/stock`,
      `${INVENTORY_HREF_PREFIX}/alerts`,
      `${INVENTORY_HREF_PREFIX}/stock-counts`,
      `${INVENTORY_HREF_PREFIX}/transfers`,
    ],
  },
  {
    label: 'Purchasing',
    hrefs: [
      `${INVENTORY_HREF_PREFIX}/purchase-orders`,
      `${INVENTORY_HREF_PREFIX}/receiving`,
      `${INVENTORY_HREF_PREFIX}/suppliers`,
    ],
  },
  {
    label: 'Operations',
    hrefs: [`${INVENTORY_HREF_PREFIX}/wastage`, `${INVENTORY_HREF_PREFIX}/recipes`],
  },
  {
    label: 'Catalog',
    hrefs: [
      `${INVENTORY_HREF_PREFIX}/items`,
      `${INVENTORY_HREF_PREFIX}/categories`,
      `${INVENTORY_HREF_PREFIX}/units`,
    ],
  },
  {
    label: 'Insights',
    hrefs: [
      `${INVENTORY_HREF_PREFIX}/reports`,
      `${INVENTORY_HREF_PREFIX}/valuation`,
      `${INVENTORY_HREF_PREFIX}/audit`,
    ],
  },
];

/** A built inventory sub-group: its fold key plus the items this role can see. */
export interface InventoryGroup {
  key: string;
  label: string;
  defaultOpen: boolean;
  items: AdminNavItem[];
}

/**
 * Attach the visible inventory items to their sub-groups.
 *
 * A visible item none of the specs list would otherwise vanish (its group would
 * render nothing), so those land in a trailing "More" group.
 */
export function buildInventoryGroups(visibleItems: AdminNavItem[]): InventoryGroup[] {
  const byHref = new Map(visibleItems.map((item) => [item.href, item]));
  const placed = new Set<string>();

  const groups: InventoryGroup[] = INVENTORY_SUB_GROUPS.map((spec) => {
    const items = spec.hrefs
      .map((href) => byHref.get(href))
      .filter((item): item is AdminNavItem => item !== undefined);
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

// ── Access rules ────────────────────────────────────────────────────────────

/**
 * The slice of `useAuth()` these rules need.
 *
 * `permissions` is deliberately loose: the profile type lists concrete keys, and
 * a flag added to the API before the frontend type must still be readable here
 * rather than failing the build.
 */
export interface AdminNavUser {
  role?: string | null;
  permissions?: object | null;
}

/**
 * Does the plan include this feature?
 *
 * `null` means "unlimited", which counts as included; a missing key is unknown
 * and is treated as *not* included so a page never leaks onto a cheaper plan.
 * Callers must only gate when the limits actually loaded — see
 * `planLimitsKnown`.
 */
export function planHasFeature(
  limits: Record<string, unknown> | null | undefined,
  feature: string,
): boolean {
  const val = limits?.[feature];
  if (val === null || val === undefined) return val === null; // null = unlimited = supported
  if (typeof val === 'number') return val > 0;
  return Boolean(val);
}

/** True once the plan limits have actually loaded (an empty object means the
 *  endpoint failed, and gating on it would hide half the nav). */
export function planLimitsKnown(limits: Record<string, unknown> | null | undefined): boolean {
  return Boolean(limits && Object.keys(limits).length > 0);
}

/** The plan feature an item needs, if any. Inventory is gated by href prefix
 *  rather than a `featureKey` on all sixteen items, so a page added later cannot
 *  ship visible on a plan that does not pay for the module. */
export function navItemPlanFeature(item: AdminNavItem): string | null {
  if (item.featureKey) return item.featureKey;
  if (item.href.startsWith(INVENTORY_HREF_PREFIX)) return 'inventory_enabled';
  return null;
}

/** Role + brand + permission checks — everything except the subscription plan. */
function passesRoleAccess(
  item: AdminNavItem,
  user: AdminNavUser | null,
  isBrandOwner: boolean,
): boolean {
  const userRole = user?.role?.toLowerCase();

  // brandOnly items are hidden from branch managers and staff. The role is a
  // synchronous fallback for the async restaurant fetch that sets
  // isBrandOwner; we deliberately do not wait for `profileLoading`, because that
  // showed every brand-only page to non-brand-owners while it loaded.
  if (item.brandOnly && !isBrandOwner) {
    if (userRole !== 'owner' && userRole !== 'admin' && userRole !== 'super_admin') return false;
  }

  // Owner/admin only, whatever a permission key would say. Checked before the
  // staff list below so no role can reach these items by another route.
  if (
    item.adminOnly &&
    userRole !== 'owner' &&
    userRole !== 'admin' &&
    userRole !== 'super_admin'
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
      INVENTORY_HREF_PREFIX,
      `${INVENTORY_HREF_PREFIX}/stock`,
      `${INVENTORY_HREF_PREFIX}/alerts`,
      `${INVENTORY_HREF_PREFIX}/wastage`,
      `${INVENTORY_HREF_PREFIX}/stock-counts`,
      `${INVENTORY_HREF_PREFIX}/transfers`,
      `${INVENTORY_HREF_PREFIX}/receiving`,
    ].includes(item.href);
  }

  // Every other role must be admin family. Without this guard an unrecognised
  // role fell through to the `permissionKey: null` items below and inherited
  // the whole admin nav — content, website, plans and subscription included.
  if (!userRole || !ADMIN_FAMILY_ROLES.includes(userRole)) return false;

  if (item.permissionKey === null) return true;
  if (!user) return false;
  if (userRole === 'owner' || userRole === 'admin' || userRole === 'branch_manager') return true;
  const permissions = (user.permissions ?? {}) as Record<string, boolean | undefined>;
  return permissions[item.permissionKey] === true;
}

export interface AdminNavAccess {
  /** Everything this user may actually open (role, brand and plan all pass). */
  visible: AdminNavItem[];
  /** Items the *plan* blocks while everything else allows them — the dashboard
   *  hub offers these as "upgrade" links. */
  locked: AdminNavItem[];
}

/**
 * Split the nav into what this user can open and what only their plan blocks.
 *
 * `isLoading` returns empty lists rather than a flash of the full nav — the
 * profile arrives a moment after mount, and rendering everything first made
 * brand-only pages appear in the sidebar for non-brand-owners.
 */
export function resolveAdminNav({
  currentUser,
  isBrandOwner,
  isLoading,
  planLimits,
  items = ADMIN_NAV_ITEMS,
}: {
  currentUser: AdminNavUser | null;
  isBrandOwner: boolean;
  isLoading?: boolean;
  planLimits?: Record<string, unknown> | null;
  items?: AdminNavItem[];
}): AdminNavAccess {
  if (isLoading) return { visible: [], locked: [] };

  const gating = planLimitsKnown(planLimits);
  const allowed = items.filter((item) => passesRoleAccess(item, currentUser, isBrandOwner));

  const visible: AdminNavItem[] = [];
  const locked: AdminNavItem[] = [];
  for (const item of allowed) {
    const feature = navItemPlanFeature(item);
    if (gating && feature && !planHasFeature(planLimits, feature)) {
      locked.push(item);
    } else {
      visible.push(item);
    }
  }

  return { visible, locked };
}

// ── Section views ───────────────────────────────────────────────────────────

export interface AdminNavSectionView {
  key: string;
  title: string;
  blurb: string;
  items: AdminNavItem[];
  /** Set for the inventory section only. */
  groups?: InventoryGroup[];
}

/**
 * Arrange the items this user can see into the display sections.
 *
 * Sections with nothing visible in them are dropped, and any visible item no
 * section lists is collected into a trailing "More" section, so the hub can
 * always say it shows every page the user has.
 */
export function buildAdminNavSections(visibleItems: AdminNavItem[]): AdminNavSectionView[] {
  const byHref = new Map(visibleItems.map((item) => [item.href, item]));
  const placed = new Set<string>();

  const views: AdminNavSectionView[] = [];

  for (const section of ADMIN_NAV_SECTIONS) {
    if (section.hrefs === null) {
      // The inventory module: keep every visible inventory page in the flat
      // list (the sidebar's icon rail uses it) and sub-group it for display.
      const items = visibleItems.filter((item) => item.href.startsWith(INVENTORY_HREF_PREFIX));
      items.forEach((item) => placed.add(item.href));
      if (items.length === 0) continue;
      views.push({
        key: section.key,
        title: section.title,
        blurb: section.blurb,
        items,
        groups: buildInventoryGroups(items),
      });
      continue;
    }

    const items = section.hrefs
      .map((href) => byHref.get(href))
      .filter((item): item is AdminNavItem => item !== undefined);
    items.forEach((item) => placed.add(item.href));
    if (items.length === 0) continue;
    views.push({ key: section.key, title: section.title, blurb: section.blurb, items });
  }

  const unlisted = visibleItems.filter((item) => !placed.has(item.href));
  if (unlisted.length > 0) {
    views.push({
      key: 'more',
      title: 'More',
      blurb: 'Everything else you can open',
      items: unlisted,
    });
  }

  return views;
}

/**
 * Is this nav item the page we are on?
 *
 * Sub-pages match, but only the most *specific* item may be active — otherwise
 * /restaurant-admin/menu/qr would also highlight Menu Management.
 */
export function isAdminNavItemActive(
  pathname: string,
  item: AdminNavItem,
  allItems: AdminNavItem[] = ADMIN_NAV_ITEMS,
): boolean {
  if (item.exact) return pathname === item.href;
  if (item.href === '/restaurant-admin') return pathname === item.href;
  if (pathname === item.href) return true;

  const base = item.href.endsWith('/') ? item.href : `${item.href}/`;
  if (!pathname.startsWith(base)) return false;

  return !allItems.some(
    (other) =>
      other.href !== item.href &&
      other.href.length > item.href.length &&
      (pathname === other.href ||
        pathname.startsWith(other.href.endsWith('/') ? other.href : `${other.href}/`)),
  );
}
