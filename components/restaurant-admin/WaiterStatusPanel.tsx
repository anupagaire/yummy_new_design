'use client';

import StaffOnDutyPanel from '@/components/workspace/StaffOnDutyPanel';

/**
 * "Who is on duty" strip for the admin orders page.
 *
 * Was waiter-only; it now covers all three operational roles, because the
 * question the owner actually has is "is anybody on the floor at all?" — and
 * when the kitchen or the counter is missing, this is where the work gets pushed
 * to them. Kept as a thin wrapper so the existing import in the orders board
 * keeps working.
 */
export default function WaiterStatusPanel() {
  return <StaffOnDutyPanel />;
}
