'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
<<<<<<< HEAD
import { useNotifications, Notification } from '@/context/NotificationContext';

export default function NotificationBell() {
  const router = useRouter();
  const {
    unreadCount,
    notifications,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
=======
import { apiFetch } from '@/lib/api';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface Notification {
  id: number;
  notification_type: string;
  title: string;
  body: string;
  data: any;
  is_read: boolean;
  created_on: string;
}

export default function NotificationBell() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const realtime = useRealtimeStream();

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await apiFetch('/api/v1/notifications/notifications/unread_count/');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.count ?? 0);
      }
    } catch {
      // fail silently
    }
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
      await apiFetch(`/api/v1/notifications/notifications/${id}/mark_read/`, {
        method: 'POST',
      });
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };
>>>>>>> a0a88cf8c453941e4655922f70c1c42f6fd187db

  const [showDropdown, setShowDropdown] = useState(false);

  // ── Notification type → route mapper ─────────────────────────────
  const getNotificationPath = (n: Notification): string | null => {
    const d = n.data || {};

    switch (n.notification_type) {
      case 'new_order':
      case 'order_status_changed':
        return `/restaurant-admin/orders?highlight=${d.order_id}`;

      case 'subscription_activated':
      case 'subscription_expired':
      // grace-period related notifications route to the same
      // subscription management page as the existing subscription types.
      case 'grace_period_ending':
      case 'subscription_restricted':
      case 'staff_grace_ended':
        return `/dashboard/subscription`;

      case 'payment_approved':
      case 'payment_rejected':
        return `/dashboard/subscription?highlight=${d.payment_request_id}`;

      case 'new_registration':
        return `/super-admin/restaurant-applications?highlight=${d.registration_id}`;

      case 'new_contact_message':
        return `/super-admin/contact?highlight=${d.message_id}`;

      case 'new_review':
        return `/restaurant-admin/review?highlight=${d.review_id}`;

      // customer-facing routes — add/adjust as your app needs
      case 'order_ready':
      case 'order_delivered':
        return `/orders/${d.order_id}`;

      default:
        return null;
    }
  };

  // grace-period related types get an accent color + (for
  // grace_period_ending) a prominent inline "Renew Now" action button,
  // instead of relying on the whole row being clickable.
  const GRACE_NOTIFICATION_STYLES: Record<string, { accent: string; bg: string }> = {
    grace_period_ending: { accent: '#b45309', bg: 'rgba(180,83,9,0.06)' },   // amber
    subscription_restricted: { accent: '#c2410c', bg: 'rgba(234,88,12,0.06)' }, // orange
    staff_grace_ended: { accent: '#dc2626', bg: 'rgba(220,38,38,0.06)' },   // red
  };

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) {
      await markAsRead(n.id);
    }
    setShowDropdown(false);

    const path = getNotificationPath(n);
    if (path) {
      router.push(path);
    }
  };

