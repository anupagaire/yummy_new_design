const devLog = (...args: unknown[]) => { if (process.env.NODE_ENV === 'development') console.log(...args); };
const devError = (...args: unknown[]) => { if (process.env.NODE_ENV === 'development') console.error(...args); };
// lib/subscription-api.ts
// Talks to the Django/DRF subscription API.
// Base URL comes from your .env: NEXT_PUBLIC_API_URL=https://restaurant.devrajsah.com.np

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export interface PromoCode {
  code: string;
  description: string;
  discount_type: 'percentage' | 'flat';
  discount_value: string; // API returns this as a string, e.g. "-7" or "15"
  valid_from: string; // ISO date string
  valid_until: string; // ISO date string
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

async function apiFetch<T>(path: string): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error(
      'NEXT_PUBLIC_API_URL is not set. Add it to your .env / .env.local file.'
    );
  }

  const url = `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    // Promos change occasionally, no need to hammer the API on every render.
    // Adjust or remove depending on how "live" you want this to be.
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    // Log the body too — a 404/500 from Django often comes back as HTML
    // or a JSON error object, which is worth seeing while debugging.
    const bodyText = await res.text().catch(() => '');
    devError(`[subscription-api] ${res.status} ${res.statusText} for ${url}`, bodyText);
    throw new Error(`API request failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as T;

  // Temporary visibility while we confirm the real shape of this endpoint's
  // response. Remove once confirmed.
  if (process.env.NODE_ENV !== 'production') {
    devLog(`[subscription-api] response for ${path}:`, data);
  }

  return data;
}

export const promosApi = {
  /**
   * GET /api/v1/subscription/promos/available/
   * Returns only currently-active promo codes.
   *
   * @param query - optional raw query string, e.g. "page_size=50&ordering=-valid_until"
   */
  getAvailable: (query?: string) => {
    const qs = query ? `?${query}` : '';
    return apiFetch<PaginatedResponse<PromoCode>>(
      `/api/v1/subscription/promos/available/${qs}`
    );
  },
};