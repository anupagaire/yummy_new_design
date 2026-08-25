/**
 * Resolve the Go SSE server base URL from the Django API URL.
 *
 * In production, Nginx proxies /sse → Go SSE, so the API URL works as-is.
 * In local dev, Django runs on :8000 and Go SSE runs on :8080 (same host).
 */
export function resolveGoSSEBase(apiUrl: string): string {
  try {
    const url = new URL(apiUrl);
    // Only override port for local dev without Docker:
    //   Django runs on :8000 → Go SSE runs on :8080 (same host).
    // In Docker/production, Nginx proxies /sse → Go SSE, so use the same origin.
    // We check the raw string for ':8000' because the URL parser strips
    // default ports like :80, making url.port === '' which is ambiguous.
    const isLocalhost = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
    const isDjangoPort = apiUrl.includes(':8000');
    if (isLocalhost && isDjangoPort) {
      url.port = '8080';
    }
    return url.origin;
  } catch {
    return 'http://127.0.0.1:8080';
  }
}
