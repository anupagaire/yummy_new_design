'use client';

import OperationsSettingsPanel from '@/components/restaurant-admin/OperationsSettingsPanel';
import { useRequirePermission } from '@/hooks/usePermission';

/**
 * Operational policy for one outlet. The backend additionally restricts writes to
 * owner / admin / branch manager, so `operationsSettings` here only keeps the
 * nav honest — the API is the real gate.
 */
export default function RestaurantAdminOperationsPage() {
  useRequirePermission('operationsSettings');

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
      <OperationsSettingsPanel />
    </div>
  );
}
