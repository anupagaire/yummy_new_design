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

/**
 * Roles that get the lightweight workforce sidebar instead of the admin one.
 * The route each one owns lives in `WORKSPACE_ROUTE_ROLES`, and
 * `middleware.ts` reads both that and the `role` cookie.
 */
export type WorkforceRole = 'kitchen' | 'waiter' | 'billing' | 'staff';

export const WORKFORCE_ROLES: WorkforceRole[] = ['kitchen', 'waiter', 'billing', 'staff'];

/** True when the role renders the workforce shell. */
export function isWorkforceRole(role: string | undefined | null): role is WorkforceRole {
  return WORKFORCE_ROLES.includes((role ?? '').toLowerCase() as WorkforceRole);
}


export const WORKSPACE_BOARD_LABEL: Record<WorkforceRole, { own: string; board: string }> = {
  kitchen: { own: 'Kitchen Display', board: 'Kitchen Display' },
  waiter: { own: 'Orders', board: 'Waiter Display' },
  billing: { own: 'Billing Dashboard', board: 'Billing Dashboard' },
  staff: { own: 'Orders', board: 'Orders' },
};


export const ROLE_COOKIE_MAX_AGE = 86400;


export function persistRoleCookie(me: unknown): void {
  if (typeof document === 'undefined') return;
  const profile = me as
    | { role?: string; roles?: { name?: string | null }[]; restaurant?: unknown }
    | null
    | undefined;
  if (!profile) return;

  const names = (profile.roles ?? []).map((r) => r?.name ?? '');
  // `role` is not part of the API payload today (roles[] is), but honour it if
  // a future serializer starts sending it.
  const role = profile.role || resolvePrimaryRole(names, Boolean(profile.restaurant));
  if (!role) return;

  document.cookie = `role=${role}; path=/; max-age=${ROLE_COOKIE_MAX_AGE}; SameSite=Lax`;
}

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
      return '/staff';
    default:
      return '/restaurant-admin';
  }
}

/** Routes that belong to a single workspace (used by middleware + guards). */
export const WORKSPACE_ROUTES: Record<string, AppRole[]> = {
  '/kitchen': ['kitchen'],
  '/waiter': ['waiter'],
  '/billing': ['billing'],
  '/staff': ['staff'],
};


export const WORKSPACE_ROUTE_ROLES: Record<string, AppRole[]> = {
  '/kitchen': ['kitchen', 'billing', 'admin', 'branch_manager', 'staff'],
  '/waiter': ['waiter', 'billing', 'admin', 'branch_manager', 'staff'],
  '/billing': ['billing', 'admin', 'branch_manager', 'staff'],
  '/staff': ['staff'],
};

/** Roles allowed on a workspace route (empty array when it is not one). */
export function rolesForPath(pathname: string): AppRole[] {
  const match = Object.keys(WORKSPACE_ROUTE_ROLES).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  return match ? WORKSPACE_ROUTE_ROLES[match] : [];
}

/** True when this role may open the given workspace route. */
export function canOpenWorkspaceRoute(
  role: string | undefined | null,
  pathname: string,
): boolean {
  const allowed = rolesForPath(pathname);
  if (allowed.length === 0) return true;
  return allowed.includes((role ?? '').toLowerCase() as AppRole);
}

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

/**
 * Who may watch CCTV: the owner and the admins they appoint, nobody else.
 *
 * A branch manager passes every outlet-policy check (`operationsSettings`), so
 * cameras are not a permission key — they are a rule of their own, and the
 * exception is deliberate: the camera wall shows the counter, the till and the
 * safe, and the boards are shared screens in the middle of the outlet.
 *
 * Mirrors `cctv.views.user_can_view_cameras`, which is the enforcement point;
 * this only keeps the camera panel off somebody else's board.
 */
export function canSeeCameras(role: string | undefined | null): boolean {
  return ['owner', 'admin', 'super_admin'].includes((role ?? '').toLowerCase());
}

/**
 * Roles the edge middleware lets through to `/restaurant-admin/*`.
 *
 * Kitchen/Waiter/Billing are pushed to their own boards, `staff` is sent to
 * `/staff`, and a super admin to `/super-admin` — so a `/restaurant-admin/...`
 * link is a dead end for every other role. Shared components that appear on a
 * workspace screen as well as an admin one (the printer chip, the settle panel,
 * the subscription guard) use this to render a plain label instead of a link
 * that would only bounce the operator back to their own board.
 *
 * Mirrors the `isAdminRoute` rules in `middleware.ts`.
 */
export function canOpenAdminArea(role: string | undefined | null): boolean {
  return ['owner', 'admin', 'branch_manager'].includes((role ?? '').toLowerCase());
}
