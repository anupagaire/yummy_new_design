'use client';

import NotificationCenterPage from '@/components/workforce/WorkforceNotificationCenter';

/**
 * Shared notification center (`/notifications`).
 *
 * Reachable from the sidebar + header bell of every operational workspace, and
 * from anywhere else for admins. Middleware requires a signed-in token and
 * imposes no role restriction (same rule as `/profile`).
 */
export default function NotificationsPage() {
  return <NotificationCenterPage />;
}
