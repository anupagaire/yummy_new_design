'use client';

/**
 * Client helpers + types for the kitchen → waiter → billing order workflow.
 *
 * All price fields are optional here because the backend strips them for
 * Kitchen/Waiter accounts; the UI simply never renders what it does not get.
 */

import { apiFetch } from './api';

export interface WorkflowMenuSummary {
  id: number;
  name: string;
  is_veg?: boolean | null;
  status?: boolean;
  photos?: { id: number; photo_url: string }[];
}

export interface WorkflowOrderItem {
  id: number;
  menu?: WorkflowMenuSummary | null;
  quantity: number;
  notes?: string | null;
  custom_name?: string | null;
  display_name?: string | null;
  options?: { option_name?: string }[];
  /** True when staff set a one-off price for this line (shows a CUSTOM tag). */
  is_custom_price?: boolean;
  /** Price is absent for Kitchen/Waiter payloads. */
  price_at_order?: string;
  subtotal?: string | number;
  batch_id: number;
  batch_status: string;
  batch_status_display?: string;
}

export interface WorkflowBatch {
  batch_id: number;
  batch_status: string;
  batch_status_display?: string;
  items: { id: number; menu_name: string; quantity: number; subtotal?: string; is_custom_price?: boolean }[];
  subtotal?: string;
}

export interface WorkflowOrder {
  id: number;
  restaurant: number;
  table_number?: string | null;
  room_number?: string | null;
  venue_type?: string;
  location_type?: 'table' | 'room';
  status: string;
  status_display?: string;
  items: WorkflowOrderItem[];
  batches?: WorkflowBatch[];
  customer_name?: string | null;
  notes?: string | null;
  created_by_staff?: boolean;
  created_on: string;
  updated_on?: string;

  // Workflow / countdown
  prep_time_minutes?: number | null;
  accepted_at?: string | null;
  estimated_ready_at?: string | null;
  ready_at?: string | null;
  assigned_waiter?: number | null;
  assigned_waiter_name?: string | null;
  served_at?: string | null;
  seconds_remaining?: number | null;
  server_now?: string | null;
  can_cancel?: boolean;
  can_cancel_reason?: string;
  can_call_waiter?: boolean;
  can_call_waiter_reason?: string;

  // Present only for price-visible roles (admin/billing).
  total_price?: string;
  is_billed?: boolean;
  billed_at?: string | null;
  bill_number?: string | null;
  /** Some batch has never been sent to the kitchen (drives "Send to kitchen"). */
  needs_kitchen_ticket?: boolean;

  // ── Coverage / audit (see OPS_ORDER_FIELDS on the backend) ──
  /** Who settled the bill, when somebody did. */
  billed_by?: number | null;
  billed_by_name?: string | null;
  /** Last manual dispatch of this order to a role queue. */
  dispatched_at?: string | null;
  dispatched_for?: 'kitchen' | 'waiter' | 'billing' | '';
  /** Duty the last covered action stood in for ('kitchen' | 'waiter' | 'billing' | ''). */
  covered_for?: 'kitchen' | 'waiter' | 'billing' | '';
}

/** One row of an order's audit timeline. */
export interface OrderOperation {
  id: number;
  action:
    | 'dispatched'
    | 'nudged'
    | 'assigned'
    | 'claimed'
    | 'accepted'
    | 'ready'
    | 'served'
    | 'billed'
    | 'cancelled'
    | 'item_removed'
    | 'escalated';
  label: string;
  actor_id: number | null;
  actor_name: string;
  actor_role: string;
  covered_for: string;
  covered_label: string;
  note: string;
  metadata: Record<string, any>;
  created_on: string;
}

export interface PresenceUser {
  id: number;
  name: string;
  email: string;
  roles: string[];
  active_orders: number;
  last_seen_at: string | null;
}

export interface PresenceResponse {
  counts: Record<string, number>;
  users?: PresenceUser[];
  server_now?: string;
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; bg: string; color: string; border: string }
> = {
  pending: { label: 'New', bg: '#fef9c3', color: '#854d0e', border: 'rgba(133,77,14,0.3)' },
  confirmed: { label: 'Confirmed', bg: '#dbeafe', color: '#1d4ed8', border: 'rgba(29,78,216,0.3)' },
  preparing: { label: 'Preparing', bg: '#fef3c7', color: '#b45309', border: 'rgba(180,83,9,0.3)' },
  ready: { label: 'Ready', bg: '#d1fae5', color: '#065f46', border: 'rgba(6,95,70,0.3)' },
  delivered: { label: 'Served', bg: '#f0fdf4', color: '#16a34a', border: 'rgba(22,163,74,0.3)' },
  cancelled: { label: 'Cancelled', bg: '#fee2e2', color: '#991b1b', border: 'rgba(153,27,27,0.3)' },
  abandoned: { label: 'Abandoned', bg: '#f3f4f6', color: '#6b7280', border: 'rgba(107,114,128,0.3)' },
};

