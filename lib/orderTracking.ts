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

/**
 * Poll an order's status every `intervalMs` while the page is visible.
 * Stops polling when the tab is hidden and resumes on focus.
 * Returns an unsubscribe function.
 */
export function pollOrder(
  id: number,
  fetchFn: () => Promise<void>,
  intervalMs = 8000
): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  let disposed = false;

  const stop = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const start = () => {
    if (disposed || timer) return;
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchFn().catch(() => {
          // transient network errors are ignored; next tick retries
        });
      }
    }, intervalMs);
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible') start();
    else stop();
  };

  document.addEventListener('visibilitychange', onVisibility);
  start();

  return () => {
    disposed = true;
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
