'use client';

import { useMemo, useState } from 'react';
import { ChefHat, HandPlatter, ReceiptText, Users } from 'lucide-react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import BillingBoard from '@/components/workspace/BillingBoard';
import KitchenBoard from '@/components/workspace/KitchenBoard';
import WaiterBoard from '@/components/workspace/WaiterBoard';
import StaffOnDutyPanel from '@/components/workspace/StaffOnDutyPanel';
import { useCoverage } from '@/hooks/useCoverage';
import { useWorkspaceOrders } from '@/hooks/useWorkspaceOrders';
import type { DutyKey } from '@/lib/coverage';
import { WORKSPACE_BOARD_LABEL } from '@/lib/roles';

type Tab = DutyKey | 'duty';

const TAB_META: Record<Tab, { label: string; icon: typeof ReceiptText }> = {
  billing: { label: 'Billing', icon: ReceiptText },
  kitchen: { label: 'Kitchen', icon: ChefHat },
  waiter: { label: 'Waiter', icon: HandPlatter },
  duty: { label: 'Staff on duty', icon: Users },
};

/**
 * Billing Dashboard — the outlet's operations console.
 *
 * Besides billing it carries the kitchen and waiter boards, because several
 * outlets have no device for those roles at all. The boards are the *same*
 * components the dedicated workspaces render, so a covered action can never
 * behave differently from the primary one; the banner explains who is standing
 * in for whom and every covered action is audited server-side.
 *
 * The Kitchen/Waiter tabs are always available to a billing user (that is the
 * whole point of the fallback), but they are *badged* when the role is offline
 * so the counter knows it is covering rather than duplicating work.
 */
export default function BillingPage() {
  const [tab, setTab] = useState<Tab>('billing');
  const { duty, coverageEnabled } = useCoverage();

  // Shared open-order queue for the duty panel counters.
  const { orders } = useWorkspaceOrders({
    status: 'pending,confirmed,preparing,ready,delivered',
    active: true,
    pageSize: 100,
  });

  const coveringDuties = useMemo(
    () =>
      (['kitchen', 'waiter'] as DutyKey[]).filter((key) => {
        const state = duty(key);
        return Boolean(state?.covered && !state.needs_admin);
      }),
    [duty],
  );

  const tabs: Tab[] = ['billing', 'kitchen', 'waiter', 'duty'];

  return (
    <RoleGuard allow={['billing', 'admin', 'branch_manager', 'staff']}>
      <WorkspaceShell
        role="billing"
        title={WORKSPACE_BOARD_LABEL.billing.own}
        subtitle={
          coverageEnabled
            ? 'Bills, plus kitchen and waiter work when nobody else is on the floor.'
            : 'Order prices and bills. Revenue reports are not available here.'
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          {tabs.map((key) => {
            const meta = TAB_META[key];
            const Icon = meta.icon;
            const covered = key === 'billing' ? false : coveringDuties.includes(key as DutyKey);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === key
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-white text-primary/70 hover:bg-primary/10 border border-primary/10 dark:border-white/10 dark:bg-card dark:text-white/70 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {meta.label}
                {covered && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    covering
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {tab === 'billing' && <BillingBoard />}
        {tab === 'kitchen' && <KitchenBoard showBill canAssign />}
        {tab === 'waiter' && <WaiterBoard covering showBill />}
        {tab === 'duty' && <StaffOnDutyPanel orders={orders} />}
      </WorkspaceShell>
    </RoleGuard>
  );
}
