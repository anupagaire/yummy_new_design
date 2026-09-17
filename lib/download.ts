import { apiFetch } from './api';

/**
 * File downloads for authenticated endpoints.
 *
 * CSV/report endpoints are served by the same JWT-protected API as everything
 * else, and the API reads the token from the `Authorization` header. A
 * `window.open('/api/v1/...')` therefore arrives with no credentials and is
 * rejected with 401 — the popup shows an error instead of downloading a file.
 * Fetch through `apiFetch` (which attaches the token and refreshes it on 401)
 * and hand the response to `downloadResponse`.
 */

/** Pull the server's filename out of `Content-Disposition`, if it sent one. */
export function filenameFrom(response: Response, fallback: string): string {
  const header = response.headers.get('Content-Disposition') || '';
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header);
  if (!match) return fallback;
  const name = decodeURIComponent(match[1].trim().replace(/^"|"$/g, ''));
  return name || fallback;
}

function saveBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

/**
 * Fetch an authenticated file and save it with the server's filename.
 *
 * Throws with the server's message (or the HTTP status when the body is not
 * JSON) so the caller can show a real reason instead of a silent no-download.
 */
export async function downloadFile(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  // `no-store` skips the 5s GET cache: a report must always be the fresh one.
  const res = await apiFetch(path, { cache: 'no-store' });
  if (!res.ok) {
    let detail = `Download failed (${res.status})`;
    try {
      const body = await res.json();
      detail =
        body?.detail ||
        body?.error ||
        body?.message ||
        (body?.errors ? Object.values(body.errors).flat()[0] : null) ||
        detail;
    } catch {
      /* non-JSON error body — keep the status message */
    }
    throw new Error(String(detail));
  }
  const blob = await res.blob();
  saveBlob(blob, filenameFrom(res, fallbackFilename));
}
