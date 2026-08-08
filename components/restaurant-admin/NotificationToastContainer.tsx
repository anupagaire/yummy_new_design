'use client';

import { CheckCircle2, X } from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';

export default function NotificationToastContainer() {
  const { toasts, dismissToast, markAsRead } = useNotifications();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[360px] max-w-[92vw]">
      {toasts.map(t => (
        <div
          key={t.toastId}
          className="flex items-start gap-2 bg-green-700 text-white rounded-lg shadow-lg px-4 py-3 animate-in slide-in-from-top-2"
        >
          <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{t.title}</p>
            <p className="text-xs text-green-50 line-clamp-2">{t.body}</p>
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
      ))}
    </div>
  );
}