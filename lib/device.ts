/**
 * A stable, per-browser id sent with sign-in so the backend can tell a
 * genuinely new device from a repeat login on one it already knows.
 *
 * Without it the server can only fingerprint the User-Agent, which changes on
 * every browser update — that is what made the "new login" alert fire over and
 * over for the same machine.
 *
 * Stored under its own localStorage key (not a cookie, so it is not attached to
 * every request). It must NOT be cleared on sign-out: doing so would make the
 * next login look like a brand-new device and re-trigger the alert.
 */
const DEVICE_ID_KEY = 'device_id';

function randomDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Older Safari / embedded webviews.
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * The device id for this browser, creating and persisting one on first use.
 * Returns '' when storage is unavailable (private mode); the backend then falls
 * back to its own User-Agent fingerprint.
 */
export function getDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = randomDeviceId();
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    /* storage disabled — let the server fingerprint instead */
    return '';
  }
}
