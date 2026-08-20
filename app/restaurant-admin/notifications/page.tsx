'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bell, Clock, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications, Notification } from '@/context/NotificationContext';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';

const NOTIFICATION_ICONS: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  new_order: { icon: <Bell size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  order_status_changed: { icon: <CheckCircle size={16} />, color: '#b45309', bg: '#fef3c7' },
  order_ready: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  order_delivered: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  payment_approved: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  payment_rejected: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  subscription_activated: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  subscription_expired: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  grace_period_ending: { icon: <AlertCircle size={16} />, color: '#b45309', bg: '#fef3c7' },
  subscription_restricted: { icon: <AlertCircle size={16} />, color: '#c2410c', bg: '#fff4ed' },
  staff_grace_ended: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  new_review: { icon: <CheckCircle size={16} />, color: '#7c3aed', bg: '#ede9fe' },
  default: { icon: <Bell size={16} />, color: '#6b7280', bg: '#f3f4f6' },
};

function getNotificationStyle(type: string) {
  return NOTIFICATION_ICONS[type] || NOTIFICATION_ICONS.default;
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getNotificationPath(n: Notification): string | null {
  const d = n.data || {};
  switch (n.notification_type) {
    case 'new_order':
    case 'order_status_changed':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;
    case 'order_ready':
    case 'order_delivered':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;
    case 'subscription_activated':
    case 'subscription_expired':
    case 'grace_period_ending':
    case 'subscription_restricted':
    case 'staff_grace_ended':
      return `/restaurant-admin/subscription`;
    case 'payment_approved':
    case 'payment_rejected':
      return `/restaurant-admin/subscription`;
    case 'new_review':
      return `/restaurant-admin/review?highlight=${d.review_id}`;
    default:
      return null;
  }
}

export default function NotificationsPage() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const {
    notifications,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) {
      await markAsRead(n.id);
    }
    const path = getNotificationPath(n);
    if (path) {
      router.push(path);
    }
  };

  return (
    <SubscriptionGuard>
      <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-secondary">Notifications</h1>
            <p className="text-secondary text-sm mt-1">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` : 'All caught up!'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {unreadCount > 0 && (
              <Button
                onClick={markAllAsRead}
                variant="outline"
                className="flex items-center gap-2 text-sm"
              >
                <CheckCircle className="w-4 h-4" />
                Mark all as read
              </Button>
            )}
            <Button
              onClick={() => fetchNotifications()}
              disabled={loading}
              variant="outline"
              className="flex items-center gap-2 text-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="rounded-2xl p-4 border border-gray-100 bg-white">
                <div className="flex items-start gap-3">
                  <Skeleton className="w-10 h-10 rounded-xl bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48 bg-gray-200" />
                    <Skeleton className="h-3 w-full bg-gray-200" />
                    <Skeleton className="h-3 w-24 bg-gray-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-20 text-secondary">
            <div className="text-5xl mb-4">🔔</div>
            <p className="font-medium">No notifications yet</p>
            <p className="text-sm mt-1">Order updates and alerts will appear here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => {
              const style = getNotificationStyle(notification.notification_type);
              return (
                <div
                  key={notification.id}
                  onClick={() => handleNotificationClick(notification)}
                  className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                    notification.is_read
                      ? 'bg-white border-gray-100'
                      : 'bg-white border-secondary/20 shadow-sm'
                  }`}
                  style={!notification.is_read ? { borderLeft: `3px solid ${style.color}` } : {}}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: style.bg, color: style.color }}
                    >
                      {style.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`font-semibold text-sm ${notification.is_read ? 'text-gray-600' : 'text-gray-800'}`}>
                          {notification.title}
                        </p>
                        {!notification.is_read && (
                          <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                        )}
                      </div>
                      <p className={`text-sm mt-0.5 ${notification.is_read ? 'text-gray-400' : 'text-gray-600'}`}>
                        {notification.body}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="flex items-center gap-1 text-xs text-gray-400">
                          <Clock size={11} />
                          {formatTime(notification.created_on)}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0.5"
                          style={{ background: style.bg, color: style.color }}
                        >
                          {notification.notification_type.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SubscriptionGuard>
  );
}
