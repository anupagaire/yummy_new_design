import { expect, test } from '@playwright/test';

import {
  ALERT_STORAGE_KEY,
  ALERT_TTL_MS,
  alertOrderIdOf,
  callAgeLabel,
  parseStoredAlert,
  readStoredAlert,
  writeStoredAlert,
  type KitchenAlert,
} from '../lib/waiterGlanceAlert';

/**
 * Unit coverage for the waiter-glance kitchen-call persistence.
 *
 * These run in the Node test process rather than against a page: the rules live
 * in a framework-free module (`lib/waiterGlanceAlert.ts`), so the storage
 * round-trip only needs a `window.localStorage` stub. A fixed clock plus the
 * injectable `now` keep the TTL checks deterministic — nothing here depends on
 * the wall clock, the API, or a dev server.
 */

/** Fixed "now" so the TTL boundary is exact; never the real clock. */
const NOW = 1_700_000_000_000;

function call(overrides: Partial<KitchenAlert> = {}): KitchenAlert {
  return {
    key: 'order:7',
    message: 'Order #7 is ready — go serve it.',
    orderId: 7,
    at: NOW,
    ...overrides,
  };
}

/** Minimal in-memory stand-in for `window.localStorage`. */
class MemoryStorage {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

let storage: MemoryStorage;

test.beforeEach(() => {
  storage = new MemoryStorage();
  // The module reads `window.localStorage`; in Node there is no `window`, so
  // provide just enough of one.
  (globalThis as { window?: unknown }).window = { localStorage: storage };
});

test.afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

test('a raised call round-trips through storage', () => {
  writeStoredAlert(call());
  expect(readStoredAlert(NOW)).toEqual(call());
});

test('a stored call survives a reload (a fresh, independent read)', () => {
  writeStoredAlert(call());
  // Nothing is cached in the module — a later read is what a reload performs.
  const afterReload = readStoredAlert(NOW + 5 * 60 * 1000);
  expect(afterReload?.key).toBe('order:7');
  expect(afterReload?.message).toBe('Order #7 is ready — go serve it.');
  expect(afterReload?.orderId).toBe(7);
});

test('a call still inside its TTL is restored', () => {
  writeStoredAlert(call({ at: NOW - (ALERT_TTL_MS - 1) }));
  expect(readStoredAlert(NOW)).not.toBeNull();
});

test('a call exactly one TTL old is still valid (boundary is inclusive)', () => {
  writeStoredAlert(call({ at: NOW - ALERT_TTL_MS }));
  expect(readStoredAlert(NOW)).not.toBeNull();
});

test('a call older than its TTL is dropped', () => {
  writeStoredAlert(call({ at: NOW - (ALERT_TTL_MS + 1) }));
  expect(readStoredAlert(NOW)).toBeNull();
});

test('a stored entry with no timestamp is treated as stale', () => {
  storage.setItem(
    ALERT_STORAGE_KEY,
    JSON.stringify({ key: 'order:3', message: 'Order #3 is ready.', orderId: 3 }),
  );
  expect(readStoredAlert(NOW)).toBeNull();
});

test('clearing removes the stored call', () => {
  writeStoredAlert(call());
  expect(storage.getItem(ALERT_STORAGE_KEY)).not.toBeNull();

  writeStoredAlert(null);
  expect(storage.getItem(ALERT_STORAGE_KEY)).toBeNull();
  expect(readStoredAlert(NOW)).toBeNull();
});

test('malformed stored JSON is ignored', () => {
  storage.setItem(ALERT_STORAGE_KEY, '{not json');
  expect(readStoredAlert(NOW)).toBeNull();
});

test('a stored entry missing its key or message is ignored', () => {
  storage.setItem(ALERT_STORAGE_KEY, JSON.stringify({ orderId: 3, at: NOW }));
  expect(readStoredAlert(NOW)).toBeNull();

  storage.setItem(ALERT_STORAGE_KEY, JSON.stringify({ key: 'order:3', at: NOW }));
  expect(readStoredAlert(NOW)).toBeNull();
});

test('nothing stored reads as null', () => {
  expect(readStoredAlert(NOW)).toBeNull();
  expect(parseStoredAlert(null, NOW)).toBeNull();
  expect(parseStoredAlert('', NOW)).toBeNull();
});

test('a call with no order id still restores (the "any" key)', () => {
  writeStoredAlert(call({ key: 'order:any', orderId: null, message: 'The kitchen is calling you.' }));
  expect(readStoredAlert(NOW)).toEqual({
    key: 'order:any',
    message: 'The kitchen is calling you.',
    orderId: null,
    at: NOW,
  });
});

test('orderId is preserved when numeric and coerced to null otherwise', () => {
  const raw = (orderId: unknown) =>
    JSON.stringify({ key: 'order:any', message: 'call', orderId, at: NOW });

  expect(parseStoredAlert(raw(null), NOW)?.orderId).toBeNull();
  expect(parseStoredAlert(raw('7'), NOW)?.orderId).toBeNull();
  expect(parseStoredAlert(raw(7), NOW)?.orderId).toBe(7);
});

test('callAgeLabel describes how long ago the call arrived', () => {
  const minutesAgo = (m: number) => NOW - m * 60_000;

  expect(callAgeLabel(NOW, NOW)).toBe('called just now');
  expect(callAgeLabel(NOW - 30_000, NOW)).toBe('called just now');
  expect(callAgeLabel(minutesAgo(1), NOW)).toBe('called 1m ago');
  expect(callAgeLabel(minutesAgo(3), NOW)).toBe('called 3m ago');
  expect(callAgeLabel(minutesAgo(59), NOW)).toBe('called 59m ago');
  // Whole hours read without a trailing "0m".
  expect(callAgeLabel(minutesAgo(60), NOW)).toBe('called 1h ago');
  expect(callAgeLabel(minutesAgo(120), NOW)).toBe('called 2h ago');
  expect(callAgeLabel(minutesAgo(80), NOW)).toBe('called 1h 20m ago');
  // Clock skew (raise stamped after the render clock) must not go negative.
  expect(callAgeLabel(NOW + 5_000, NOW)).toBe('called just now');
});

test('alertOrderIdOf reads either payload field, and null otherwise', () => {
  expect(alertOrderIdOf({ order_id: 12 })).toBe(12);
  expect(alertOrderIdOf({ id: 9 })).toBe(9);
  expect(alertOrderIdOf({ order_id: 12, id: 9 })).toBe(12);
  expect(alertOrderIdOf({})).toBeNull();
  expect(alertOrderIdOf(null)).toBeNull();
  expect(alertOrderIdOf(undefined)).toBeNull();
  expect(alertOrderIdOf({ order_id: 0 })).toBeNull();
});
