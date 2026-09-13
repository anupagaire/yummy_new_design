/**
 * Shared role resolution for the four operational workspaces.
 *
 * Kept dependency-free so it can be imported from server (middleware) and
 * client code alike. The same rules are mirrored on the backend, but the
 * backend is always the enforcement point — this file only decides routing
 * and what the UI may render.
 */

export type AppRole =
  | 'super_admin'
  | 'admin'
  | 'branch_manager'
  | 'kitchen'
  | 'waiter'
  | 'billing'
  | 'staff'
  | 'customer';

export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  branch_manager: 'Branch Manager',
  kitchen: 'Kitchen',
  waiter: 'Waiter',
  billing: 'Billing Counter',
  staff: 'Staff',
  customer: 'Customer',
};

/** Backend group names for the dedicated workspaces. */
export const WORKSPACE_GROUP = {
  kitchen: 'Kitchen',
  waiter: 'Waiter',
  billing: 'Billing Counter',
} as const;

/**
 * Derive the primary role from the backend's `roles[].name` list.
 * `hasRestaurant` distinguishes orphaned/enterprise accounts.
 */
export function resolvePrimaryRole(roleNames: string[], hasRestaurant = true): AppRole {
  const names = (roleNames || []).map((n) => (n ?? '').toLowerCase());
  const has = (needle: string) => names.some((n) => n.includes(needle));

  if (has('super')) return 'super_admin';
  if (has('admin')) return 'admin';
  if (has('branch') && has('manager')) return 'branch_manager';
  if (has('kitchen')) return 'kitchen';
  if (has('waiter')) return 'waiter';
  if (has('billing') || has('cashier') || has('dashboard')) return 'billing';
  if (has('staff')) return 'staff';
  if (has('customer')) return 'customer';
  // Unknown role: staff inside a restaurant, otherwise treat as customer.
  return hasRestaurant ? 'staff' : 'customer';
}

/** Landing page for each role. */
export function workspaceHome(role: string | undefined | null): string {
  switch ((role ?? '').toLowerCase()) {
    case 'super_admin':
      return '/super-admin';
    case 'customer':
      return '/customer';
    case 'kitchen':
      return '/kitchen';
    case 'waiter':
      return '/waiter';
    case 'billing':
      return '/billing';
    case 'staff':
      return '/restaurant-admin/orders';
    default:
      return '/restaurant-admin';
  }
}

/** Routes that belong to a single workspace (used by middleware + guards). */
export const WORKSPACE_ROUTES: Record<string, AppRole[]> = {
  '/kitchen': ['kitchen'],
  '/waiter': ['waiter'],
  '/billing': ['billing'],
};

/** True when the role belongs to one of the operational workspaces. */
export function isWorkspaceRole(role: string | undefined | null): boolean {
  return ['kitchen', 'waiter', 'billing'].includes((role ?? '').toLowerCase());
}

/**
 * Price/revenue visibility rules (mirrors `restaurant/permissions.py`).
 * Kitchen and Waiter never see prices; Billing sees prices but not revenue.
 * Anything unknown defaults to visible so custom roles are not locked out.
 */
export function canSeePrices(role: string | undefined | null): boolean {
  const r = (role ?? '').toLowerCase();
  if (['kitchen', 'waiter'].includes(r)) return false;
  return true;
}

export function canSeeRevenue(role: string | undefined | null): boolean {
  const r = (role ?? '').toLowerCase();
  if (['kitchen', 'waiter', 'billing'].includes(r)) return false;
  return true;
}
