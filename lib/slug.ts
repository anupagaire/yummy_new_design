/**
 * URL slug helpers — one canonical implementation shared by the page routes,
 * the sitemap and the edge middleware.
 *
 * The old inline copies stripped every non-`[a-z0-9-]` character *without*
 * inserting a separator, so a name like `Chhitomitho_towakka` collapsed to the
 * un-searchable `chhitomithotowakka` — no word boundary for a crawler to match
 * "Chhitomitho", "towakka" or "Chhitomitho towakka" against. We now turn any
 * run of separators (spaces, underscores, `&`, punctuation) into a single dash
 * so words keep their boundaries: `chhitomitho-towakka`.
 */

/** Canonical slug: lowercase, separator runs collapsed to a single dash. */
export function toSlug(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * The pre-fix algorithm, kept only so legacy indexed URLs still resolve (and
 * can be permanently redirected to the canonical slug) instead of 404ing.
 */
export function toLegacySlug(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

/** True when `slug` matches the restaurant name under either scheme. */
export function matchesSlug(name: string, slug: string): boolean {
  return toSlug(name) === slug || toLegacySlug(name) === slug;
}
