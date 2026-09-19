'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, BellRing, HandPlatter, Loader2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { useNotifications, type Toast } from '@/context/NotificationContext';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { getNotificationPath } from '@/lib/notificationRoutes';
import {
  acknowledgeWaiterCall,
  responderLabel,
  type WaiterCall,
} from '@/lib/waiterCalls';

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
  const realtime = useRealtimeStream();
  const { currentUser } = useAuth();
  const router = useRouter();
  const role = (currentUser?.role ?? '').toLowerCase();
  /** waiter_call_id → the line to show instead of the button ("X is on the way"). */
  const [resolved, setResolved] = useState<Record<number, string>>({});
  const [takingId, setTakingId] = useState<number | null>(null);

  /**
   * Somebody else took a call this popup is announcing.
   *
   * The popup deliberately does NOT just vanish: a call that disappears with no
   * explanation is exactly what made two people walk to the same table. It names
   * who is going and stops offering the button.
   */
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<WaiterCall>('waiter_call_updated', (call) => {
      if (!call || call.status === 'open') return;
      setResolved((prev) =>
        prev[call.id]
          ? prev
          : {
              ...prev,
              [call.id]: `${responderLabel(call)} is on the way to ${call.place_label}`,
            },
      );
      toasts
        .filter((t) => Number(t.data?.waiter_call_id) === call.id && !t.is_read)
        .forEach((t) => {
          void markAsRead(t.id);
        });
    });
    return () => unsubscribe();
  }, [realtime, toasts, markAsRead]);

  if (toasts.length === 0) return null;

  const openToast = async (t: Toast) => {
    if (!t.is_read) {
      await markAsRead(t.id).catch(() => {});
    }
    const path = getNotificationPath(t, role);
    dismissToast(t.toastId);
    if (path) router.push(path);
  };

  const takeCall = async (t: Toast, callId: number) => {
    setTakingId(callId);
    try {
      const result = await acknowledgeWaiterCall(callId);
      setResolved((prev) => ({ ...prev, [callId]: result.detail }));
      await markAsRead(t.id).catch(() => {});
      // Give the reader a beat to see the confirmation, then clear the card.
      window.setTimeout(() => dismissToast(t.toastId), 4000);
    } catch {
      // Leave the popup up — the board's calls panel carries the full error.
    } finally {
      setTakingId(null);
    }
  };

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[360px] max-w-[92vw]">
      {toasts.map(t => {
        const style = getToastStyle(t.notification_type);
        const callId = Number(t.data?.waiter_call_id) || null;
        const resolvedLine = callId ? resolved[callId] : '';
        const canTake = Boolean(callId) && t.notification_type === 'waiter_called' && !resolvedLine;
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
                {resolvedLine ? (
                  <span className="mt-1 block text-[11px] font-bold">✓ {resolvedLine}</span>
                ) : canTake ? (
                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide opacity-80">
                    Tap to open · or take it below
                  </span>
                ) : (
                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide opacity-80">
                    Tap to open
                  </span>
                )}
              </span>
            </button>

            {canTake && callId && (
              <button
                type="button"
                onClick={() => void takeCall(t, callId)}
                disabled={takingId === callId}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/30 disabled:opacity-50"
              >
                {takingId === callId ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <HandPlatter className="h-3 w-3" />
                )}
                Got it — going
              </button>
            )}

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