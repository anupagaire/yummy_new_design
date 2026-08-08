'use client';

import { createContext, useContext, useState, useRef, useCallback, useEffect, ReactNode } from 'react';
import { apiFetch } from '@/lib/api';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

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
  const eventSourceRef = useRef<EventSource | null>(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await apiFetch('/api/v1/notifications/notifications/unread_count/');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.count ?? 0);
      }
    } catch {}
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/v1/notifications/notifications/?page_size=20');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.results || []);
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
    const toastId = `${n.id}-${Date.now()}`;
    setToasts(prev => [...prev, { ...n, toastId }]);
    // auto-dismiss after 6s, user can also close manually with X
    setTimeout(() => dismissToast(toastId), 6000);
  };

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  useEffect(() => {
    let sseInstance: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setInterval> | null = null;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;

    const refreshAccessToken = async (): Promise<string | null> => {
      try {
        const refresh = localStorage.getItem('refresh_token');
        if (!refresh) return null;
        const res = await fetch(`${BASE_URL}/api/v1/token/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        localStorage.setItem('access_token', data.access);
        return data.access;
      } catch {
        return null;
      }
    };

    const connectSSE = async (forceRefresh = false) => {
      if (sseInstance) sseInstance.close();

      let token = localStorage.getItem('access_token');
      if (forceRefresh || !token) {
        const refreshed = await refreshAccessToken();
        if (refreshed) token = refreshed;
      }
      if (!token) return;

      const es = new EventSource(
        `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${token}`
      );
      sseInstance = es;
      eventSourceRef.current = es;

      es.addEventListener('notification', (event: MessageEvent) => {
        const notif: Notification = JSON.parse(event.data);
        setNotifications(prev => [notif, ...prev]);
        setUnreadCount(prev => prev + 1);
        pushToast(notif); // <-- this is what makes it show up without clicking the bell
      });

      es.addEventListener('heartbeat', (event: MessageEvent) => {
        const { unread_count } = JSON.parse(event.data);
        setUnreadCount(unread_count);
      });

      es.onerror = () => {
        es.close();
        retryTimeout = setTimeout(() => connectSSE(true), 3000);
      };
    };

    connectSSE();
    reconnectTimer = setInterval(() => connectSSE(true), 10 * 60 * 1000);

    return () => {
      if (sseInstance) sseInstance.close();
      if (reconnectTimer) clearInterval(reconnectTimer);
      if (retryTimeout) clearTimeout(retryTimeout);
    };
  }, []);

  return (
    <NotificationContext.Provider
      value={{ unreadCount, notifications, toasts, loading, fetchNotifications, markAsRead, markAllAsRead, dismissToast }}
    >
      {children}
    </NotificationContext.Provider>
  );
}