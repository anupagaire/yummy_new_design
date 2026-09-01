'use client';

import { useEffect, useRef, useMemo } from 'react';
import { useNotifications } from '@/context/NotificationContext';
import { apiFetch } from '@/lib/api';

/**
 * Automatically marks all unread notifications of the given types as read
 * when the component mounts. Uses the bulk `mark_read_by_type` endpoint
 * so it's a single API call regardless of how many notifications match.
 *
 * @example
 *   useMarkNotificationsRead(['payment_rejected', 'payment_approved']);
 */
export function useMarkNotificationsRead(types: string[]) {
  const { unreadCount, fetchNotifications } = useNotifications();
  const doneRef = useRef(false);

  // Stabilize the types reference so the effect doesn't re-run on every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableKey = useMemo(() => [...types].sort().join(','), [types.join(',')]);

  useEffect(() => {
    if (doneRef.current || types.length === 0 || unreadCount === 0) return;
    doneRef.current = true;

    (async () => {
      try {
        const res = await apiFetch('/api/v1/notifications/notifications/mark_read_by_type/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ types }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.marked_read > 0) {
            fetchNotifications();
          }
        }
      } catch {
        // Silent fail — the bell will just stay stale until next manual read
      }
    })();
    // stableKey is the memoized identity — types is captured in closure for the POST body
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stableKey, unreadCount, fetchNotifications]);
}