export function statusMeta(status: string) {
  return (
    ORDER_STATUS_META[status] ?? {
      label: status,
      bg: '#f3f4f6',
      color: '#374151',
      border: 'rgba(0,0,0,0.1)',
    }
  );
}

/** Pull a readable message out of the API's error envelope. */
export function extractApiError(data: unknown, fallback = 'Request failed.'): string {
  if (!data || typeof data !== 'object') return fallback;
  const anyData = data as Record<string, any>;
  if (typeof anyData.detail === 'string') return anyData.detail;
  if (typeof anyData.error === 'string') return anyData.error;
  const errors = anyData.errors;
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors)[0];
    if (typeof first === 'string') return first;
    if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
    if (first && typeof first === 'object') return extractApiError(first, fallback);
  }
  if (typeof anyData.message === 'string') return anyData.message;
  return fallback;
}

export async function requestJson(url: string, options: RequestInit = {}) {
  const res = await apiFetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    throw new Error(extractApiError(data, `Failed (${res.status})`));
  }
  return data;
}

export function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'data' in (data as Record<string, unknown>)) {
    const inner = (data as Record<string, unknown>).data;
    if (inner !== undefined && inner !== null) return inner as T;
  }
  return data as T;
}

// ── Order API ────────────────────────────────────────────────────────────

export async function fetchAdminOrders(params: {
  status?: string;
  assignedToMe?: boolean;
  /** Waiter "Unassigned / New" queue. */
  unassigned?: boolean;
  /** Live work queue: open + unbilled, never date-bounded (server-side). */
  active?: boolean;
  /** Explicit billed flag (billing history tabs). */
  isBilled?: boolean;
  pageSize?: number;
  /**
   * Server-resolved date window. The server applies this with the app timezone,
   * so a device clock in another timezone cannot hide (or invent) a day.
   */
  dateScope?: 'today' | 'yesterday' | '7d' | 'month' | 'all';
  /** Legacy explicit bounds (YYYY-MM-DD, interpreted server-local). */
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<WorkflowOrder[]> {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.assignedToMe) query.set('assigned_to', 'me');
  if (params.unassigned) query.set('unassigned', '1');
  if (params.active) query.set('active', '1');
  if (params.isBilled !== undefined) query.set('is_billed', params.isBilled ? '1' : '0');
  if (params.dateScope && params.dateScope !== 'all') query.set('date_scope', params.dateScope);
  if (params.dateFrom) query.set('created_after', params.dateFrom);
  if (params.dateTo) query.set('created_before', params.dateTo);
  query.set('page_size', String(params.pageSize ?? 50));
  query.set('ordering', '-created_on');

  const data = await requestJson(`/api/v1/admin/orders/?${query.toString()}`);
  const payload = unwrap<any>(data);
  return Array.isArray(payload) ? payload : (payload?.results ?? []);
}

export async function fetchAdminOrder(orderId: number): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/`);
  return unwrap<WorkflowOrder>(data);
}

/**
 * Remove one item from an order — only valid before the bill is generated.
 *
 * `item_id` goes in the query string because some proxies strip a DELETE body.
 */
export async function removeOrderItem(orderId: number, itemId: number): Promise<WorkflowOrder> {
  const data = await requestJson(
    `/api/v1/admin/orders/${orderId}/remove-item/?item_id=${itemId}`,
    { method: 'DELETE' },
  );
  return unwrap<WorkflowOrder>(data);
}

export async function acceptOrder(orderId: number, prepTimeMinutes: number): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/accept/`, {
    method: 'POST',
    body: JSON.stringify({ prep_time_minutes: prepTimeMinutes }),
  });
  return unwrap<WorkflowOrder>(data);
}

export async function setOrderStatus(
  orderId: number,
  status: string,
  batchId?: number,
): Promise<WorkflowOrder> {
  const body: Record<string, unknown> = { status };
  if (batchId != null) body.batch_id = batchId;
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  return unwrap<WorkflowOrder>(data);
}

export async function callWaiter(orderId: number): Promise<{ assigned_waiter: number }> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/call-waiter/`, {
    method: 'POST',
  });
  return unwrap<{ assigned_waiter: number }>(data);
}

export async function assignWaiter(orderId: number, waiterId?: number): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/assign-waiter/`, {
    method: 'POST',
    body: JSON.stringify(waiterId ? { waiter_id: waiterId } : {}),
  });
  return unwrap<WorkflowOrder>(data);
}

