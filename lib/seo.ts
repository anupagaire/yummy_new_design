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

export interface BreadcrumbItem {
  name: string;
  url: string;
}

/**
 * URL of the restaurant home page for a restaurant route, e.g.
 * https://site/restaurants/some-slug/menu → https://site/restaurants/some-slug
 */
function restaurantHomeUrl(frontendUrl: string): string {
  try {
    const url = new URL(frontendUrl);
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length >= 2 && segments[0] === "restaurants") {
      url.pathname = `/${segments.slice(0, 2).join("/")}`;
      return url.toString();
    }
  } catch {
    // fall through
  }
  return frontendUrl;
}

/**
 * Build a schema.org BreadcrumbList from the backend `seo.breadcrumbs`
 * ([{name,url}] — names only are used) for the *frontend* site.
 *
 * Backend breadcrumb URLs are built from the API request host with the old
 * `/{id}-{slug}/` path format, so they are deliberately ignored here: the
 * items are re-keyed against the real frontend routes (Home → Restaurants →
 * current page) so crawlers only ever see URLs on the page's own domain.
 * Returns null when there is nothing to render, so pages can inline it
 * unconditionally.
 */
export function breadcrumbsJsonLd(
  breadcrumbs: BreadcrumbItem[] | null | undefined,
  frontendUrl: string
): Record<string, unknown> | null {
  if (!breadcrumbs || breadcrumbs.length < 2) return null;

  let origin: string;
  try {
    origin = new URL(frontendUrl).origin;
  } catch {
    origin = frontendUrl;
  }

  const restaurantUrl = restaurantHomeUrl(frontendUrl);
  const itemListElement = breadcrumbs.map((item, index) => {
    let url: string;
    if (index === 0) {
      url = `${origin}/`; // Home
    } else if (index === breadcrumbs.length - 1) {
      url = frontendUrl; // current page
    } else if (item.name === "Restaurants") {
      url = `${origin}/restaurants`;
    } else {
      url = restaurantUrl; // the restaurant's own page
    }
    return {
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: url,
    };
  });

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${frontendUrl}#breadcrumb`,
    itemListElement,
  };
}
