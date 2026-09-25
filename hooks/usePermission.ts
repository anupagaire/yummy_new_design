'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

type PermissionKey =
  | 'viewOrders'
  | 'manageOrders'
  | 'addMenuItems'
  | 'editMenuItems'
  | 'menuSettings'
  | 'globalSettings'
  | 'operationsSettings'
  | 'manageStaff'
  | 'inventory'
  | 'inventoryItems'
  | 'inventoryCategories'
  | 'inventoryUnits'
  | 'inventorySuppliers'
  | 'inventoryPurchaseOrders'
  | 'inventoryReceiving'
  | 'inventoryRecipes'
  | 'inventoryWastage'
  | 'inventoryStockCounts'
  | 'inventoryTransfers'
  | 'inventoryStock'
  | 'inventoryAlerts'
  | 'inventoryValuation'
  | 'inventoryReports'
  | 'inventoryAudit'
  | 'inventorySettings';

export function useRequirePermission(permissionKey: PermissionKey | null) {
  const { currentUser, isLoading } = useAuth();   
  const router = useRouter();

     useEffect(() => {
       if (isLoading) return;   
        if (!currentUser) {
      router.replace('/login');
      return;
    }

    if (permissionKey === null) return;

    // if Admin/Owner give whole access
    const role = currentUser.role?.toLowerCase();
    if (role === 'admin' || role === 'owner') return;

    // if no Permission  redirect
    if (!currentUser.permissions?.[permissionKey]) {
      router.replace('/restaurant-admin/unauthorized');
    }
    // `isLoading` belongs in the deps: without it the effect did not re-run when
    // the profile finished loading with no user, so an unauthenticated visitor
    // stayed on the page instead of being sent to the login form.
  }, [currentUser, isLoading, permissionKey, router]);
}

/**
 * Owner/admin-only pages.
 *
 * A branch manager passes every permission key above, so a page whose audience
 * is narrower than the key it sits beside needs a role check of its own. CCTV is
 * the only one today: the camera wall shows the counter and the safe, so it
 * stays with the owner and the admins they appoint. The API enforces the same
 * rule and answers 403 — this only keeps the page from rendering a wall of
 * failed requests for somebody who typed the URL.
 */
export function useRequireAdmin() {
  const { currentUser, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!currentUser) {
      router.replace('/login');
      return;
    }
    const role = currentUser.role?.toLowerCase();
    if (role !== 'admin' && role !== 'owner' && role !== 'super_admin') {
      router.replace('/restaurant-admin/unauthorized');
    }
  }, [currentUser, isLoading, router]);
}