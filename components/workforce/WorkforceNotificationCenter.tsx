'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Bell, CheckCheck } from 'lucide-react';

import { useNotifications, type Notification } from '@/context/NotificationContext';
import { useNotificationSoundContext } from '@/context/NotificationSoundContext';
import { useAuth } from '@/context/AuthContext';
import { SOUND_CHOICES } from '@/lib/userPreferences';
import WorkforceLayout from '@/components/workforce/WorkforceLayout';
import {
  getNotificationPath,
  WORKSPACE_PRIORITY_TYPES,
} from '@/lib/notificationRoutes';
import { isWorkforceRole, type WorkforceRole } from '@/lib/roles';

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

const TYPE_LABELS: Record<string, string> = {
  new_order: 'New order',
  order_item_added: 'Items added',
  order_assigned: 'Assigned to you',
  order_accepted: 'Accepted',
  order_ready: 'Ready',
  order_served: 'Served',
  waiter_called: 'Waiter called',
  order_cancelled: 'Cancelled',
  order_status_changed: 'Order update',
  // Coverage / hand-off types
  order_dispatched: 'Sent to your queue',
  order_nudged: 'Reminder',
  order_escalated: 'Waiting too long',
};

function SoundSettings() {
  const sound = useNotificationSoundContext();
  if (!sound) return null;
  const { prefs, unlocked, enableAudio, setEnabled, setSound, preview, test } = sound;

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-primary/10 bg-white shadow-sm">
      <div className="border-b border-primary/10 px-4 py-3">
        <p className="text-sm font-bold text-primary">Notification sound</p>
        <p className="text-xs text-primary/50">
          Plays for new orders, waiter calls and assignments on this account.
        </p>
      </div>
      <div className="space-y-3 px-4 py-3">
        {!unlocked ? (
          <button
            type="button"
            onClick={() => enableAudio()}
            className="w-full rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent/90"
          >
            Enable sound on this device
          </button>
        ) : null}

        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-primary">Sound on</span>
          <input
            type="checkbox"
            checked={prefs.notification_sound_enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-amber-600"
          />
        </label>

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-primary/40">
            Tone
          </p>
          <div className="flex flex-wrap gap-2">
            {SOUND_CHOICES.map((choice) => {
              const selected = prefs.notification_sound === choice.value;
              return (
                <button
                  key={choice.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSound(choice.value);
                    preview(choice.value);
                  }}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    selected
                      ? 'bg-primary text-white'
                      : 'border border-primary/10 bg-white text-primary/70 hover:bg-primary/5'
                  }`}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => test()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 px-3 py-1.5 text-xs font-bold text-primary/70 transition hover:bg-primary/5"
        >
          <Bell className="h-3.5 w-3.5" /> Test sound
        </button>
      </div>
    </div>
  );
}

function NotificationRow({
  n,
  onOpen,
}: {
  n: Notification;
  onOpen: (n: Notification) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 border-b border-primary/5 px-4 py-3 text-left transition hover:bg-primary/[0.03] ${
        n.is_read ? 'bg-white' : 'bg-accent/[0.06]'
      }`}
    >
      <span
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
          n.is_read ? 'bg-primary/15' : 'bg-accent'
        }`}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-primary/40">
            {TYPE_LABELS[n.notification_type] ?? n.notification_type}
          </span>
          {!n.is_read ? (
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
              New
            </span>
          ) : null}
        </span>
        <span className={`mt-0.5 block text-sm ${n.is_read ? 'font-medium text-primary/70' : 'font-bold text-primary'}`}>
          {n.title}
        </span>
        {n.body ? (
          <span className="mt-0.5 block text-xs text-primary/60">{n.body}</span>
        ) : null}
        <span className="mt-1 block text-[11px] text-primary/40">{timeAgo(n.created_on)}</span>
      </span>
    </button>
  );
}

/**
 * Shared notification center for the operational workspaces.
 *
 * Unread state lives on the server (`is_read`), so an entry stays unread until
 * the operator taps it — across reloads, tab closes and devices. Nothing here
 * auto-marks read; that is exactly the bug the page exists to fix (the old
 * toast vanished after 6 seconds and the call was lost).
 */
export default function NotificationCenterPage() {
  const router = useRouter();
  const { currentUser } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const role = (currentUser?.role ?? '').toLowerCase();
  const priorityKey = (WORKSPACE_PRIORITY_TYPES[role] ?? []).join(',');

  // The provider keeps the live list in sync over SSE; pull once on mount so a
  // freshly opened page is never stale.
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Show **every** notification so the unread badge always matches this list
  // (filtering here made the badge count entries the operator could not open).
  // The role's priority types are ordered to the top instead.
  const visible = useMemo(() => {
    const priority = priorityKey ? priorityKey.split(',') : [];
    return [...notifications].sort((a, b) => {
      const ap = priority.includes(a.notification_type) ? 0 : 1;
      const bp = priority.includes(b.notification_type) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return new Date(b.created_on).getTime() - new Date(a.created_on).getTime();
    });
  }, [notifications, priorityKey]);

  const openNotification = async (n: Notification) => {
    if (!n.is_read) {
      await markAsRead(n.id);
    }
    const path = getNotificationPath(n, role);
    if (path) router.push(path);
  };

  const body = (
    <div className="mx-auto w-full max-w-3xl">
      <div className="overflow-hidden rounded-2xl border border-primary/10 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary/50" />
            <p className="text-sm font-bold text-primary">
              {unreadCount > 0
                ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                : 'All caught up'}
            </p>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => markAllAsRead()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/15 px-3 py-1.5 text-xs font-bold text-primary/70 transition hover:bg-primary/5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          ) : null}
        </div>

        {loading && visible.length === 0 ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-primary/[0.04]" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-primary/40">
            No notifications yet. Waiter calls, new orders and assignments will
            appear here and stay unread until you tap them.
          </div>
        ) : (
          <div>
            {visible.map((n) => (
              <NotificationRow key={n.id} n={n} onOpen={openNotification} />
            ))}
          </div>
        )}
      </div>
      <SoundSettings />
    </div>
  );

  if (isWorkforceRole(role)) {
    return (
      <WorkforceLayout
        role={role as WorkforceRole}
        title="Notifications"
        subtitle="Stays unread until you open it — nothing auto-clears."
        showPresence={role !== 'staff'}
      >
        {body}
      </WorkforceLayout>
    );
  }

  // Admin / branch manager / any other signed-in role: a simple full page.
  return (
    <div className="min-h-dvh bg-gray-50 px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto mb-4 flex max-w-3xl items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary/60 transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <h1 className="text-base font-bold text-primary sm:text-lg">Notifications</h1>
      </div>
      {body}
    </div>
  );
}
