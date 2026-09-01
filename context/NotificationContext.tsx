'use client';

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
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

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loading, setLoading] = useState(false);

  // Shared SSE connection owned by RealtimeProvider (root layout).
  // This context never opens its own EventSource — it only subscribes.
  const realtime = useRealtimeStream();

  const fetchUnreadCount = useCallback(async () => {
     const token = localStorage.getItem('access_token');
  if (!token) return; 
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
      const res = await apiFetch('/api/v1/notifications/notifications/?page_size=20');
      if (res.ok) {
        const data = await res.json();
        const results = (data.results || []).map(normalizeNotification);
        setNotifications(results);
        // Sync unread count from the authoritative server list
        const unreadFromServer = results.filter((n: Notification) => !n.is_read).length;
        setUnreadCount(unreadFromServer);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const markAsRead = async (id: number) => {
    try {
      await apiFetch(`/api/v1/notifications/notifications/${id}/mark_read/`, { method: 'POST' });
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {}
  };

  const markAllAsRead = async () => {
    try {
      await apiFetch('/api/v1/notifications/notifications/mark_all_read/', { method: 'POST' });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {}
  };

  const dismissToast = (toastId: string) => {
    setToasts(prev => prev.filter(t => t.toastId !== toastId));
  };

 const pushToast = (n: Notification) => {
  // Deduplicate: if a toast for this notification id already exists, skip it.
  setToasts(prev => {
    if (prev.some(t => t.id === n.id)) return prev;
    const toastId = `${n.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setTimeout(() => dismissToast(toastId), 6000);
    return [...prev, { ...n, toastId }];
  });
};

  // Initial load — fetch both the unread count and the notifications list
  useEffect(() => {
    fetchUnreadCount();
    fetchNotifications();
  }, [fetchUnreadCount, fetchNotifications]);

  // Subscribe to the shared RealtimeProvider stream instead of opening a
  // second EventSource. If this context is mounted somewhere RealtimeProvider
  // isn't (e.g. customer layout without the shared connection), `realtime`
  // is null and live updates simply won't arrive until fetchNotifications()
  // is called manually (dropdown open) — no crash, just no push updates.
  useEffect(() => {
    if (!realtime) return;

const unNotif = realtime.subscribe<any>('notification', (notif) => {
  const normalized = normalizeNotification(notif);
  setNotifications(prev => {
    if (prev.some(n => n.id === normalized.id)) return prev;
    return [normalized, ...prev];
  });
  setUnreadCount(prev => prev + 1);
  pushToast(normalized);
});

   const unHeart = realtime.subscribe<{ unread_count?: number }>('heartbeat', (ev) => {
  if (typeof ev?.unread_count === 'number') setUnreadCount(ev.unread_count);
});

    return () => {
      unNotif();
      unHeart();
    };
  }, [realtime]);

  return (
    <NotificationContext.Provider
      value={{ unreadCount, notifications, toasts, loading, fetchNotifications, markAsRead, markAllAsRead, dismissToast }}
    >
      {children}
    </NotificationContext.Provider>
  );
}