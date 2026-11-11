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
  /** May this account settle a bill as credit (pay later)? */
  can_settle_on_credit: boolean;
  is_self: boolean;
}

export interface DiscountPolicy {
  restaurant: number;
  restaurant_name: string;
  default_max_discount_percent: string;
  is_manager: boolean;
  can_apply_discounts: boolean;
  /** Whether *this* account may settle on credit (pay later). */
  can_settle_on_credit: boolean;
  my_max_discount_percent: string;
  staff: StaffDiscountRow[];
}

/** Outlet default + every staff cap (managers) or just your own limit. */
export async function fetchStaffDiscounts(): Promise<DiscountPolicy> {
  const data = await requestJson('/api/v1/staff-discounts/');
  return unwrap<DiscountPolicy>(data);
}

/** Allow or block credit (pay later) settlement for one account. */
export async function setStaffCreditAccess(
  userId: number,
  allowed: boolean,
): Promise<{ can_settle_on_credit: boolean }> {
  const data = await requestJson('/api/v1/staff-discounts/', {
    method: 'PATCH',
    body: JSON.stringify({ user: userId, can_settle_on_credit: allowed }),
  });
  return unwrap(data);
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
  /**
   * Closed by the midnight sweep, not by a person: no counted amount and no
   * variance. Shown separately so an unreconciled till is never read as one
   * that balanced.
   */
  auto_closed: boolean;
  cash_sales: string;
  non_cash_sales: string;
  /** Cash collected against old credit (pay later) tabs during this shift. */
  credit_cash_collected: string;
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
  /** Repayments collected against credit tabs during the window. */
  credit_collected_total: string;
  credit_collected_cash_total: string;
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
  {
    value: 'credit',
    label: 'Credit (pay later)',
    hint:
      'Closes the slip without collecting money. The total is added to the ' +
      'customer\u2019s credit account so you can collect it later — it never ' +
      'enters the cash drawer.',
  },
];

// ── Credit (pay later) ───────────────────────────────────────────────────

export interface CreditAccountRow {
  id: number;
  restaurant: number;
  name: string;
  phone: string;
  notes: string;
  is_active: boolean;
  charged: string;
  paid: string;
  /** What the customer still owes (negative when they overpaid). */
  outstanding: string;
  last_activity: string | null;
  created_on: string;
  updated_on: string;
}

export interface CreditEntryRow {
  id: number;
  kind: 'charge' | 'payment';
  kind_label: string;
  amount: string;
  order: number | null;
  payment_method: string;
  payment_method_label: string;
  drawer_session: number | null;
  reference: string;
  note: string;
  recorded_by: number | null;
  recorded_by_name: string;
  created_on: string;
}

export interface CreditAccountDetail extends CreditAccountRow {
  entries: CreditEntryRow[];
}

export interface CreditSummary {
  restaurant: number;
  date_from: string | null;
  date_to: string | null;
  credit_given_total: string;
  collected_total: string;
  collected_cash_total: string;
  collected_by_method: Record<string, string>;
  /** Owed *to you* — positive balances only, never netted with advances. */
  outstanding_total: string;
  debtor_count: number;
  /** Money held for customers who paid past their tab (their overpayment). */
  advance_total: string;
  advance_count: number;
  top_debtors: { account_id: number; name: string; outstanding: string }[];
}

/** Search credit tabs by name or phone (also powers the settle picker). */
export async function fetchCreditAccounts(params: {
  query?: string;
  outstandingOnly?: boolean;
  /**
   * Outlet to search. Only needed by accounts that are not attached to one
   * (super admins) — everyone else resolves from their own profile, and the
   * `branch=` scope `apiFetch` adds keeps winning for them.
   */
  restaurantId?: number;
} = {}): Promise<CreditAccountRow[]> {
  const query = new URLSearchParams();
  if (params.query) query.set('q', params.query);
  if (params.outstandingOnly) query.set('outstanding_only', '1');
  if (params.restaurantId) query.set('restaurant', String(params.restaurantId));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const data = await requestJson(`/api/v1/credit-accounts/${suffix}`);
  return unwrap<{ results: CreditAccountRow[] }>(data).results;
}

export async function fetchCreditAccount(id: number): Promise<CreditAccountDetail> {
  const data = await requestJson(`/api/v1/credit-accounts/${id}/`);
  return unwrap<CreditAccountDetail>(data);
}

/** Open a tab for a customer without settling anything yet. */
export async function createCreditAccount(input: {
  name: string;
  phone: string;
  notes?: string;
}): Promise<CreditAccountRow> {
  const data = await requestJson('/api/v1/credit-accounts/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return unwrap<CreditAccountRow>(data);
}

/** Record money received against a tab. Cash needs an open drawer. */
export async function recordCreditPayment(
  accountId: number,
  input: { amount: string | number; payment_method?: string; reference?: string; note?: string },
): Promise<{ entry: CreditEntryRow; outstanding: string }> {
  const data = await requestJson(`/api/v1/credit-accounts/${accountId}/payments/`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return unwrap(data);
}

/** Who owes how much, plus what was given/collected in a window. */
export async function fetchCreditSummary(params: {
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<CreditSummary> {
  const query = new URLSearchParams();
  if (params.dateFrom) query.set('date_from', params.dateFrom);
  if (params.dateTo) query.set('date_to', params.dateTo);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const data = await requestJson(`/api/v1/credit-accounts/summary/${suffix}`);
  return unwrap<CreditSummary>(data);
}

export function formatMoney(value: string | number | null | undefined): string {
  const amount = typeof value === 'number' ? value : parseFloat(String(value ?? '0'));
  if (!Number.isFinite(amount)) return '0.00';
  return amount.toFixed(2);
}
