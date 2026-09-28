import type { Metadata, Viewport } from 'next';

import RoleGuard from '@/components/workspace/RoleGuard';
import WaiterGlance from '@/components/workspace/WaiterGlance';

/**
 * Glance mode — the one-order-at-a-time waiter view.
 *
 * Nested under `/waiter` so the edge middleware role-checks it and
 * `ClientLayout` treats it as part of the workforce workspace (no site
 * navbar/footer). There is no `app/waiter/layout.tsx`, so it renders without the
 * board chrome: one order, one primary action, sized for a phone held at the
 * pass or a watch-sized screen.
 */
export const metadata: Metadata = {
  title: 'Order glance · Waiter',
  robots: { index: false, follow: false },
};

// Fill the screen and respect notches / home bars on a handheld.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B1220',
};

export default function WaiterGlancePage() {
  return (
    <RoleGuard allow={['waiter', 'billing', 'admin', 'branch_manager', 'staff']}>
      <WaiterGlance />
    </RoleGuard>
  );
}
