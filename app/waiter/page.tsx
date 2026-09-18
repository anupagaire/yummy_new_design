'use client';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import WaiterBoard from '@/components/workspace/WaiterBoard';
import { useAuth } from '@/context/AuthContext';
import { WORKSPACE_BOARD_LABEL } from '@/lib/roles';

/**
 * Orders (waiter workspace).
 *
 * The board lives in `components/workspace/WaiterBoard` — the billing counter
 * renders the same component in `covering` mode when no waiter is on the floor.
 * A dedicated waiter owns it ("Orders"); anybody else opens it as cover, so the
 * header says whose board they are working.
 */
export default function WaiterPage() {
  const { currentUser } = useAuth();
  const isWaiter = (currentUser?.role ?? '').toLowerCase() === 'waiter';

  return (
    <RoleGuard allow={['waiter', 'billing', 'admin', 'branch_manager', 'staff']}>
      <WorkspaceShell
        role="waiter"
        title={
          isWaiter
            ? WORKSPACE_BOARD_LABEL.waiter.own
            : WORKSPACE_BOARD_LABEL.waiter.board
        }
        subtitle={
          isWaiter
            ? 'Orders assigned to you — serve them as they become ready.'
            : 'Every order that needs serving — you are covering the floor.'
        }
      >
        <WaiterBoard />
      </WorkspaceShell>
    </RoleGuard>
  );
}
