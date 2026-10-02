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

export interface RestaurantJsonLdOptions {
  name: string;
  /** Absolute canonical URL on the frontend site (never the API host). */
  url: string;
  /** Backend `seo.json_ld` — used for @type/description/image only. Its own
   *  `@id`/`url` point at the API host, so they are always overridden. */
  base?: Record<string, unknown> | null;
  address?: string | null;
  city?: string | null;
  zip?: string | null;
  country?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  cuisines?: (string | null | undefined)[];
  ratingAverage?: string | number | null;
  ratingCount?: number | null;
  image?: string | null;
  /** Absolute URL of the restaurant's menu page — links the entity to its Menu. */
  hasMenu?: string | null;
}

/**
 * Spelling variants so search engines can match a name that contains
 * separators we normalise away — `Chhitomitho_towakka` should be findable as
 * "Chhitomitho towakka", "Chhitomitho-towakka" and "Chhitomithotowakka".
 * Plain names (no underscore/punctuation/double spaces) return nothing, so we
 * don't pad every page with noisy alternates.
 */
function nameVariants(name: string): string[] {
  const trimmed = name.trim();
  const hasSpecial = /[^A-Za-z0-9\s]/.test(trimmed) || /\s{2,}/.test(trimmed);
  if (!hasSpecial) return [];
  const spaced = trimmed.replace(/[_\s]+/g, ' ').trim();
  const variants = new Set<string>([
    spaced,
    spaced.replace(/\s+/g, '-'),
    spaced.replace(/\s+/g, ''),
  ]);
  variants.delete(trimmed);
  return [...variants].filter(Boolean);
}

/**
 * Build a
 * [schema.org/Restaurant](https://schema.org/Restaurant) entity for a
 * restaurant page, from real restaurant data only.
 *
 * `aggregateRating` is emitted *only* when the restaurant actually has
 * published reviews — the page must never claim a rating it doesn't have.
 */
export function restaurantJsonLd(opts: RestaurantJsonLdOptions): Record<string, unknown> {
  const base = opts.base && typeof opts.base === 'object' ? opts.base : {};
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': typeof base['@type'] === 'string' ? base['@type'] : 'Restaurant',
    '@id': opts.url,
    url: opts.url,
    name: opts.name,
  };

  if (typeof base.description === 'string' && base.description) {
    jsonLd.description = base.description;
  }

  const alternateName = nameVariants(opts.name);
  if (alternateName.length > 0) jsonLd.alternateName = alternateName;

  const postal: Record<string, unknown> = { '@type': 'PostalAddress' };
  if (opts.address) postal.streetAddress = opts.address;
  if (opts.city) postal.addressLocality = opts.city;
  if (opts.zip) postal.postalCode = opts.zip;
  if (opts.country) postal.addressCountry = opts.country;
  if (Object.keys(postal).length > 1) jsonLd.address = postal;

  const lat = opts.latitude != null && opts.latitude !== '' ? Number(opts.latitude) : NaN;
  const lng = opts.longitude != null && opts.longitude !== '' ? Number(opts.longitude) : NaN;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    jsonLd.geo = { '@type': 'GeoCoordinates', latitude: lat, longitude: lng };
  }

  const cuisines = [
    ...new Set((opts.cuisines ?? []).map((c) => (c ?? '').trim()).filter(Boolean)),
  ];
  if (cuisines.length > 0) jsonLd.servesCuisine = cuisines;

  const average = opts.ratingAverage != null ? Number(opts.ratingAverage) : NaN;
  const count = opts.ratingCount != null ? Number(opts.ratingCount) : NaN;
  if (
    Number.isFinite(average) && average > 0 && average <= 5 &&
    Number.isFinite(count) && count > 0
  ) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: average,
      reviewCount: count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  const baseImage = Array.isArray(base.image) ? base.image : null;
  if (baseImage && baseImage.length > 0) jsonLd.image = baseImage;
  else if (opts.image) jsonLd.image = [opts.image];

  if (opts.hasMenu) jsonLd.hasMenu = opts.hasMenu;

  return jsonLd;
}

/**
 * Generic schema.org `ItemList` for a page that lists other entities
 * (city pages, dish pages). Returns null when there is nothing to list so
 * callers can inline it unconditionally.
 */
