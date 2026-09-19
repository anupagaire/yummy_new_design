import { fetchPresence, type PresenceUser } from '@/lib/orderWorkflow';

/**
 * Shared, short-lived cache for "who is on duty".
 *
 * `DispatchBar` asks for the on-duty waiters so it can offer someone to hand an
 * order to — and there is **one DispatchBar per order card**, so a board with
 * eight visible orders fired eight identical `GET /staff/presence/?role=waiter`
 * requests every time it rendered. The kitchen dashboard was the worst affected
 * because it mounts the most cards.
 *
 * Requests are now keyed by role: the first caller in a window does the work and
 * everyone else reuses the answer, including callers that arrive while the
 * request is still in flight.
 */
const FRESH_MS = 15_000;

const cache = new Map<string, { at: number; users: PresenceUser[] }>();
const inflight = new Map<string, Promise<PresenceUser[]>>();

/**
 * On-duty users for a role (or everyone when omitted).
 *
 * Pass `maxAgeMs = 0` to force a read — used on a `presence_changed` event,
 * where the point is that the state just changed.
 */
export async function loadOnDuty(
  role?: 'kitchen' | 'waiter' | 'billing',
  maxAgeMs: number = FRESH_MS,
): Promise<PresenceUser[]> {
  const key = role ?? 'all';

  if (maxAgeMs > 0) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < maxAgeMs) return hit.users;
  }

  const running = inflight.get(key);
  if (running) return running;

  const request = fetchPresence(role)
    .then((presence) => {
      const users = presence.users ?? [];
      cache.set(key, { at: Date.now(), users });
      return users;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, request);
  return request;
}

/** Drop the cache — a different account must not see the previous one's floor. */
export function clearPresenceCache(): void {
  cache.clear();
  inflight.clear();
}

// Same trigger as the coverage store: fired on login, logout and a forced
// session clear (see `lib/authEvents`).
if (typeof window !== 'undefined') {
  window.addEventListener('auth-tokens-changed', clearPresenceCache);
}
