import { dispatchAuthTokensChanged } from './authEvents';
import { persistRoleCookie } from './roles';

const API = process.env.NEXT_PUBLIC_API_URL;

function buildUrl(path: string) {
  if (typeof path !== 'string') {
    // Say which request was built wrong. The raw failure here is a TypeError
    // ("undefined reading 'startsWith'") that names neither the call nor the
    // field, which sends the reader hunting in the wrong file.
    throw new Error(`API request path must be a string, received ${typeof path}.`);
  }
  const base = (API || '').replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`; // ensure exactly one leading slash
  return `${base}${cleanPath}`;
}


const GET_CACHE_TTL_MS = 5_000;
const MAX_CACHE_ENTRIES = 100;
const getCache = new Map<string, { promise: Promise<Response>; expiresAt: number }>();

function getCacheKey(url: string, options: RequestInit): string {
  const method = (options.method || 'GET').toUpperCase();
  const token =
    typeof localStorage !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
  return `${method} ${url} ${token}`;
}

// Drop expired entries when the cache grows, so it never holds onto
// stale Response bodies indefinitely.
function pruneCache() {
  const now = Date.now();
  if (getCache.size <= MAX_CACHE_ENTRIES) return;
  for (const [key, entry] of getCache) {
    if (entry.expiresAt <= now) getCache.delete(key);
  }
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;
/**
 * Name the reason a refresh failed, in the dev console only.
 *
 * `doRefresh` returns `null` for several unrelated causes, and the call site
 * logs one generic "Refresh failed, redirecting to login" for all of them, so
 * the reader cannot tell "no refresh token was ever stored" from "the server
 * rejected the token" and goes hunting in the wrong place.
 */
let lastRefreshFailure: string | null = null;

function devWarnRefreshFailed(message: string) {
  lastRefreshFailure = message;
  if (process.env.NODE_ENV === 'development') console.warn(`[auth] ${message}`);
}

async function doRefresh(): Promise<string | null> {
  const refresh = localStorage.getItem('refresh_token');
  // `localStorage.setItem(key, undefined)` persists the literal string
  // "undefined", and that string is truthy — so a token poisoned that way slips
  // past this guard and every 401 POSTs {refresh: "undefined"}. Treat the
  // sentinel strings as absent so an already-affected browser recovers.
  if (!refresh || refresh === 'undefined' || refresh === 'null') {
    devWarnRefreshFailed('no usable refresh_token in localStorage');
    return null;
  }

  try {
    const res = await fetch(buildUrl('/api/v1/token/refresh/'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      devWarnRefreshFailed(
        `token/refresh/ rejected the stored refresh token (HTTP ${res.status})`,
      );
      return null;
    }
    const data = await res.json();
    // Some endpoints wrap responses in { data: ... }; accept both shapes.
    const payload = data.data ?? data;
    if (!payload.access) {
      devWarnRefreshFailed('token/refresh/ returned no access token');
      return null;
    }

    localStorage.setItem('access_token', payload.access);
    document.cookie = `access_token=${payload.access}; path=/; max-age=86400; SameSite=Lax`;

    // If the backend rotates refresh tokens, persist the new one — otherwise
    // the next refresh uses the now-invalidated old token and force-logs-out.
    if (payload.refresh) {
      localStorage.setItem('refresh_token', payload.refresh);
    }

    // `middleware.ts` derives the caller's role from a cookie, so it has to be
    // re-issued whenever the session is renewed — otherwise it expires under a
    // live session and the middleware stops enforcing every role rule.
    try {
      persistRoleCookie(
        JSON.parse(localStorage.getItem('currentUser') ?? localStorage.getItem('user') ?? 'null'),
      );
    } catch {
      /* malformed cache — AuthContext re-issues it on the next profile fetch */
    }

    // A new token invalidates anything cached under the old one.
    getCache.clear();
    dispatchAuthTokensChanged();
    return payload.access;
  } catch {
    return null;
  }
}

async function cachedFetch(
  url: string,
  options: RequestInit,
  doFetch: () => Promise<Response>
): Promise<Response> {
  const method = (options.method || 'GET').toUpperCase();

  // Mutations invalidate cached GETs so admin refetches see fresh data.
  if (method !== 'GET') {
    getCache.clear();
    return doFetch();
  }

  const isCacheable = !options.body && options.cache !== 'no-store';
  if (!isCacheable) return doFetch();

  const key = getCacheKey(url, options);
  const now = Date.now();
  const hit = getCache.get(key);

  if (hit && hit.expiresAt > now) {
    try {
      const res = await hit.promise;
      if (res.ok) return res.clone();
    } catch {
      // Failed/cached promise rejected - fall through and refetch.
    }
  }

  const promise = doFetch();
  getCache.set(key, { promise, expiresAt: now + GET_CACHE_TTL_MS });
  pruneCache();

  // Drop failed responses so a later call can retry immediately.
  promise
    .then((res) => {
      if (!res.ok) getCache.delete(key);
    })
    .catch(() => getCache.delete(key));

  const res = await promise;
  return res.clone();
}

/**
 * Remove every key that makes up a signed-in session.
 *
 * Deliberately NOT `localStorage.clear()`: the same origin also holds the
 * anonymous guest state public pages depend on — the QR cart (`qr_menu_cart`),
 * saved name/phone (`qr_customer_details`), recent orders (`my_orders_*`) and
 * the remembered menu URL / table (`qr_menu_*`). A failed refresh on a public
 * page (which still fires apiFetch for optional chrome while an old staff
 * token sits in storage) used to wipe all of that.
 */
const SESSION_STORAGE_KEYS = [
  'access_token',
  'refresh_token',
  'user',
  'currentUser',
  'restaurant_id',
  'branch_id',
] as const;

function clearSessionStorage() {
  for (const key of SESSION_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage unavailable — nothing to clear */
    }
  }
  document.cookie = 'access_token=; path=/; max-age=0';
  document.cookie = 'role=; path=/; max-age=0';
  // Same-tab consumers (SSE stream, notification resync) must re-evaluate now.
  dispatchAuthTokensChanged();
}

async function rawFetch(url: string, options: RequestInit = {}): Promise<Response> {
  let token = localStorage.getItem("access_token");
  // `localStorage.setItem(key, undefined)` persists the literal string
  // "undefined". Treat those sentinels as "no session" so we neither send
  // `Authorization: Bearer undefined` nor mistake an anonymous call for an
  // expired session.
  if (token === 'undefined' || token === 'null') token = null;

  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  let res = await fetch(buildUrl(url), {
    ...options,
    headers,
  });

  // Token expired -> refresh and retry
  if (res.status === 401 && !url.includes('/auth/refresh/') && !url.includes('/token/refresh/')) {
    // A 401 on a request sent with no credentials is not an expired session —
    // the endpoint just requires auth. Public pages (QR menu, track-order) fire
    // these for optional chrome, so hand the 401 back untouched: there is
    // nothing to refresh and nothing to clear.
    if (!token) return res;

    if (process.env.NODE_ENV === 'development') console.log('401 detected, refreshing token...');

    // Prevent multiple simultaneous refresh attempts
    if (isRefreshing && refreshPromise) {
      if (process.env.NODE_ENV === 'development') console.log('Already refreshing, waiting...');
      // Use the token produced by the in-flight refresh, not the expired one
      // this call started with.
      const waitedToken = await refreshPromise;
      if (waitedToken) token = waitedToken;
    } else {
      isRefreshing = true;

      refreshPromise = doRefresh();
      const newToken = await refreshPromise;
      isRefreshing = false;
      refreshPromise = null;

      if (!newToken) {
        if (process.env.NODE_ENV === 'development') console.warn(
          `[auth] session refresh failed — ${lastRefreshFailure ?? 'reason unknown'}`,
        );
        clearSessionStorage();

        if (typeof window !== 'undefined') {
          const p = window.location.pathname;
          const isProtected = p.startsWith('/restaurant-admin') || p.startsWith('/super-admin') || p.startsWith('/customer');
          if (isProtected) {
            if (process.env.NODE_ENV === 'development') console.warn('[auth] session expired — redirecting to login');
            window.location.href = '/login';
          }
        }
        return new Response(null, { status: 401 });
      }

      token = newToken;
    }

    if (process.env.NODE_ENV === 'development') console.log('Retrying request with new token...');

    const retryHeaders = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    };

    res = await fetch(buildUrl(url), {
      ...options,
      headers: retryHeaders,
    });
  }

  return res;
}

/**
 * Append the current branch id as a query parameter so the backend
 * resolves the request scope to the selected branch.
 *
 * Only applies to admin-panel calls (URLs starting with /api/v1/ that
 * are NOT public menu / QR / restaurant-list endpoints).
 */
function appendBranchParam(url: string): string {
  if (typeof window === 'undefined') return url;
  const branchId = localStorage.getItem('branch_id');
  if (!branchId || branchId === 'null') return url;
  // Skip branch param for public endpoints that must never be scoped.
  // 'restaurant\/' only matches the base list (/api/v1/restaurant/ or
  // /api/v1/restaurant?) — admin sub-paths like /branches/ still receive it.
  const skip = [
    /\/qr-menu\//,
    /\/menu\/search\//,
    /\/restaurant\/(?:\?|$)/,
    /\/enterprise/, 
    /\/restaurant\/lookup\//,
    /\/restaurant\/public-branches\//,
    /\/restaurant\/public-branch-detail\//,
  ];
  if (skip.some(re => re.test(url))) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}branch=${branchId}`;
}

export async function apiFetch(url: string, options: RequestInit = {}) {
  const scopedUrl = appendBranchParam(url);
  return cachedFetch(scopedUrl, options, () => rawFetch(scopedUrl, options));
}

/**
 * Clear the lightweight GET cache.
 * Call this after receiving an SSE event so that the next REST fetch
 * always returns fresh data instead of a potentially stale cached response.
 */
export function clearApiCache() {
  getCache.clear();
}