export function itemListJsonLd(opts: {
  url: string;
  name: string;
  items: { name: string; url?: string }[];
}): Record<string, unknown> | null {
  if (!opts.items || opts.items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${opts.url}#itemlist`,
    name: opts.name,
    url: opts.url,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      ...(item.url ? { item: item.url } : {}),
    })),
  };
}

/**
 * Dish list: an `ItemList` whose elements are `MenuItem`s. Used by the
 * `/dishes/[dish]` landing pages where each row is a real dish sold by a
 * real restaurant, with its price and canonical menu URL.
 */
export function dishListJsonLd(opts: {
  url: string;
  name: string;
  currency?: string;
  items: { name: string; restaurantName: string; url?: string; price?: number | null }[];
}): Record<string, unknown> | null {
  if (!opts.items || opts.items.length === 0) return null;
  const currency = opts.currency ?? 'NPR';
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${opts.url}#itemlist`,
    name: opts.name,
    url: opts.url,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, index) => {
      const menuItem: Record<string, unknown> = {
        '@type': 'MenuItem',
        name: item.name,
      };
      if (item.url) menuItem.url = item.url;
      if (typeof item.price === 'number' && item.price > 0) {
        menuItem.offers = {
          '@type': 'Offer',
          price: item.price.toFixed(2),
          priceCurrency: currency,
        };
      }
      return {
        '@type': 'ListItem',
        position: index + 1,
        name: `${item.name} — ${item.restaurantName}`,
        item: menuItem,
      };
    }),
  };
}

/**
 * schema.org `Menu` for a restaurant's menu page, grouped into `MenuSection`s
 * with priced `MenuItem`s. This is what lets a restaurant's dishes surface for
 * dish-name queries independently of the free-text page copy.
 */
export interface MenuSectionInput {
  name: string;
  items: {
    name: string;
    description?: string | null;
    price?: number | null;
    url?: string | null;
    image?: string | null;
  }[];
}

export function menuJsonLd(opts: {
  name: string;
  url: string;
  sections: MenuSectionInput[];
  currency?: string;
}): Record<string, unknown> {
  const currency = opts.currency ?? 'NPR';
  const sections = opts.sections
    .filter((section) => section.items.length > 0)
    .map((section) => ({
      '@type': 'MenuSection',
      name: section.name,
      hasMenuItem: section.items.map((item) => {
        const menuItem: Record<string, unknown> = {
          '@type': 'MenuItem',
          name: item.name,
        };
        if (item.description) menuItem.description = item.description;
        if (item.image) menuItem.image = item.image;
        if (item.url) menuItem.url = item.url;
        if (typeof item.price === 'number' && item.price > 0) {
          menuItem.offers = {
            '@type': 'Offer',
            price: item.price.toFixed(2),
            priceCurrency: currency,
          };
        }
        return menuItem;
      }),
    }));

  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    '@id': `${opts.url}#menu`,
    name: opts.name,
    url: opts.url,
    inLanguage: 'en',
    hasMenuSection: sections,
  };
}

/**
 * Restaurant review graph: `aggregateRating` plus individual `Review` nodes for
 * the reviews page. Only ever emits a rating the restaurant actually has.
 */
export interface ReviewInput {
  rating: number;
  text?: string | null;
  author?: string | null;
  date?: string | null;
}

export function reviewsJsonLd(opts: {
  name: string;
  url: string;
  ratingAverage?: string | number | null;
  ratingCount?: number | null;
  reviews: ReviewInput[];
}): Record<string, unknown> | null {
  const average = opts.ratingAverage != null ? Number(opts.ratingAverage) : NaN;
  const count = opts.ratingCount != null ? Number(opts.ratingCount) : NaN;
  const hasAggregate =
    Number.isFinite(average) && average > 0 && average <= 5 &&
    Number.isFinite(count) && count > 0;

  const reviews = (opts.reviews ?? []).filter(
    (review) => Number.isFinite(review.rating) && review.rating > 0
  );

  if (!hasAggregate && reviews.length === 0) return null;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': opts.url,
    name: opts.name,
    url: opts.url,
  };

  if (hasAggregate) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: average,
      reviewCount: count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (reviews.length > 0) {
    jsonLd.review = reviews.map((review) => ({
      '@type': 'Review',
      reviewRating: {
        '@type': 'Rating',
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1,
      },
      author: { '@type': 'Person', name: review.author || 'Diner' },
      ...(review.date ? { datePublished: review.date } : {}),
      ...(review.text ? { reviewBody: review.text } : {}),
    }));
  }

  return jsonLd;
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
