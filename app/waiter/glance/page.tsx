import type { Metadata, Viewport } from 'next';

import RoleGuard from '@/components/workspace/RoleGuard';
import WaiterGlance from '@/components/workspace/WaiterGlance';

export const metadata: Metadata = {
  title: 'Order glance · Waiter',
  robots: { index: false, follow: false },
};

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
