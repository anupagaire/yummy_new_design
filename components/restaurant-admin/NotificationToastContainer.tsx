'use client';

import { CheckCircle2, AlertCircle, BellRing, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { useNotifications, type Toast } from '@/context/NotificationContext';
import { useAuth } from '@/context/AuthContext';
import { getNotificationPath } from '@/lib/notificationRoutes';

const TOAST_STYLES: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
  // Success / positive
  new_order:                { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  order_ready:              { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  order_delivered:          { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  subscription_activated:   { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  payment_approved:         { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  new_review:               { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  registration_approved:    { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },

  // Priority / action — these are the sticky, clickable ones.
  waiter_called:            { bg: 'bg-accent', text: 'text-white', icon: <BellRing className="w-5 h-5 mt-0.5 shrink-0 animate-bounce" /> },
  order_assigned:           { bg: 'bg-blue-700', text: 'text-blue-50', icon: <BellRing className="w-5 h-5 mt-0.5 shrink-0" /> },
  order_dispatched:         { bg: 'bg-blue-700', text: 'text-blue-50', icon: <BellRing className="w-5 h-5 mt-0.5 shrink-0" /> },

  // Coverage escalations — sticky, and the loudest treatment we have.
  order_escalated:          { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 animate-pulse" /> },
  order_nudged:             { bg: 'bg-amber-600', text: 'text-amber-50', icon: <BellRing className="w-5 h-5 mt-0.5 shrink-0" /> },

  // Warning / amber
  order_status_changed:     { bg: 'bg-amber-600', text: 'text-amber-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
  grace_period_ending:      { bg: 'bg-amber-600', text: 'text-amber-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },

  // Error / red
  subscription_expired:     { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
  subscription_restricted:  { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
  staff_grace_ended:        { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
  payment_rejected:         { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
  registration_rejected:    { bg: 'bg-red-700', text: 'text-red-50', icon: <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" /> },
};

function getToastStyle(type: string) {
  return TOAST_STYLES[type] ?? { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> };
}

export default function NotificationToastContainer() {
  const { toasts, dismissToast, markAsRead } = useNotifications();
  const { currentUser } = useAuth();
  const router = useRouter();
  const role = (currentUser?.role ?? '').toLowerCase();

  if (toasts.length === 0) return null;

  const openToast = async (t: Toast) => {
    if (!t.is_read) {
      await markAsRead(t.id).catch(() => {});
    }
    const path = getNotificationPath(t, role);
    dismissToast(t.toastId);
    if (path) router.push(path);
  };

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[360px] max-w-[92vw]">
      {toasts.map(t => {
        const style = getToastStyle(t.notification_type);
        return (
          <div
            key={t.toastId}
            className={`flex items-start gap-2 ${style.bg} text-white rounded-lg shadow-lg px-4 py-3 animate-in slide-in-from-top-2`}
          >
            <button
              type="button"
              onClick={() => openToast(t)}
              className="flex min-w-0 flex-1 items-start gap-2 text-left"
            >
              {style.icon}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold truncate">{t.title}</span>
                <span className={`block text-xs ${style.text} line-clamp-2`}>{t.body}</span>
                <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide opacity-80">
                  Tap to open
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => {
                markAsRead(t.id);
                dismissToast(t.toastId);
              }}
              className="shrink-0 opacity-80 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}