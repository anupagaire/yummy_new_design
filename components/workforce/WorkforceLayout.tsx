'use client';

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { Bell, Menu as MenuIcon, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import BrowserPrintQueue from '@/components/printing/BrowserPrintQueue';
import PrintStatusChip from '@/components/printing/PrintStatusChip';
import ThemeToggle from '@/components/ThemeToggle';
import { useNotifications } from '@/context/NotificationContext';
import WorkforceSidebar, { type WorkforceRole } from '@/components/workforce/WorkforceSidebar';
import { fetchPresence, sendPresenceHeartbeat, type PresenceResponse } from '@/lib/orderWorkflow';
import { ROLE_LABEL, WORKSPACE_GROUP } from '@/lib/roles';

/**
 * Presence heartbeat interval.
 *
 * This is a *write*, not a poll: it refreshes `User.last_seen_at`, which is what
 * keeps this user visible to the auto-assignment balancer. It is deliberately
 * kept on a timer rather than tied to the SSE connection so that "who is on
 * duty" keeps working when the realtime stream is down — and the backend's
 * presence window is sized to match (see `PRESENCE_WINDOW_SECONDS`).
 */
const HEARTBEAT_MS = 60000;

type RefreshHandler = () => void | Promise<void>;

/**
 * Lets a board plug its own "reload" into the shared header button.
 *
 * The header has to work for three different boards, and every board owns its
 * own data now (it is no longer rendered by the page). A tiny registry keeps the
 * refresh button honest instead of leaving it as a no-op.
 */
const WorkspaceRefreshContext = createContext<{
  register: (fn: RefreshHandler | null) => void;
} | null>(null);

export function useWorkspaceRefresh(fn: RefreshHandler) {
  const ctx = useContext(WorkspaceRefreshContext);
  useEffect(() => {
    if (!ctx) return;
    ctx.register(fn);
    return () => ctx.register(null);
  }, [ctx, fn]);
}

interface WorkforceLayoutProps {
  role: WorkforceRole;
  title: string;
  subtitle?: string;
  /** Show the online-staff counters in the header. */
  showPresence?: boolean;
  /**
   * Mount the printing widgets — the header status chip and the browser print
   * queue.
   *
   * ON for the order boards: that is where tickets must come out. OFF for
   * screens that only read data (the kitchen inventory pages), because the
   * queue polls `printing/jobs/outbox/` every 4 seconds and a page that never
   * prints a ticket is pure load.
   */
  showPrinting?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}

/**
 * App shell for Kitchen / Waiter / Billing — sidebar plus top bar.
 *
 * This used to be header-only, which is why My profile and My attendance fell
 * back to the public site's chrome. The presence heartbeat lives here too: it is
 * what makes "how many waiters are online?" and the auto-assignment balancer
 * work, so it must run from every workspace screen.
 *
 * Roles: kitchen / waiter / billing / staff. Admin-family roles never render
 * this shell — they keep the real admin chrome.
 */
export default function WorkforceLayout({
  role,
  title,
  subtitle,
  showPresence = true,
  showPrinting = true,
  onRefresh,
  children,
}: WorkforceLayoutProps) {
  const realtime = useRealtimeStream();
  const { unreadCount } = useNotifications();
  const [presence, setPresence] = useState<PresenceResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const refreshHandlerRef = useRef<RefreshHandler | null>(null);
  const [hasBoardRefresh, setHasBoardRefresh] = useState(false);

  const registerRefresh = useCallback((fn: RefreshHandler | null) => {
    refreshHandlerRef.current = fn;
    // Same value on every render → React bails out, so no update loop.
    setHasBoardRefresh(Boolean(fn));
  }, []);
  const refreshContextValue = useMemo(
    () => ({ register: registerRefresh }),
    [registerRefresh],
  );

  // Heartbeat: keeps this user "online" for the balancer and the admin board.
  useEffect(() => {
    const beat = () => {
      sendPresenceHeartbeat().catch(() => {
        /* presence is best-effort — never block the workspace */
      });
    };
    beat();
    const interval = window.setInterval(beat, HEARTBEAT_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Poll the counters less often than the heartbeat.
  const loadPresence = useCallback(async () => {
    if (!showPresence) return;
    try {
      setPresence(await fetchPresence());
    } catch {
      /* ignore — header counters are informational */
    }
  }, [showPresence]);

  // The heartbeat above must keep running on a backgrounded floor tablet (that
  // is what keeps the role "on duty"), but the header counters are cosmetic:
  // they do not poll a hidden tab and refresh as soon as it is shown again.
  useEffect(() => {
    loadPresence();
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadPresence();
    }, HEARTBEAT_MS * 2);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') loadPresence();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadPresence]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([onRefresh?.(), refreshHandlerRef.current?.(), loadPresence()]);
    } finally {
      setRefreshing(false);
    }
  };

  const showRefresh = Boolean(onRefresh) || hasBoardRefresh;

  const counts = presence?.counts ?? {};
  const connected = realtime?.connected ?? false;

  return (
    <div className="flex h-dvh overflow-hidden bg-gray-50">
      <WorkforceSidebar
        role={role}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((value) => !value)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* `bg-white/95` is a static white — it needs an explicit dark surface,
            the theme override layer only re-points the plain `bg-white`. */}
        <header className="sticky top-0 z-20 border-b border-primary/10 bg-white/95 backdrop-blur dark:bg-card/95">
          <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/10 text-primary/70 transition hover:bg-primary/5 lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-bold text-primary sm:text-lg">{title}</h1>
              {subtitle ? (
                <p className="truncate text-[11px] text-primary/50 sm:text-xs">{subtitle}</p>
              ) : null}
            </div>

            {showPresence && (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary/70 sm:inline-flex">
                  <Users className="h-3.5 w-3.5" />
                  {ROLE_LABEL.waiter}: {counts[WORKSPACE_GROUP.waiter] ?? 0} online
                </span>
                {role === 'kitchen' && (
                  <span className="hidden items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary/70 md:inline-flex">
                    {ROLE_LABEL.kitchen}: {counts[WORKSPACE_GROUP.kitchen] ?? 0}
                  </span>
                )}
              </div>
            )}

            {showPrinting && <PrintStatusChip />}

            <div className="flex items-center gap-2">
              <ThemeToggle />

              <Link
                href="/notifications"
                aria-label={
                  unreadCount > 0
                    ? `Notifications: ${unreadCount} unread`
                    : 'Notifications'
                }
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-primary/10 text-primary/70 transition hover:bg-primary/5"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </Link>

              <span
                title={connected ? 'Live updates connected' : 'Reconnecting… (auto-refresh active)'}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${
                  connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{connected ? 'Live' : 'Polling'}</span>
              </span>

              {/* Only shown when the page (or its board) has something to reload
                  — a refresh button that does nothing reads as broken. */}
              {showRefresh && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-primary/10 text-primary/70 transition hover:bg-primary/5 disabled:opacity-50"
                  aria-label="Refresh"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
          <div className="mx-auto w-full max-w-7xl">
            {/* Zero-install printing: tickets for "Browser print" printers are
                printed from this tab, everywhere on the counter. Screens that
                pass `showPrinting={false}` opt out — they only read data. */}
            {showPrinting && (
              <div className="mb-3 empty:hidden">
                <BrowserPrintQueue />
              </div>
            )}
            <WorkspaceRefreshContext.Provider value={refreshContextValue}>
              {children}
            </WorkspaceRefreshContext.Provider>
          </div>
        </main>
      </div>
    </div>
  );
}