/** Waiter claims an unassigned order (fails if somebody else just took it). */
export async function claimOrder(orderId: number): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/claim/`, {
    method: 'POST',
  });
  return unwrap<WorkflowOrder>(data);
}

/** Printable bill payload for the billing counter.
 *
 * Read-only: printing a bill must never settle the order by itself (the API
 * used to do exactly that on this GET). Call `settleBill` after a successful
 * print, or `settleBill` alone for "mark as paid" without a reprint.
 */
export async function fetchBill(orderId: number): Promise<Record<string, any>> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/bill/?width=80mm`);
  return unwrap<Record<string, any>>(data);
}

/**
 * How an order was settled.
 *
 * `payment_method` is what makes the cash drawer reconcile — a cash sale is
 * refused server-side while no drawer is open, so the shift never loses one.
 * `discount_percent` is capped per account on the server; going over returns a
 * 403 explaining the limit.
 */
export interface SettleOptions {
  payment_method?: 'cash' | 'online' | 'wallet' | 'card' | 'credit' | '';
  /** Cash tendered; the server computes the change. */
  paid_amount?: number | string;
  payment_reference?: string;
  /** Percentage discount. Mutually exclusive with `discount_amount`. */
  discount_percent?: number | string;
  /**
   * Flat discount in Rs. Mutually exclusive with `discount_percent` — send one
   * or the other. Capped server-side against the account's percentage limit
   * converted to money, so a Rs. figure cannot bypass the cap.
   */
  discount_amount?: number | string;
  discount_reason?: string;
  /**
   * Real customer name to print on the bill. A QR guest orders as "Customer",
   * so the counter can put the guest's actual name here at settle time.
   */
  customer_name?: string;
  /** Real customer phone to print on the bill. */
  customer_phone?: string;
  /**
   * Split settlement (part cash, part online/card/wallet). Set the **second**
   * method and its amount; the first portion is the bill remainder and is
   * derived server-side. Cash on either side still needs an open drawer, and a
   * split cannot include credit.
   */
  split_payment_method?: 'cash' | 'online' | 'wallet' | 'card';
  /** Amount paid by `split_payment_method`. */
  split_payment_amount?: number | string;
  split_payment_reference?: string;
  /** Existing credit (pay later) tab the total is added to. */
  credit_account?: number;
  /** Or open/reuse a tab for this customer (used when no account id is picked). */
  credit_customer_name?: string;
  credit_customer_phone?: string;
  /**
   * The counter PC (Print Bridge agent) this settlement was taken at. Two
   * billing counters share a station, so this is what routes an automatic bill
   * copy to the right counter. Optional: without it the station default is used.
   */
  terminal_agent?: number;
}

