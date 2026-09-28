const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export async function getWebsiteContent() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${BASE_URL}/api/v1/website-content/all/`, {
      next: { revalidate: 3600 },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * The About page's own content block (a distinct endpoint from `all`).
 *
 * Fetched on the server so the marketing copy is part of the initial HTML
 * and indexable, instead of being injected by a client-side effect after the
 * page (and a set of skeletons) has already painted.
 */
export async function getAboutPageContent(): Promise<unknown> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${BASE_URL}/api/v1/website-content/about-page/`, {
      next: { revalidate: 3600 },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) return null;
    const json = await res.json();
    return json.aboutPageContent ?? json;
  } catch {
    return null;
  }
}
