/**
 * Broadcasts a same-tab "auth tokens changed" event.
 *
 * localStorage writes only fire `storage` events in OTHER tabs, so consumers
 * that need to react to token changes in the current tab (e.g. RealtimeProvider
 * must close an old user's SSE stream and open one for the new token) listen
 * for this custom window event instead.
 */
export function dispatchAuthTokensChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('auth-tokens-changed'));
}
