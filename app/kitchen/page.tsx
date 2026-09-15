'use client';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import KitchenBoard from '@/components/workspace/KitchenBoard';
import { useAuth } from '@/context/AuthContext';
import { WORKSPACE_BOARD_LABEL } from '@/lib/roles';

/**
 * Kitchen Display.
 *
 * The board itself lives in `components/workspace/KitchenBoard` because the
 * billing counter renders the exact same board when the kitchen is offline or
 * has no device — one implementation, so the two can never drift.
 */
export default function KitchenPage() {
  const { canSeePrices } = useAuth();

  return (
    <RoleGuard allow={['kitchen', 'billing', 'admin', 'branch_manager', 'staff']}>
      <WorkspaceShell
        role="kitchen"
        title={WORKSPACE_BOARD_LABEL.kitchen.board}
        subtitle="Accept orders with a prep time, then mark them ready."
      >
        <KitchenBoard showBill={canSeePrices} canAssign />
      </WorkspaceShell>
    </RoleGuard>
  );
}
