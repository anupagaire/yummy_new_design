'use client';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import WaiterBoard from '@/components/workspace/WaiterBoard';

/**
 * My Orders (waiter workspace).
 *
 * The board lives in `components/workspace/WaiterBoard` — the billing counter
 * renders the same component in `covering` mode when no waiter is on the floor.
 */
export default function WaiterPage() {
  return (
    <RoleGuard allow={['waiter', 'billing', 'admin', 'branch_manager', 'staff']}>
      <WorkspaceShell
        role="waiter"
        title="My Orders"
        subtitle="Orders assigned to you — serve them as they become ready."
      >
        <WaiterBoard />
      </WorkspaceShell>
    </RoleGuard>
  );
}
