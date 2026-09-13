import { apiFetch } from '@/lib/api';
import { subscriptionsApi, type CurrentSubscription } from '@/lib/subscription-api';

// ─── Branch types ────────────────────────────────────────────────────────────

export interface Branch {
  id: number;
  name: string;
  address: string;
  city: string;
  zip: string;
  latitude: number | null;
  longitude: number | null;
  availability: string | null;
  table_count: number | null;
  room_count: number | null;
  venue_type: 'restaurant' | 'hotel';
  status: boolean;
  created_on: string;
  updated_on: string;
  /**
   * The brand's own (main) location. Only present when the list was fetched
   * with `includeRoot` — the branch-management UI keeps it out of its list.
   */
  is_root?: boolean;
}

// ─── Plan support helpers ─────────────────────────────────────────────────────

/** Cached subscription state so multiple callers avoid redundant fetches. */
let _subCache: CurrentSubscription | null = null;
let _subCacheTime = 0;
const SUB_CACHE_TTL = 60_000;

/**
 * Return the current subscription (with a 60 s client-side cache).
 * Safe to call from any page — errors are swallowed and treated as "no plan".
 */
async function getCurrentSub(): Promise<CurrentSubscription | null> {
  const now = Date.now();
  if (_subCache && now - _subCacheTime < SUB_CACHE_TTL) return _subCache;
  try {
    // Use raw fetch to avoid appendBranchParam adding ?branch=<id>
    const BASE = process.env.NEXT_PUBLIC_API_URL ?? '';
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
    const res = await fetch(`${BASE}/api/v1/subscription/subscriptions/current/`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const data = await res.json();
    _subCache = data;
    _subCacheTime = now;
    return data;
  } catch (err) {
    return null;
  }
}

/**
 * Check whether the current subscription includes a given feature.
 *
 * `feature` is a key in the plan's `limits` JSON (e.g. `"branches"`,
 * `"custom_domain"`).  The Premium/Enterprise plan sets `max_branches: null`
 * (unlimited) — any truthy value means the feature is enabled.
 */export async function planSupports(feature: string): Promise<boolean> {
  const sub = await getCurrentSub();
  if (!sub?.current_subscription?.plan) return false;
  const limits =
    typeof sub.current_subscription.plan.limits === 'string'
      ? JSON.parse(sub.current_subscription.plan.limits)
      : sub.current_subscription.plan.limits ?? {};
  // null means unlimited (e.g. max_branches: null) — feature is on
  const value = limits[feature];
  if (value === null || value === undefined) return value === null;
  // Numeric: 0 = feature off, >0 = on
  if (typeof value === 'number') return value > 0;
  // Boolean
  return Boolean(value);
}

/** Convenience: does the current plan support multi-branch? */
export async function planSupportsBranches(): Promise<boolean> {
  return planSupports('max_branches');
}

// ─── Branches API ────────────────────────────────────────────────────────────

/** Fetch branches for the current brand (or the single branch for a manager).
 *
 * Pass `includeRoot` to also get the brand's own (main) location as the first
 * entry (`is_root: true`). Used by the staff form/reassign picker so a
 * single-location restaurant can still assign staff to "Main Branch".
 */
export async function fetchBranches(
  opts: { includeRoot?: boolean } = {},
): Promise<Branch[]> {
  const qs = opts.includeRoot ? '?include_root=1' : '';
  const res = await apiFetch(`/api/v1/restaurant/branches/${qs}`);
  if (!res.ok) throw new Error('Failed to fetch branches');
  const data = await res.json();
  return Array.isArray(data) ? data : data.results ?? [];
}

/** Create a new branch under the current brand. */
export async function createBranch(body: {
  name: string;
  address: string;
  city: string;
  zip?: string;
  latitude?: number | null;
  longitude?: number | null;
  availability?: string | null;
  table_count?: number | null;
  room_count?: number | null;
  venue_type?: 'restaurant' | 'hotel';
}): Promise<Branch> {
  const res = await apiFetch('/api/v1/restaurant/branches/', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? err.errors?.detail ?? JSON.stringify(err));
  }
  return res.json();
}

/** Update an existing branch. */
export async function updateBranch(
  id: number,
  body: Partial<Omit<Branch, 'id' | 'created_on' | 'updated_on'>>,
): Promise<Branch> {
  const res = await apiFetch(`/api/v1/restaurant/${id}/branches/`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? err.errors?.detail ?? JSON.stringify(err));
  }
  return res.json();
}

/** Soft-deactivate a branch (status=False + tokens disabled). */
export async function deactivateBranch(id: number): Promise<void> {
  const res = await apiFetch(`/api/v1/restaurant/${id}/branches/`, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? JSON.stringify(err));
  }
}

/** Reactivate a previously deactivated branch (status=True). */
export async function activateBranch(id: number): Promise<Branch> {
  const res = await apiFetch(`/api/v1/restaurant/${id}/branches/`, {
    method: 'PATCH',
    body: JSON.stringify({ status: true }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? JSON.stringify(err));
  }
  return res.json();
}

/** Permanently delete a branch and all its data (requires typed name confirmation). */
export async function deleteBranch(id: number, confirmName: string): Promise<void> {
  const res = await apiFetch(`/api/v1/restaurant/branches/${id}/hard-delete/`, {
    method: 'POST',
    body: JSON.stringify({ confirm_name: confirmName }),
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? err.confirm_name ?? JSON.stringify(err));
  }
}

// ─── Branch Menu Availability (Enterprise) ───────────────────────────────────

export interface BranchAvailability {
  id: number;
  menu: number;
  branch: number;
  is_available: boolean;
  menu_name: string;
  branch_name: string;
  created_on: string;
  updated_on: string;
}

/** Fetch all branch availability rows for the brand. */
export async function fetchBranchAvailability(menuId?: number): Promise<BranchAvailability[]> {
  const qs = menuId ? `?menu=${menuId}` : '';
  const res = await apiFetch(`/api/v1/restaurant/branch-menu-availability/${qs}`);
  if (!res.ok) throw new Error('Failed to fetch branch availability');
  return res.json();
}

/** Toggle a single menu item's availability for a branch. */
export async function setBranchAvailability(
  menuId: number,
  branchId: number,
  isAvailable: boolean,
): Promise<BranchAvailability> {
  const res = await apiFetch('/api/v1/restaurant/branch-menu-availability/', {
    method: 'PATCH',
    body: JSON.stringify({ menu: menuId, branch: branchId, is_available: isAvailable }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? JSON.stringify(err));
  }
  return res.json();
}
