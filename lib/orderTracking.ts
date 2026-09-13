'use client';

// Anonymous QR-order tracking helpers.
// The customer has no account, so we persist their recent orders (keyed per
// restaurant) and their contact details in localStorage so that:
//  - re-scanning the same QR shows "Track your order" for past orders
//  - ordering again auto-fills name / phone / email

export interface TrackedOrder {
  id: number;
  status?: string;
  total_price?: string;
  created_on?: string;
  tracking_token?: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
}

const CUSTOMER_KEY = 'qr_customer_details';
const MAX_ORDERS = 5;

function ordersKey(restaurantId: number): string {
  return `my_orders_${restaurantId}`;
}

function menuUrlKey(restaurantId: number | string): string {
  return `qr_menu_url_${restaurantId}`;
}

function lastLocationKey(restaurantId: number | string): string {
  return `qr_last_location_${restaurantId}`;
}

/**
 * Remember the QR menu URL for a restaurant on this device.
 *
 * The "Order More" button on the track-order page uses this so a customer can
 * jump straight back into the exact menu (with its still-valid token) they
 * ordered from — even when the backend has no stored menu URL for the token.
 */
export function saveMenuUrl(restaurantId: number | string, url: string): void {
  try {
    if (url.includes('token=')) localStorage.setItem(menuUrlKey(restaurantId), url);
  } catch {
    // storage unavailable — best-effort
  }
}

export function getMenuUrl(restaurantId: number | string): string | null {
  try {
    return localStorage.getItem(menuUrlKey(restaurantId));
  } catch {
    return null;
  }
}

/**
 * Remember the last table/room the customer picked for a restaurant so that a
 * follow-up QR scan pre-selects it instead of silently starting at table 1
 * (which made people place a second order at the wrong table).
 */
export function saveLastLocation(restaurantId: number | string, label: string | number): void {
  try {
    const value = String(label).trim();
    if (value) localStorage.setItem(lastLocationKey(restaurantId), value);
  } catch {
    // best-effort
  }
}

export function getLastLocation(restaurantId: number | string): string | null {
  try {
    return localStorage.getItem(lastLocationKey(restaurantId));
  } catch {
    return null;
  }
}

export function getCustomerDetails(): CustomerDetails {
  try {
    const raw = localStorage.getItem(CUSTOMER_KEY);
    if (!raw) return { name: '', phone: '', email: '' };
    return { name: '', phone: '', email: '', ...JSON.parse(raw) };
  } catch {
    return { name: '', phone: '', email: '' };
  }
}

export function saveCustomerDetails(details: Partial<CustomerDetails>): CustomerDetails {
  const next = { ...getCustomerDetails(), ...details };
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(next));
  } catch {
    // storage full / unavailable — tracking still works, prefill is best-effort
  }
  return next;
}

export function getRecentOrders(restaurantId: number): TrackedOrder[] {
  try {
    const raw = localStorage.getItem(ordersKey(restaurantId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrder(restaurantId: number, order: TrackedOrder): void {
  const prev = getRecentOrders(restaurantId).filter((o) => o.id !== order.id);
  const next = [order, ...prev].slice(0, MAX_ORDERS);
  try {
    localStorage.setItem(ordersKey(restaurantId), JSON.stringify(next));
  } catch {
    // best-effort
  }
}

/**
 * All recent orders across every restaurant on this device, newest first.
 * Used by the main-site "Track Your Order" entry so anonymous customers can
 * jump straight back to any order they placed via a QR menu.
 */
/**
 * Only the orders placed today on this device.
 *
 * The main-site "Recent orders" list used to show up to 5 orders from any day
 * with whatever status was stamped at checkout time, which left stale
 * "pending" rows sitting there for days.
 */
export function getTodayRecentOrders(now: Date = new Date()): TrackedOrder[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return getAllRecentOrders().filter((order) => {
    if (!order.created_on) return false; // legacy entry without a timestamp
    const placed = new Date(order.created_on).getTime();
    return !Number.isNaN(placed) && placed >= start.getTime();
  });
}

/**
 * Re-fetch the live status of locally remembered orders so the list never
 * shows a status that was frozen at checkout time. Uses the public tracking
 * endpoint with the signed token stored alongside the order.
 */
export async function refreshTrackedOrderStatuses(
  orders: TrackedOrder[],
): Promise<TrackedOrder[]> {
  const api = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
  if (!api || orders.length === 0) return orders;

  return Promise.all(
    orders.map(async (order) => {
      try {
        const url = new URL(`${api}/api/v1/orders/${order.id}/`);
        if (order.tracking_token) url.searchParams.set('token', order.tracking_token);
        const res = await fetch(url.toString(), { cache: 'no-store' });
        if (!res.ok) return order;
        const data = await res.json();
        return {
          ...order,
          status: typeof data?.status === 'string' ? data.status : order.status,
          total_price: data?.total_price ?? order.total_price,
        };
      } catch {
        return order;
      }
    }),
  );
}

export function getAllRecentOrders(): TrackedOrder[] {
  const merged: TrackedOrder[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('my_orders_')) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) merged.push(...parsed);
    }
  } catch {
    // storage unavailable — no recent orders to show
  }
  // Dedupe by id, newest first
  const seen = new Set<number>();
  return merged
    .filter((o) => {
      if (seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    })
    .sort((a, b) => new Date(b.created_on ?? 0).getTime() - new Date(a.created_on ?? 0).getTime())
    .slice(0, MAX_ORDERS);
}