<<<<<<< HEAD
=======
  // Initial load
  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  // When rendered inside the admin layout, reuse the single shared SSE stream
  // instead of opening a second connection.
  useEffect(() => {
    if (!realtime) return;
    const unNotif = realtime.subscribe('notification', (notif: Notification) => {
      setNotifications(prev => [notif, ...prev]);
      setUnreadCount(prev => prev + 1);
    });
    const unHeart = realtime.subscribe('heartbeat', (ev: { unread_count?: number }) => {
      const count = ev?.unread_count;
      if (typeof count === 'number') setUnreadCount(count);
    });
    return () => {
      unNotif();
      unHeart();
    };
  }, [realtime]);

  // ── SSE connection with auto-reconnect + tab-visibility handling ──
  // Skipped when the admin layout's shared RealtimeProvider is present.
  useEffect(() => {
    if (realtime) return;
    let sseInstance: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setInterval> | null = null;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let backoffDelay = 3000;
    let disposed = false;
    // Monotonic attempt counter: if two connectSSE() calls overlap (visibility
    // event + error retry + 10-min interval), only the newest one may create
    // the EventSource — otherwise a stale call leaks a second open stream.
    let attempt = 0;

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

    const closeSSE = () => {
      if (sseInstance) {
        sseInstance.close();
        sseInstance = null;
        eventSourceRef.current = null;
      }
      if (retryTimeout) clearTimeout(retryTimeout);
      retryTimeout = null;
    };

    const connectSSE = async (forceRefresh = false) => {
      const myAttempt = ++attempt;
      if (disposed) return;
      closeSSE();

      let token = localStorage.getItem('access_token');
      if (forceRefresh || !token) {
        const refreshed = await refreshAccessToken();
        if (refreshed) token = refreshed;
      }
      if (!token || disposed) return;
      // A newer connectSSE() started while we were refreshing the token —
      // abandon so only one EventSource is ever created.
      if (myAttempt !== attempt) return;

      const es = new EventSource(
        `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${token}`
      );
      sseInstance = es;
      eventSourceRef.current = es;

      es.addEventListener('notification', (event: MessageEvent) => {
        const notif: Notification = JSON.parse(event.data);
        setNotifications(prev => [notif, ...prev]);
        setUnreadCount(prev => prev + 1);
      });

      es.addEventListener('heartbeat', (event: MessageEvent) => {
        const { unread_count } = JSON.parse(event.data);
        setUnreadCount(unread_count);
      });

      es.onopen = () => {
        backoffDelay = 3000; // healthy connection → reset backoff
        // Re-sync the unread count after a reconnect so notifications missed
        // during the gap still show up (Redis pub/sub is ephemeral).
        fetchUnreadCount();
      };

      es.onerror = () => {
        es.close();
        if (sseInstance === es) sseInstance = null;
        if (disposed) return;
        // Token expire भएर हो कि भनेर मानेर, फेरि जोड्दा token refresh गर्ने
        // with exponential backoff (3s → 6s → 12s → … 30s max) so a flapping
        // stream doesn't hammer the server with reconnect attempts.
        retryTimeout = setTimeout(() => connectSSE(true), backoffDelay);
        backoffDelay = Math.min(backoffDelay * 2, 30000);
      };
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        // Reconnect when the tab regains focus (stream may have been closed).
        if (!sseInstance) connectSSE(true);
      } else if (document.visibilityState === 'hidden') {
        // A hidden tab's stream still occupies a server thread — release it
        // instead of letting it pin a gunicorn thread indefinitely.
        closeSSE();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    connectSSE();

    reconnectTimer = setInterval(() => {
      // Never open a stream in a hidden tab (would leak a background
      // connection the visibility handler can't close).
      if (document.hidden) return;
      connectSSE(true); // प्रत्येक 10 मिनेटमा token forcibly refresh गरेर जोड्ने
    }, 10 * 60 * 1000);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sseInstance) sseInstance.close();
      if (reconnectTimer) clearInterval(reconnectTimer);
      if (retryTimeout) clearTimeout(retryTimeout);
    };
  }, [realtime]);
>>>>>>> a0a88cf8c453941e4655922f70c1c42f6fd187db
  const handleToggle = () => {
    setShowDropdown(prev => {
      const next = !prev;
      if (next) fetchNotifications();
      return next;
    });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        className="relative p-2 rounded-lg hover:bg-primary/5 transition-colors"
      >
        <Bell className="w-5 h-5 text-primary" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowDropdown(false)}
          />
          <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-auto bg-white rounded-2xl shadow-xl border border-primary/10 z-50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 sticky top-0 bg-white">
              <p className="font-semibold text-primary">Notifications</p>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-xs text-accent hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {loading ? (
              <div className="p-6 text-center text-sm text-gray-500">Loading...</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-500">No notifications</div>
            ) : (
              notifications.map(n => {
                const graceStyle = GRACE_NOTIFICATION_STYLES[n.notification_type];
                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`px-4 py-3 border-b border-gray-50 cursor-pointer hover:bg-primary/5 ${
                      !n.is_read ? 'bg-primary/3' : ''
                    }`}
                    style={
                      graceStyle
                        ? { borderLeft: `3px solid ${graceStyle.accent}`, background: !n.is_read ? graceStyle.bg : undefined }
                        : undefined
                    }
                  >
                    <div className="flex items-start gap-2">
                      {!n.is_read && (
                        <span
                          className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                          style={{ background: graceStyle ? graceStyle.accent : '#ef4444' }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {n.title}
                        </p>
                        <p className="text-xs text-gray-600 line-clamp-2">{n.body}</p>
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-[11px] text-gray-400">
                            {formatTime(n.created_on)}
                          </p>

                          {/* prominent inline action for grace_period_ending */}
                          {n.notification_type === 'grace_period_ending' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleNotificationClick(n);
                              }}
                              className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                              style={{ background: graceStyle?.accent, color: '#fff' }}
                            >
                              Renew Now
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}