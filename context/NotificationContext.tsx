'use client';

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { apiFetch } from '@/lib/api';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';

export interface Notification {
  id: number;
  notification_type: string;
  title: string;
  body: string;
  data: any;
  is_read: boolean;
  created_on: string;
}

export interface Toast extends Notification {
  toastId: string; // unique per popup, so the same notification can be dismissed independently
}

interface NotificationContextValue {
  unreadCount: number;
  notifications: Notification[];
  toasts: Toast[];
  loading: boolean;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  /** Mark all unread notifications of the given types as read (bulk endpoint). */
  markReadByType: (types: string[], ticketId?: number) => Promise<void>;
  dismissToast: (toastId: string) => void;
}

// Normalize notification objects from SSE (which may use different field names
// than the REST API). Ensures notification_type and created_on are always set.
function normalizeNotification(raw: any): Notification {
  return {
    id: raw.id,
    notification_type: raw.notification_type || raw.type || 'info',
    title: raw.title || '',
    body: raw.body || '',
    data: raw.data || {},
    is_read: raw.is_read ?? false,
    created_on: raw.created_on || raw.created_at || new Date().toISOString(),
  };
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}

// Keep the badge authoritative: it must come from the server unread_count
// endpoint / SSE heartbeats, never re-derived from a (possibly partial) list.
const NOTIFICATION_LIST_PAGE_SIZE = 50;
// Safety-net interval to re-pull the authoritative unread count. SSE heartbeats
// keep the badge in sync (~2s on the Django fallback stream), so this timer only
// matters when SSE is down. Kept long to avoid a REST request every minute.
const UNREAD_RESYNC_MS = 300_000;
const TOAST_LIFETIME_MS = 6_000;
// Toasts for these types never auto-dismiss: a missed waiter call is exactly
// what the notification center exists to prevent. They are also clickable in
// `NotificationToastContainer` (navigate + mark read).
// `order_escalated` joins them: it is the "nobody has acted on this order"
// alarm, i.e. exactly the one that must not scroll away. Dispatch/nudge stay
// non-sticky because a bulk hand-off can raise many at once.
const STICKY_TOAST_TYPES = new Set([
  'waiter_called',
  'order_assigned',
  'order_ready',
  'order_escalated',
]);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loading, setLoading] = useState(false);
  // Ids already counted by this client (from the REST list or a prior SSE
  // delivery). Guards against double-incrementing the badge when an SSE event
  // races with the initial list fetch or a reconnect replays an event.
  const seenNotifIdsRef = useRef<Set<number>>(new Set());

  const markSeen = useCallback((list: Notification[]) => {
    for (const n of list) {
      if (Number.isFinite(n.id)) seenNotifIdsRef.current.add(n.id);
    }
  }, []);

  useEffect(() => {
    markSeen(notifications);
  }, [notifications, markSeen]);

  // Shared SSE connection owned by RealtimeProvider (root layout).
  // This context never opens its own EventSource — it only subscribes.
  const realtime = useRealtimeStream();

  // Guards so the unread_count REST call is not spammed. SSE heartbeats already
  // carry the authoritative count, which makes the REST call unnecessary.
  const lastCountFetchRef = useRef(0);
  const lastHeartbeatRef = useRef(0);
  const sseConnectedRef = useRef(false);

  const fetchUnreadCount = useCallback(async (force = false) => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    const now = Date.now();
    if (!force) {
      // Recently fetched → skip.
      if (now - lastCountFetchRef.current < 30_000) return;
      // SSE is live and delivered a heartbeat recently → the count is already
      // authoritative from the stream, so skip the REST round-trip entirely.
      if (sseConnectedRef.current && now - lastHeartbeatRef.current < 30_000) return;
    }
    lastCountFetchRef.current = now;
    try {
      const res = await apiFetch('/api/v1/notifications/notifications/unread_count/');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.count ?? 0);
      }
    } catch {}
  }, []);

  const fetchNotifications = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    try {
      setLoading(true);
      const res = await apiFetch(`/api/v1/notifications/notifications/?page_size=${NOTIFICATION_LIST_PAGE_SIZE}`);
      if (res.ok) {
        const data = await res.json();
        const results = (data.results || []).map(normalizeNotification);
        markSeen(results);
        setNotifications(results);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Both mark-read calls only touch local state when the server actually
  // accepted the write. Updating optimistically on a failed request used to
  // show the bell as cleared while the row stayed unread server-side, so the
  // notification "came back" on the next refresh.
  const markAsRead = async (id: number) => {
    try {
      const res = await apiFetch(`/api/v1/notifications/notifications/${id}/mark_read/`, { method: 'POST' });
      if (!res.ok) return;
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {}
  };

  const markAllAsRead = async () => {
    try {
      const res = await apiFetch('/api/v1/notifications/notifications/mark_all_read/', { method: 'POST' });
      if (!res.ok) return;
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {}
  };

  const dismissToast = useCallback((toastId: string) => {
    setToasts(prev => prev.filter(t => t.toastId !== toastId));
  }, []);

  const markReadByType = useCallback(async (types: string[], ticketId?: number) => {
    const token = localStorage.getItem('access_token');
    if (!token || types.length === 0) return;
    try {
      const body: Record<string, unknown> = { types };
      // When opening one support ticket, scope the mark-read to that ticket so
      // other tickets' unread dots stay intact.
      if (ticketId !== undefined) body.ticket_id = ticketId;
      const res = await apiFetch('/api/v1/notifications/notifications/mark_read_by_type/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const data = await res.json();
        const marked = Number(data.marked_read ?? 0);
        if (marked > 0) {
          // Decrement by the server-reported count, not by re-deriving the
          // badge from a (possibly partial) list page.
          setUnreadCount(prev => Math.max(0, prev - marked));
          setNotifications(prev =>
            prev.map(n =>
              types.includes(n.notification_type) &&
              (ticketId === undefined || Number(n.data?.ticket_id) === ticketId)
                ? { ...n, is_read: true }
                : n,
            ),
          );
        }
      }
    } catch {}
  }, []);

  const pushToast = useCallback(
    (n: Notification) => {
      // Deduplicate: if a toast for this notification id already exists, skip it.
      const toastId = `${n.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts(prev => {
        if (prev.some(t => t.id === n.id)) return prev;
        if (!STICKY_TOAST_TYPES.has(n.notification_type)) {
          window.setTimeout(() => dismissToast(toastId), TOAST_LIFETIME_MS);
        }
        return [...prev, { ...n, toastId }];
      });
    },
    [dismissToast],
  );

  // Track SSE connectivity so the resync can skip REST while the stream is live.
  useEffect(() => {
    sseConnectedRef.current = Boolean(realtime?.connected);
  }, [realtime?.connected]);

  // Initial load — fetch both the unread count and the notifications list
  useEffect(() => {
    fetchUnreadCount(true);
    fetchNotifications();
  }, [fetchUnreadCount, fetchNotifications]);

  // Periodic authoritative unread-count resync + resync when the tab becomes
  // visible again or the auth tokens change (login/logout/refresh).
  useEffect(() => {
    const resync = () => {
      if (typeof localStorage === 'undefined') return;
      if (localStorage.getItem('access_token')) fetchUnreadCount();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') resync();
    };
    const onAuthChange = () => fetchUnreadCount(true);

    const id = window.setInterval(resync, UNREAD_RESYNC_MS);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('auth-tokens-changed', onAuthChange);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('auth-tokens-changed', onAuthChange);
    };
  }, [fetchUnreadCount]);

  // Subscribe to the shared RealtimeProvider stream instead of opening a
  // second EventSource. If this context is mounted somewhere RealtimeProvider
  // isn't (e.g. customer layout without the shared connection), `realtime`
  // is null and live updates simply won't arrive until fetchNotifications()
  // is called manually (dropdown open) — no crash, just no push updates.
  useEffect(() => {
    if (!realtime) return;

    const unNotif = realtime.subscribe<any>('notification', (notif) => {
      const normalized = normalizeNotification(notif);
      // Already delivered/fetched by this client — ignore replays/races so the
      // badge is not double-incremented.
      if (Number.isFinite(normalized.id) && seenNotifIdsRef.current.has(normalized.id)) {
        return;
      }
      if (Number.isFinite(normalized.id)) {
        seenNotifIdsRef.current.add(normalized.id);
      }
      setNotifications(prev => {
        if (prev.some(n => n.id === normalized.id)) return prev;
        return [normalized, ...prev];
      });
      setUnreadCount(prev => prev + 1);
      pushToast(normalized);
    });

    const unHeart = realtime.subscribe<{ unread_count?: number }>('heartbeat', (ev) => {
      lastHeartbeatRef.current = Date.now();
      if (typeof ev?.unread_count === 'number') setUnreadCount(ev.unread_count);
    });

    return () => {
      unNotif();
      unHeart();
    };
  }, [realtime, pushToast]);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        notifications,
        toasts,
        loading,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        markReadByType,
        dismissToast,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}