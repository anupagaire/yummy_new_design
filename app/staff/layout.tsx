'use client';

import type { ReactNode } from 'react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkforceLayout from '@/components/workforce/WorkforceLayout';

/**
 * Staff workspace.
 *
 * Staff used to land on `/restaurant-admin/orders`, which meant the admin
 * sidebar with its website / plans-and-subscription sections. They now get the
 * same lightweight shell as the kitchen, waiter and billing roles, with the
 * order board they already had.
 */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allow={['staff']}>
      <WorkforceLayout
        role="staff"
        title="Orders"
        subtitle="Update order status, add items and print bills."
        // Staff have no presence counter in the header, so skip the polling.
        showPresence={false}
      >
        {children}
      </WorkforceLayout>
    </RoleGuard>
  );
}
