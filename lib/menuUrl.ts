/**
 * Single source of truth for customer-facing menu URLs.
 *
 * QR codes must ALWAYS encode the frontend menu page
 * (`{SITE_URL}/menu/{restaurantId}?token=…`), never a backend/API URL.
 * All menu-URL construction across the app should go through these helpers.
 */

export const MENU_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://yummynepal.com').replace(
  /\/+$/,
  '',
);

/** Matches a backend API path segment, e.g. `/api/` or `/api/v1/`. */
const API_PATH_RE = /(^|\/)api(\/|$)/i;

/** True when a URL (absolute or relative) points at the backend API. */
export function isBackendApiUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  try {
    // Absolute URLs: inspect only the pathname (query may contain "api").
    return API_PATH_RE.test(new URL(trimmed, MENU_SITE_URL).pathname);
  } catch {
    return API_PATH_RE.test(trimmed);
  }
}

/**
 * Normalize a stored/relative `menu_url` into an absolute frontend URL.
 * Returns `null` for backend API URLs so callers can fall back instead of
 * encoding an unusable link into a QR code.
 */
export function toFrontendMenuUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || isBackendApiUrl(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${MENU_SITE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export interface MenuUrlOptions {
  tableNumber?: string | number | null;
  roomNumber?: string | number | null;
}

/** Build the canonical frontend menu URL for a raw token. */
export function buildMenuUrl(
  restaurantId: number | string | null | undefined,
  rawToken?: string | null,
  opts: MenuUrlOptions = {},
): string | null {
  if (restaurantId == null || !rawToken) return null;
  const params = new URLSearchParams({ token: rawToken });
  if (opts.tableNumber != null && opts.tableNumber !== '') {
    params.set('table_number', String(opts.tableNumber));
  }
  if (opts.roomNumber != null && opts.roomNumber !== '') {
    params.set('room_number', String(opts.roomNumber));
  }
  return `${MENU_SITE_URL}/menu/${restaurantId}?${params.toString()}`;
}

/**
 * Resolve a menu token (from the API or localStorage) to an absolute
 * frontend URL. Prefers `raw_token` + `restaurantId`; otherwise falls back
 * to a caller-supplied URL and finally the token's stored `menu_url`.
 */
export function menuUrlForToken(
  token: { raw_token?: string | null; menu_url?: string | null },
  restaurantId: number | string | null | undefined,
  fallbackUrl?: string | null,
): string | null {
  if (token.raw_token && restaurantId != null) {
    return buildMenuUrl(restaurantId, token.raw_token);
  }
  return toFrontendMenuUrl(fallbackUrl) ?? toFrontendMenuUrl(token.menu_url);
}

/**
 * Append/replace the table or room param on an existing menu URL, so a
 * per-table QR always carries exactly one location value.
 */
export function menuUrlWithLocation(
  baseUrl: string | null | undefined,
  isHotel: boolean,
  label: string | number,
): string | null {
  if (!baseUrl) return null;
  try {
    const url = new URL(baseUrl);
    url.searchParams.delete('table_number');
    url.searchParams.delete('room_number');
    url.searchParams.set(isHotel ? 'room_number' : 'table_number', String(label));
    return url.toString();
  } catch {
    return null;
  }
}
