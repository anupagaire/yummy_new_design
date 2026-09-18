'use client';

import { useEffect, useState } from 'react';

/** Read `?highlight=<order_id>` from the current URL (client only). */
function readHighlightFromUrl(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('highlight');
    if (!raw) return null;
    const id = Number(raw);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

/**
 * Returns the order id from `?highlight=<order_id>` (set by notification deep
 * links) and scrolls the matching order card into view once the board loaded.
 *
 * Read from `window.location.search` rather than `useSearchParams` so the
 * workspace pages do not need a Suspense boundary just to support deep links.
 */
export function useHighlightedOrder(ordersReady = true): number | null {
  const [highlightId] = useState<number | null>(readHighlightFromUrl);

  useEffect(() => {
    if (!highlightId || !ordersReady) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`order-${highlightId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [highlightId, ordersReady]);

  return highlightId;
}
