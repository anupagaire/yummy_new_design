'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useNotifications, Notification } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';

/**
 * Keeps the notification badge "honest" while the user is on the page that
 * handles notifications of the given types (orders, reviews, payments, …):
 *
 * 1. On mount, any existing unread notifications of these types are marked
 *    read (one bulk `mark_read_by_type` call).
 * 2. When the tab becomes visible again, the bulk mark re-runs — covering
 *    notifications that arrived while the tab was in the background.
 * 3. While the page is open AND visible, each newly-arriving SSE notification
 *    of a matching type is marked read immediately, so the bell number stays
 *    at zero instead of climbing while the user is already looking at the
 *    very page the notification points to.
 *
 * @example
 *   useMarkNotificationsRead(['payment_rejected', 'payment_approved']);
 */
export function useMarkNotificationsRead(types: string[]) {
  const { markReadByType, markAsRead } = useNotifications();
  const realtime = useRealtimeStream();
  const typesRef = useRef<string[]>(types);
  typesRef.current = types;
  const markingRef = useRef(false);

  const bulkMark = useCallback(async () => {
    if (markingRef.current || typesRef.current.length === 0) return;
    markingRef.current = true;
    try {
      await markReadByType(typesRef.current);
    } finally {
      markingRef.current = false;
    }
  }, [markReadByType]);

  // 1. Mark existing unread notifications read when the page mounts.
  useEffect(() => {
    if (types.length === 0) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      bulkMark();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Re-mark whenever the page becomes visible again (gap coverage).
  useEffect(() => {
    if (types.length === 0) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') bulkMark();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [types.length, bulkMark]);

  // 3. Live arrivals while the page is visible are marked read immediately.
  useEffect(() => {
    if (!realtime || types.length === 0) return;
    const un = realtime.subscribe<Notification>('notification', (n) => {
      if (!typesRef.current.includes(n?.notification_type)) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (n && Number.isFinite(n.id)) markAsRead(n.id);
    });
    return un;
  }, [realtime, types.length, markAsRead]);
}
