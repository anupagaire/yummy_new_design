const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

/**
 * Follow DRF pagination (next links) and collect every result.
 * The backend clamps page_size to API_MAX_PAGE_SIZE (100), so we must
 * paginate instead of asking for e.g. page_size=1000.
 */
async function fetchAllPages(startUrl: string, maxPages = 20, fetchOptions?: RequestInit): Promise<any[]> {
  const all: any[] = [];
  let next: string | null = startUrl;
  let pages = 0;

  while (next && pages < maxPages) {
    const res: Response = await fetch(next, fetchOptions ?? { cache: 'no-store' });
    if (!res.ok) break;
    const data: any = await res.json();
    const results = Array.isArray(data) ? data : (data.results ?? []);
    all.push(...results);
    next = data.next ?? null;
    pages += 1;
  }

  return all;
}

export interface SlugResult {
  id: number;
  custom_domain?: string | null;
  custom_domain_verified?: boolean;
}

/**
 * Resolve a restaurant by its URL slug.
 * Uses the backend's search param (trigram + icontains) so it works even
 * when there are more than API_MAX_PAGE_SIZE restaurants, then matches on
 * the exact slugified name.
 */
function toSlugResult(r: any): SlugResult {
  return {
    id: r.id,
    custom_domain: r.custom_domain ?? null,
    custom_domain_verified: r.custom_domain_verified ?? false,
  };
}

export async function getRestaurantBySlug(slug: string): Promise<SlugResult | null> {
  try {
    // Fast path: search by the name derived from the slug (handles the common case).
    const guess = slug.replace(/-/g, ' ').trim();
    const res = await fetch(
      `${BASE_URL}/api/v1/restaurant/?status=true&search=${encodeURIComponent(guess)}&page_size=100`,
      { next: { revalidate: 3600 } }
    );
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.results ?? [];
      const found = list.find((r: any) => toSlug(r.name) === slug);
      if (found) return toSlugResult(found);
    }

    // Fallback: names containing punctuation/accented characters don't survive
    // the search guess, so paginate the full list and match the exact slug.
    const all = await fetchAllPages(
      `${BASE_URL}/api/v1/restaurant/?status=true&page_size=100`,
      20,
      { next: { revalidate: 3600 } }
    );
    const found = all.find((r: any) => toSlug(r.name) === slug);
    if (!found) return null;
    return toSlugResult(found);
  } catch {
    return null;
  }
}

export async function getRestaurantIdBySlug(slug: string): Promise<number | null> {
  const result = await getRestaurantBySlug(slug);
  return result?.id ?? null;
}

/**
 * Fetch restaurant detail plus ALL categories and menus (paginated).
 * Returns a merged object so existing callers work unchanged.
 */
export async function getRestaurantDetail(id: number) {
  try {
    const [restaurantRes, categories, menus] = await Promise.all([
      fetch(`${BASE_URL}/api/v1/restaurant/${id}/`, { cache: 'no-store' }),
      fetchAllPages(`${BASE_URL}/api/v1/category/?restaurant=${id}&page_size=100`),
      fetchAllPages(`${BASE_URL}/api/v1/menu/?restaurant=${id}&page_size=100`),
    ]);

    if (!restaurantRes.ok) return null;

    const restaurant = await restaurantRes.json();

    // Merge categories and menus back so all existing code works without changes
    return {
      ...restaurant,
      categories,
      menus,
    };
  } catch {
    return null;
  }
}

/**
 * Build a ratings lookup from the menu list response.
 * The backend MenuSerializer already returns rating_average / rating_count,
 * so no per-item review requests are needed.
 */
export function buildRatingsById(items: { id: number; rating_average?: string | number | null; rating_count?: number | null }[]) {
  const map: Record<number, { avg: number; count: number }> = {};
  for (const item of items) {
    const avg = Number(item.rating_average ?? 0) || 0;
    const count = Number(item.rating_count ?? 0) || 0;
    if (count > 0) map[item.id] = { avg, count };
  }
  return map;
}

/** @deprecated Prefer reading rating_average/rating_count from the menu list API. */
export async function getMenuItemRatings(menuItemIds: number[]) {
  const results = await Promise.all(
    menuItemIds.map(async (id) => {
      try {
        const res = await fetch(
          `${BASE_URL}/api/v1/menu-reviews/?menu=${id}&page_size=200`,
          { cache: 'no-store' }
        );
        if (!res.ok) return { id, avg: 0, count: 0 };
        const data = await res.json();
        const reviews = (data.results ?? []).filter(
          (r: any) => r.parent === null || r.parent === undefined
        );
        if (reviews.length === 0) return { id, avg: 0, count: 0 };
        const avg = reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length;
        return { id, avg, count: reviews.length };
      } catch {
        return { id, avg: 0, count: 0 };
      }
    })
  );

  return results;
}

export async function lookupByDomain(host: string) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant/lookup/?host=${host}`
  );
  if (!res.ok) return null;
  return res.json();
}

export async function fetchRestaurantById(id: string) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant/${id}/`,
    { next: { revalidate: 60 } }
  );
  return res.json();
}