/** Settle an order: marks it billed and records who did it (idempotent). */
export async function settleBill(
  orderId: number,
  options: SettleOptions = {},
): Promise<WorkflowOrder> {
  const body: Record<string, unknown> = {};
  if (options.payment_method) body.payment_method = options.payment_method;
  if (options.paid_amount !== undefined && options.paid_amount !== '') {
    body.paid_amount = options.paid_amount;
  }
  if (options.payment_reference) body.payment_reference = options.payment_reference;
  if (options.discount_percent !== undefined && options.discount_percent !== '') {
    body.discount_percent = options.discount_percent;
  }
  if (options.discount_amount !== undefined && options.discount_amount !== '') {
    body.discount_amount = options.discount_amount;
  }
  if (options.discount_reason) body.discount_reason = options.discount_reason;
  if (options.customer_name) body.customer_name = options.customer_name;
  if (options.customer_phone) body.customer_phone = options.customer_phone;
  if (options.split_payment_method) body.split_payment_method = options.split_payment_method;
  if (options.split_payment_amount !== undefined && options.split_payment_amount !== '') {
    body.split_payment_amount = options.split_payment_amount;
  }
  if (options.split_payment_reference) {
    body.split_payment_reference = options.split_payment_reference;
  }
  // A credit sale must name who pays later — the server adds the total to that
  // customer's tab and refuses the settlement without one.
  if (options.credit_account) body.credit_account = options.credit_account;
  if (options.credit_customer_name) body.credit_customer_name = options.credit_customer_name;
  if (options.credit_customer_phone) body.credit_customer_phone = options.credit_customer_phone;
  if (options.terminal_agent) body.terminal_agent = options.terminal_agent;

  const data = await requestJson(`/api/v1/admin/orders/${orderId}/bill/`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return unwrap<WorkflowOrder>(data);
}

/**
 * Manually hand an order to a role's queue (kitchen or waiter).
 *
 * The notification is persisted per staff member, so somebody who is offline or
 * has no device logged in still sees it when they next sign in.
 */
export async function dispatchOrder(
  orderId: number,
  params: {
    target: 'kitchen' | 'waiter' | 'billing';
    userId?: number;
    message?: string;
  },
): Promise<{ detail: string; notified: number; dispatched_for: string }> {
  const body: Record<string, unknown> = { target: params.target };
  if (params.userId) body.user_id = params.userId;
  if (params.message) body.message = params.message;
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/dispatch/`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return unwrap<{ detail: string; notified: number; dispatched_for: string }>(data);
}

/** Remind a role about an order (server-side 60s cooldown per order + role). */
export async function nudgeOrder(
  orderId: number,
  params: { target: 'kitchen' | 'waiter' | 'billing'; message?: string },
): Promise<{ detail: string; notified: number }> {
  const body: Record<string, unknown> = { target: params.target };
  if (params.message) body.message = params.message;
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/nudge/`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return unwrap<{ detail: string; notified: number }>(data);
}

/** Dispatch several orders to one role in a single call (server caps at 50). */
export async function dispatchOrdersBulk(params: {
  ids: number[];
  target: 'kitchen' | 'waiter' | 'billing';
}): Promise<{ dispatched: number; notified: number; errors: { order_id: number; error: string }[] }> {
  const data = await requestJson('/api/v1/admin/orders/dispatch-bulk/', {
    method: 'POST',
    body: JSON.stringify({ ids: params.ids, target: params.target }),
  });
  return unwrap<{
    dispatched: number;
    notified: number;
    errors: { order_id: number; error: string }[];
  }>(data);
}

/** Audit timeline for an order (who did what, and who covered which duty). */
export async function fetchOrderOperations(orderId: number): Promise<OrderOperation[]> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/operations/`);
  const payload = unwrap<OrderOperation[]>(data);
  return Array.isArray(payload) ? payload : [];
}

export async function cancelOrderAsStaff(orderId: number, reason?: string): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/admin/orders/${orderId}/cancel/`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason ?? '' }),
  });
  return unwrap<WorkflowOrder>(data);
}

/** Signed-in customer asks a waiter to come to their table/room. */
export async function callWaiterAsCustomer(
  orderId: number,
): Promise<{ detail: string; assigned_waiter: number }> {
  const data = await requestJson(`/api/v1/my-orders/${orderId}/call-waiter/`, {
    method: 'POST',
  });
  return unwrap<{ detail: string; assigned_waiter: number }>(data);
}

export interface TableWaiterCallResult {
  detail: string;
  order_id?: number;
  table_number?: string | null;
  room_number?: string | null;
  notified_waiters?: number;
  assigned_waiter_name?: string;
  cooldown_seconds?: number;
  /** Capability id the guest's page follows this call with. */
  call_id?: string;
  /** Guest-facing state of that call (status + who is coming). */
  call?: {
    id: string;
    status: string;
    place_label: string;
    acknowledged_by_name: string;
    acknowledged_at: string | null;
    expires_at: string | null;
    created_on: string;
  };
}

/**
 * QR-menu "Call a Waiter" that works before any order exists.
 *
 * The backend geo-verifies the guest, so the coordinates are required. A
 * wrong/absent location is rejected with `location_required` /
 * `outside_geo_fence`, which we surface verbatim.
 */
export async function callWaiterForTable(params: {
  token: string;
  tableNumber: string;
  isRoom?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<TableWaiterCallResult> {
  const body: Record<string, unknown> = { token: params.token };
  if (params.isRoom) body.room_number = params.tableNumber;
  else body.table_number = params.tableNumber;
  if (params.latitude != null) body.customer_latitude = params.latitude;
  if (params.longitude != null) body.customer_longitude = params.longitude;
  const data = await requestJson('/api/v1/orders/call-waiter/', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return unwrap<TableWaiterCallResult>(data);
}

export async function cancelMyOrder(orderId: number, reason?: string): Promise<WorkflowOrder> {
  const data = await requestJson(`/api/v1/my-orders/${orderId}/cancel/`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason ?? '' }),
  });
  return unwrap<WorkflowOrder>(data);
}

// ── Presence API ─────────────────────────────────────────────────────────

export async function sendPresenceHeartbeat(): Promise<PresenceResponse> {
  const data = await requestJson('/api/v1/staff/presence/', { method: 'POST' });
  return unwrap<PresenceResponse>(data);
}

export async function fetchPresence(role?: 'kitchen' | 'waiter' | 'billing'): Promise<PresenceResponse> {
  const query = role ? `?role=${role}` : '';
  const data = await requestJson(`/api/v1/staff/presence/${query}`);
  return unwrap<PresenceResponse>(data);
}
