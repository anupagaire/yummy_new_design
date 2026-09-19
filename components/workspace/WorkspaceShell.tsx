'use client';

import type { ReactNode } from 'react';

import WorkforceLayout from '@/components/workforce/WorkforceLayout';

interface WorkspaceShellProps {
  role: 'kitchen' | 'waiter' | 'billing';
  title: string;
  subtitle?: string;
  /** Show the online-staff counters in the header. */
  showPresence?: boolean;
  /**
   * Mount the printing widgets (status chip + browser print queue).
   *
   * Turn OFF on screens that exist to show something else and are not a print
   * station — the queue polls every 4s, which is wasted work (and server load)
   * when the page can never print a ticket.
   */
  showPrinting?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}

/**
 * Backwards-compatible entry point for the operational workspaces.
 *
 * The shell moved to `WorkforceLayout` so that `/profile` and
 * `/profile/attendance` can render the exact same chrome — those pages are not
 * nested under this component, which is why they used to fall back to the
 * public site's header. Kept as a thin alias so the workspace pages (and any
 * future caller) keep working unchanged.
 */
export default function WorkspaceShell(props: WorkspaceShellProps) {
  return <WorkforceLayout {...props} />;
}
