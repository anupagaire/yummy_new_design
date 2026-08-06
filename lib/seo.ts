/**
 * SEO URL helpers.
 *
 * The backend `seo.canonical_url` is built from the *API* request host
 * (e.g. https://restaurant.devrajsah.com.np/restaurants/8-hello-kathmandus-bhaktapur/)
 * and uses a URL format the frontend no longer serves. Search engines should
 * see canonical / og:url values that point at the *frontend* site instead, so
 * every page builds its own canonical from the site URL + its real route.
 */

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yummynepal.com").replace(/\/+$/, "");

/** Absolute URL for a path on the main yummynepal.com site. */
export function siteUrl(path = ""): string {
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * Canonical URL for a main-site page.
 * Example: canonicalUrl("/restaurants/hello-kathmandus")
 */
export function canonicalUrl(path: string): string {
  return siteUrl(path);
}

/**
 * Canonical URL for an enterprise (custom-domain) page, built from the
 * actual request host so it always matches the domain the user is on.
 */
export function enterpriseCanonical(host: string, path = "/"): string {
  const base = `https://${host.replace(/:\d+$/, "")}`;
  if (!path || path === "/") return base;
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * Rewrite a backend JSON-LD object so its @id / url point at the real
 * frontend URL instead of the API host.
 */
export function fixJsonLdUrl(jsonLd: Record<string, unknown> | null | undefined, frontendUrl: string): Record<string, unknown> | null | undefined {
  if (!jsonLd || typeof jsonLd !== "object") return jsonLd;
  return {
    ...jsonLd,
    "@id": frontendUrl,
    url: frontendUrl,
  };
}
