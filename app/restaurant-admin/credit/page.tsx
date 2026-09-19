'use client';

import { Users } from 'lucide-react';

import CreditLedger from '@/components/restaurant-admin/CreditLedger';
import { useRequirePermission } from '@/hooks/usePermission';

/**
 * Credit (pay later) — a dedicated home for the ledger.
 *
 * The backend and the `CreditLedger` component already existed, but the list was
 * only reachable at the bottom of the Cash Drawer page, so "where does the
 * credit customer show up?" had no obvious answer. This page gives it its own
 * nav entry. The window is all-time on purpose: a tab is not bound to a shift,
 * and "who owes what right now" is the question the page exists to answer.
 */
export default function CreditPage() {
  useRequirePermission('operationsSettings');

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <Users className="w-5 h-5 sm:w-6 sm:h-6" /> Credit / Pay later
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
          Customers settled on credit and what they still owe. Record a payment
          here when they pay it back — a cash repayment counts into the open shift.
        </p>
      </div>

      <CreditLedger />
    </div>
  );
}
