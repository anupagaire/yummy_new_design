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
