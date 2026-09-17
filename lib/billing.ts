'use client';

/**
 * Client helpers for the billing money features: per-staff discount limits and
 * the cash drawer (shift reconciliation).
 *
 * Mirrors `lib/orderWorkflow.ts` conventions — `apiFetch` (so the JWT, refresh
 * and branch scoping are handled once) plus the shared error unwrapping, which
 * the backend wraps as `{success, message, errors}`.
 */

import { requestJson, unwrap } from './orderWorkflow';

// ── Discounts ────────────────────────────────────────────────────────────

export interface StaffDiscountRow {
  id: number;
  name: string;
  email: string;
  roles: string[];
  restaurant: number | null;
  restaurant_name: string;
  /** The account's own cap, or null when it inherits the outlet default. */
  max_discount_percent: string | null;
  /** What actually applies (own cap, else the outlet default). */
  effective_max_discount_percent: string;
  is_self: boolean;
}

export interface DiscountPolicy {
  restaurant: number;
  restaurant_name: string;
  default_max_discount_percent: string;
  is_manager: boolean;
  can_apply_discounts: boolean;
  my_max_discount_percent: string;
  staff: StaffDiscountRow[];
}

/** Outlet default + every staff cap (managers) or just your own limit. */
export async function fetchStaffDiscounts(): Promise<DiscountPolicy> {
  const data = await requestJson('/api/v1/staff-discounts/');
  return unwrap<DiscountPolicy>(data);
}

/** Set one account's personal cap. Pass null to fall back to the default. */
export async function setStaffDiscount(
  userId: number,
  maxPercent: number | string | null,
): Promise<{ max_discount_percent: string | null; effective_max_discount_percent: string }> {
  const data = await requestJson('/api/v1/staff-discounts/', {
    method: 'PATCH',
    body: JSON.stringify({ user: userId, max_discount_percent: maxPercent }),
  });
  return unwrap(data);
}

/** Set the outlet-level default cap for accounts with no personal cap. */
export async function setOutletDefaultDiscount(
  maxPercent: number | string,
): Promise<{ default_max_discount_percent: string }> {
  const data = await requestJson('/api/v1/staff-discounts/', {
    method: 'PATCH',
    body: JSON.stringify({ default_max_discount_percent: maxPercent }),
  });
  return unwrap(data);
}

// ── Cash drawer ──────────────────────────────────────────────────────────

export interface CashDrawerSession {
  id: number;
  restaurant: number;
  opened_by: number | null;
  opened_by_name: string;
  opened_at: string;
  opening_float: string;
  opening_float_source: 'previous_session' | 'explicit' | 'default' | '';
  previous_session: number | null;
  closed_by: number | null;
  closed_by_name: string;
  closed_at: string | null;
  counted_cash: string | null;
  expected_cash: string;
  live_expected_cash: string;
  variance: string | null;
  notes: string;
  status: 'open' | 'closed';
  status_label: string;
  cash_sales: string;
  non_cash_sales: string;
  order_count: number;
}

export interface DrawerCurrent {
  restaurant: number;
  session: CashDrawerSession | null;
  /** Opening float to offer: the previous session's closing counted cash. */
  suggested_opening_float: string;
  suggested_source: 'previous_session' | 'explicit' | 'default' | '';
  previous_session_id: number | null;
  previous_closing_cash: string | null;
  can_use_drawer: boolean;
  can_manage_drawer: boolean;
  server_now: string;
}

export interface DrawerSummary {
  restaurant: number;
  date_from: string | null;
  date_to: string | null;
  sessions: CashDrawerSession[];
  session_count: number;
  open_sessions: number;
  settled_total: string;
  cash_total: string;
  online_total: string;
  card_total: string;
  wallet_total: string;
  credit_total: string;
  unset_total: string;
  by_method: Record<string, string>;
  discount_total: string;
  variance_total: string;
  opening_float_total: string;
  counted_cash_total: string;
}

export async function fetchDrawerCurrent(): Promise<DrawerCurrent> {
  const data = await requestJson('/api/v1/cash-drawer/current/');
  return unwrap<DrawerCurrent>(data);
}

/** Open a shift. Omit `openingFloat` to carry forward the last closing cash. */
export async function openDrawer(
  openingFloat?: number | string,
  notes = '',
): Promise<CashDrawerSession> {
  const body: Record<string, unknown> = {};
  if (openingFloat !== undefined && openingFloat !== null && openingFloat !== '') {
    body.opening_float = openingFloat;
  }
  if (notes) body.notes = notes;
  const data = await requestJson('/api/v1/cash-drawer/open/', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return unwrap<CashDrawerSession>(data);
}

export async function closeDrawer(
  sessionId: number,
  countedCash: number | string,
  notes = '',
): Promise<CashDrawerSession> {
  const data = await requestJson(`/api/v1/cash-drawer/${sessionId}/close/`, {
    method: 'POST',
    body: JSON.stringify({ counted_cash: countedCash, notes }),
  });
  return unwrap<CashDrawerSession>(data);
}

export async function fetchDrawerSessions(params: {
  dateFrom?: string;
  dateTo?: string;
  pageSize?: number;
} = {}): Promise<CashDrawerSession[]> {
  const query = new URLSearchParams();
  if (params.dateFrom) query.set('date_from', params.dateFrom);
  if (params.dateTo) query.set('date_to', params.dateTo);
  query.set('page_size', String(params.pageSize ?? 50));
  const data = await requestJson(`/api/v1/cash-drawer/?${query.toString()}`);
  // The list endpoint is paginated; accept the bare array too so a
  // `pagination_class = None` view keeps working.
  const payload = unwrap<CashDrawerSession[] | { results?: CashDrawerSession[] }>(data);
  return Array.isArray(payload) ? payload : (payload?.results ?? []);
}

/** Cash vs online totals, discounts and drawer variance for a window. */
export async function fetchDrawerSummary(params: {
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<DrawerSummary> {
  const query = new URLSearchParams();
  if (params.dateFrom) query.set('date_from', params.dateFrom);
  if (params.dateTo) query.set('date_to', params.dateTo);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const data = await requestJson(`/api/v1/cash-drawer/summary/${suffix}`);
  return unwrap<DrawerSummary>(data);
}

export const PAYMENT_METHODS: { value: string; label: string; hint: string }[] = [
  { value: 'cash', label: 'Cash', hint: 'Counts into the drawer for this shift.' },
  { value: 'online', label: 'Online', hint: 'eSewa / Khalti / bank transfer.' },
  { value: 'card', label: 'Card', hint: 'POS / card terminal.' },
  { value: 'wallet', label: 'Wallet', hint: 'Digital wallet payment.' },
  { value: 'credit', label: 'Credit', hint: 'Pay later — settles the slip, not the cash.' },
];

export function formatMoney(value: string | number | null | undefined): string {
  const amount = typeof value === 'number' ? value : parseFloat(String(value ?? '0'));
  if (!Number.isFinite(amount)) return '0.00';
  return amount.toFixed(2);
}
