// hooks/useHydrated.ts
'use client';

import { useSyncExternalStore } from 'react';

/**
 * `true` once React has finished hydrating, `false` while the browser is still
 * hydrating server-rendered HTML.
 *
 * Auth state lives in `localStorage`, so it only exists on the client. The
 * navbar streams in behind a Suspense boundary, and React hydrates that
 * boundary *after* the shell's `AuthProvider` effect has already restored a
 * session — so a branch on `isAuthenticated` rendered the "logged in" button
 * while the server HTML still held the loading skeleton
 * ("Hydration failed because the server rendered HTML didn't match the
 * client").
 *
 * Reading hydration status through `useSyncExternalStore` keeps the server
 * snapshot and the first client render identical (both `false`), then
 * re-renders with the real client value, so auth-dependent UI can stay out of
 * the hydration comparison.
 */
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
