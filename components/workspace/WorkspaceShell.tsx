'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Clock, LogOut, RefreshCw, Wifi, WifiOff, Users, UserRound } from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { fetchPresence, sendPresenceHeartbeat, type PresenceResponse } from '@/lib/orderWorkflow';
import { ROLE_LABEL, WORKSPACE_GROUP } from '@/lib/roles';

const HEARTBEAT_MS = 30000;

interface WorkspaceShellProps {
  role: 'kitchen' | 'waiter' | 'billing';
  title: string;
  subtitle?: string;
  /** Show the online-staff counters in the header. */
  showPresence?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}

/**
 * Header + presence heartbeat shared by the Kitchen, Waiter and Billing
 * workspaces. The heartbeat is what makes "how many waiters are logged in?"
 * and the auto-assignment balancer work, so it runs from every workspace.
 */
export default function WorkspaceShell({
  role,
  title,
  subtitle,
  showPresence = true,
  onRefresh,
  children,
}: WorkspaceShellProps) {
  const { currentUser, logout } = useAuth();
  const realtime = useRealtimeStream();
  const [presence, setPresence] = useState<PresenceResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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

  useEffect(() => {
    loadPresence();
    const interval = window.setInterval(loadPresence, HEARTBEAT_MS * 2);
    return () => window.clearInterval(interval);
  }, [loadPresence]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([onRefresh?.(), loadPresence()]);
    } finally {
      setRefreshing(false);
    }
  };

  const counts = presence?.counts ?? {};
  const connected = realtime?.connected ?? false;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gray-50">
      <header className="sticky top-0 z-20 border-b border-primary/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-6">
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

          <div className="flex items-center gap-2">
            <span
              title={connected ? 'Live updates connected' : 'Reconnecting… (auto-refresh active)'}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${
                connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{connected ? 'Live' : 'Polling'}</span>
            </span>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-primary/10 text-primary/70 transition hover:bg-primary/5 disabled:opacity-50"
              aria-label="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <Link
              href="/profile/attendance"
              title="My attendance"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/10 px-3 text-xs font-semibold text-primary/70 transition hover:bg-primary/5"
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Attendance</span>
            </Link>

            <Link
              href="/profile"
              title="My profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 px-3 py-1.5 text-xs font-semibold text-primary/70 transition hover:bg-primary/5"
            >
              <UserRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{currentUser?.name?.split(' ')[0] || 'Profile'}</span>
            </Link>

            <button
              type="button"
              onClick={() => logout()}
              aria-label="Log out"
              title="Log out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-primary/10 text-primary/70 transition hover:bg-primary/5"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}
