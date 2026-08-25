'use client';

import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';

const TOAST_STYLES: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
  // Success / positive
  new_order:                { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  order_ready:              { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  order_delivered:          { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  subscription_activated:   { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  payment_approved:         { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  new_review:               { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },
  registration_approved:    { bg: 'bg-green-700', text: 'text-green-50', icon: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" /> },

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

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[360px] max-w-[92vw]">
      {toasts.map(t => {
        const style = getToastStyle(t.notification_type);
        return (
          <div
            key={t.toastId}
            className={`flex items-start gap-2 ${style.bg} text-white rounded-lg shadow-lg px-4 py-3 animate-in slide-in-from-top-2`}
          >
            {style.icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{t.title}</p>
              <p className={`text-xs ${style.text} line-clamp-2`}>{t.body}</p>
            </div>
            <button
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