'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bell, Clock, CheckCircle, AlertCircle, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNotifications, Notification } from '@/context/NotificationContext';
import { getNotificationPath } from '@/lib/notificationRoutes';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api';

const PAGE_SIZE = 10;

function getPageNumbers(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '…', total];
  if (current >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '…', current - 1, current, current + 1, '…', total];
}

const NOTIFICATION_ICONS: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  new_order: { icon: <Bell size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  order_item_added: { icon: <Bell size={16} />, color: '#2563eb', bg: '#eff6ff' },
  order_status_changed: { icon: <CheckCircle size={16} />, color: '#b45309', bg: '#fef3c7' },
  order_ready: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  order_delivered: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  order_dispatched: { icon: <Bell size={16} />, color: '#1d4ed8', bg: '#eff6ff' },
  order_nudged: { icon: <Bell size={16} />, color: '#b45309', bg: '#fef3c7' },
  order_escalated: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  payment_approved: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  payment_rejected: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  subscription_activated: { icon: <CheckCircle size={16} />, color: '#16a34a', bg: '#f0fdf4' },
  subscription_expired: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
  grace_period_ending: { icon: <AlertCircle size={16} />, color: '#b45309', bg: '#fef3c7' },
  subscription_restricted: { icon: <AlertCircle size={16} />, color: '#c2410c', bg: '#fff4ed' },
  limit_reached: { icon: <AlertCircle size={16} />, color: '#dc2626', bg: '#fef2f2' },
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



// Mobile Card Component
function NotificationMobileCard({ 
  notification, 
  onClick 
}: { 
  notification: Notification; 
  onClick: (n: Notification) => void;
}) {
  const style = getNotificationStyle(notification.notification_type);
  
  return (
    <div
      onClick={() => onClick(notification)}
      className={`rounded-xl p-3 border transition-all cursor-pointer ${
        notification.is_read
          ? 'bg-white border-gray-100'
          : 'bg-white border-[#513012]/20 shadow-sm'
      }`}
      style={!notification.is_read ? { borderLeft: `3px solid ${style.color}` } : {}}
    >
      <div className="flex items-start gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: style.bg, color: style.color }}
        >
          {style.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className={`font-semibold text-xs ${notification.is_read ? 'text-gray-600' : 'text-gray-800'}`}>
              {notification.title}
            </p>
            {!notification.is_read && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#513012] shrink-0 mt-1" />
            )}
          </div>
          <p className={`text-xs mt-0.5 ${notification.is_read ? 'text-gray-400' : 'text-gray-600'} line-clamp-2`}>
            {notification.body}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
              <Clock size={10} />
              {formatTime(notification.created_on)}
            </span>
            <Badge
              variant="secondary"
              className="text-[9px] px-1.5 py-0.5"
              style={{ background: style.bg, color: style.color }}
            >
              {(notification.notification_type || 'info').replace(/_/g, ' ')}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  // Badge/unread header comes from the shared, authoritative context counter.
  const { unreadCount, markAsRead, markAllAsRead } = useNotifications();

  // Server-side pagination: the list API is now paginated, so the page cannot
  // rely on the bell's (first-page) context list for its full history.
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const loadPage = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/v1/notifications/notifications/?page=${p}&page_size=${PAGE_SIZE}`);
      if (!res.ok) return;
      const data = await res.json();
      setNotifications((data.results || []) as Notification[]);
      setTotalCount(data.count ?? 0);
      setTotalPages(data.total_pages ?? Math.max(1, Math.ceil((data.count ?? 0) / PAGE_SIZE)));
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch the requested page whenever it changes
  useEffect(() => {
    loadPage(page);
  }, [page, loadPage]);

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) {
      await markAsRead(n.id);
      setNotifications(prev => prev.map(x => (x.id === n.id ? { ...x, is_read: true } : x)));
    }
    const path = getNotificationPath(n);
    if (path) {
      router.push(path);
    }
  };

  const handleRefresh = () => {
    loadPage(page);
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
    // Reflect the new read state on the current page
    setNotifications(prev => prev.map(x => ({ ...x, is_read: true })));
  };

  return (
    <SubscriptionGuard>
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012]">Notifications</h1>
            <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
              {unreadCount > 0 
                ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` 
                : 'All caught up! 🎉'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {unreadCount > 0 && (
              <Button
                onClick={handleMarkAllAsRead}
                variant="outline"
                size="sm"
                className="flex items-center gap-1.5 text-xs sm:text-sm"
              >
                <CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden xs:inline">Mark all as read</span>
                <span className="xs:hidden">Mark read</span>
              </Button>
            )}
            <Button
              onClick={handleRefresh}
              disabled={loading}
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5 text-xs sm:text-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden xs:inline">Refresh</span>
            </Button>
          </div>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="space-y-2.5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="rounded-xl p-3 sm:p-4 border border-gray-100 bg-white">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <Skeleton className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-gray-200" />
                  <div className="flex-1 space-y-1.5 sm:space-y-2">
                    <Skeleton className="h-3.5 sm:h-4 w-32 sm:w-48 bg-gray-200" />
                    <Skeleton className="h-2.5 sm:h-3 w-full bg-gray-200" />
                    <Skeleton className="h-2.5 sm:h-3 w-20 sm:w-24 bg-gray-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16 sm:py-20 text-gray-500">
            <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">🔔</div>
            <p className="font-medium text-sm sm:text-base">No notifications yet</p>
            <p className="text-xs sm:text-sm mt-0.5">Order updates and alerts will appear here.</p>
          </div>
        ) : (
          <>
            {/* Notifications List */}
            <div className="space-y-2 sm:space-y-3">
              {/* Desktop View */}
              <div className="hidden sm:block space-y-2.5">
                {notifications.map((notification) => {
                  const style = getNotificationStyle(notification.notification_type);
                  return (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`rounded-xl sm:rounded-2xl p-3 sm:p-4 border transition-all cursor-pointer ${
                        notification.is_read
                          ? 'bg-white border-gray-100 hover:border-gray-200'
                          : 'bg-white border-[#513012]/20 shadow-sm hover:shadow-md'
                      }`}
                      style={!notification.is_read ? { borderLeft: `3px solid ${style.color}` } : {}}
                    >
                      <div className="flex items-start gap-3 sm:gap-4">
                        <div
                          className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0"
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
                              <span className="w-1.5 h-1.5 rounded-full bg-[#513012] shrink-0" />
                            )}
                          </div>
                          <p className={`text-sm mt-0.5 ${notification.is_read ? 'text-gray-400' : 'text-gray-600'}`}>
                            {notification.body}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="flex items-center gap-0.5 text-xs text-gray-400">
                              <Clock size={11} />
                              {formatTime(notification.created_on)}
                            </span>
                            <Badge
                              variant="secondary"
                              className="text-[10px] px-2 py-0.5"
                              style={{ background: style.bg, color: style.color }}
                            >
                              {(notification.notification_type || 'info').replace(/_/g, ' ')}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile View */}
              <div className="sm:hidden space-y-2">
                {notifications.map((notification) => (
                  <NotificationMobileCard
                    key={notification.id}
                    notification={notification}
                    onClick={handleNotificationClick}
                  />
                ))}
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400 order-2 sm:order-1">
                  Page {page} of {totalPages} · {totalCount} notifications
                </p>
                <div className="flex items-center gap-1 order-1 sm:order-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <div className="flex items-center gap-0.5">
                    {getPageNumbers(page, totalPages).map((p, i) =>
                      p === '…' ? (
                        <span key={`e-${i}`} className="px-1.5 text-xs text-gray-400 select-none">…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => setPage(Number(p))}
                          className={`min-w-[28px] sm:min-w-[32px] px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg text-xs border transition ${
                            p === page
                              ? 'bg-[#513012] text-white border-[#513012] font-semibold'
                              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )}
                  </div>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </SubscriptionGuard>
  );
}