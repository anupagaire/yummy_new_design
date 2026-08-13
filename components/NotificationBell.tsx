'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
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
        return `/track-order/${d.order_id}`;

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
          <div className="fixed inset-x-3 top-16 z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 max-h-[70dvh] sm:max-h-96 overflow-auto bg-white rounded-2xl shadow-xl border border-primary/10">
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