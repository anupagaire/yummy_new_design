/**
 * Persistence for the waiter glance kitchen-call alert.
 *
 * Split out of `components/workspace/WaiterGlance.tsx` so the rules — what gets
 * restored, and what counts as stale — can be tested without a browser or a
 * running API. Framework-free, and safe to import on the server: every entry
 * point guards on `typeof window`.
 */

export const ALERT_STORAGE_KEY = 'yn-waiter-glance-alert';

/**
 * A restored call older than this is treated as stale and dropped. A waiter who
 * reloads mid-shift gets the banner back; one who opens the page hours later
 * does not get an alert for an order that is long gone.
 */
export const ALERT_TTL_MS = 15 * 60 * 1000;

export interface KitchenAlert {
  /** Dedupe key — one buzz per order (`order:<orderId|any>`). */
  key: string;
  message: string;
  orderId: number | null;
  /** When the call was raised (ms epoch) — drives the staleness check. */
  at: number;
}

/** Pull an order id out of a realtime payload, tolerating either field name. */
export function alertOrderIdOf(
  data: { order_id?: number; id?: number } | null | undefined,
): number | null {
  return Number(data?.order_id ?? data?.id) || null;
}

/**
 * Human label for how long ago a call arrived — "called just now", "called 3m
 * ago", "called 1h 20m ago".
 *
 * `now` is injectable so the wording can be tested without a clock, and a
 * negative difference (clock skew between the raise and the render) reads as
 * "just now" rather than a nonsense negative age.
 */
export function callAgeLabel(at: number, now: number = Date.now()): string {
  const mins = Math.floor(Math.max(0, now - at) / 60_000);
  if (mins < 1) return 'called just now';
  if (mins < 60) return `called ${mins}m ago`;

  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `called ${hours}h ago` : `called ${hours}h ${rem}m ago`;
}

/**
 * Parse a stored alert, dropping anything malformed, incomplete or stale.
 *
 * Pure — `now` is injectable so the TTL boundary can be tested deterministically.
 */
export function parseStoredAlert(raw: string | null, now: number = Date.now()): KitchenAlert | null {
  if (!raw) return null;

  let parsed: Partial<KitchenAlert> | null = null;
  try {
    parsed = JSON.parse(raw) as Partial<KitchenAlert> | null;
  } catch {
    return null;
  }

  if (!parsed || typeof parsed.key !== 'string' || typeof parsed.message !== 'string') return null;

  const at = typeof parsed.at === 'number' ? parsed.at : 0;
  // An entry with no timestamp cannot be aged, so it is treated as stale rather
  // than trusted forever.
  if (!at || now - at > ALERT_TTL_MS) return null;

  return {
    key: parsed.key,
    message: parsed.message,
    orderId: typeof parsed.orderId === 'number' ? parsed.orderId : null,
    at,
  };
}

/** Read the persisted call. Null on the server, when nothing is stored, or when malformed/stale. */
export function readStoredAlert(now: number = Date.now()): KitchenAlert | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseStoredAlert(window.localStorage.getItem(ALERT_STORAGE_KEY), now);
  } catch {
    return null;
  }
}

/** Persist the current call (`null` clears it). Storage failures are ignored. */
export function writeStoredAlert(alert: KitchenAlert | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (alert) window.localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(alert));
    else window.localStorage.removeItem(ALERT_STORAGE_KEY);
  } catch {
    /* private mode / quota — the in-memory alert still works */
  }
}
