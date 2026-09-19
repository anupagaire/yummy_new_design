'use client';

import type { ReactNode } from 'react';

import RoleGuard from '@/components/workspace/RoleGuard';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';

/**
 * Kitchen inventory chrome.
 *
 * The four inventory screens the kitchen may use (stock/ledger, wastage, stock
 * counts, recipes) live under `/kitchen` so a cook never touches the admin
 * panel. Each page reuses the same component the admin panel renders — one
 * implementation, so the two views cannot drift — and the backend strips costs
 * and denies the actions a kitchen account must not perform.
 *
 * The shell title stays generic ("Inventory") because each page brings its own
 * heading; setting it per page here would print the title twice.
 */
export default function KitchenInventoryLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allow={['kitchen']}>
      <WorkspaceShell
        role="kitchen"
        title="Inventory"
        subtitle="Stock, wastage, counts and recipes — no prices."
        // These screens only read/settle stock data, so the header counters are
        // noise and the printing widgets would poll for tickets that this page
        // never prints. The presence *heartbeat* still runs (the layout never
        // disables it) so a cook counting stock stays on duty. Ticket printing
        // keeps working on the kitchen board itself, which mounts both widgets.
        showPresence={false}
        showPrinting={false}
      >
        {children}
      </WorkspaceShell>
    </RoleGuard>
  );
}
