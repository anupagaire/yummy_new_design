'use client';

/**
 * Operational coverage — who is expected to run each duty right now.
 *
 * Mirrors `restaurant_backend/restaurant/coverage.py`. The backend is the
 * enforcement point (permissions + audit); this only decides which boards a
 * workspace shows and what the covering banner says.
 */

import { requestJson, unwrap } from './orderWorkflow';

export type DutyKey = 'kitchen' | 'waiter' | 'billing';

/** Why the acting role is the acting role. */
export type CoverageReason =
  | 'primary_online'
  | 'primary_offline'
  | 'no_device'
  | 'coverage_disabled'
  | 'admin_fallback';

export interface CoverageRoleState {
  key: DutyKey;
  has_device: boolean;
  online: number;
}

export interface CoverageDutyState {
  /** The role that owns this duty (never changes). */
  owner_role: string;
  /** Who should act now; `null` means the admin family is the fallback. */
  acting_role: string | null;
  reason: CoverageReason;
  /** True when the owner is not the one acting. */
  covered: boolean;
  needs_admin: boolean;
  /** Whether *this* user may perform the duty (permission-based). */
  i_can_act: boolean;
  /** Whether this user is the role expected to act. */
  im_primary: boolean;
}

export interface CoverageResponse {
  coverage_enabled: boolean;
  roles: Record<string, CoverageRoleState>;
  duties: Record<DutyKey, CoverageDutyState>;
  server_now?: string;
}

export async function fetchCoverage(): Promise<CoverageResponse> {
  const data = await requestJson('/api/v1/staff/coverage/');
  return unwrap<CoverageResponse>(data);
}

// NOTE: the per-outlet operations policy API lives in `lib/operations.ts`. It
// used to be duplicated here with a stale shape (no `restaurantId` target and
// no DRF field-error mapping), so the two copies could silently drift.

/** Readable one-liner for a duty's state, used by banners and panels. */
export function coverageSummary(
  duty: DutyKey,
  state: CoverageDutyState | undefined,
  roles: CoverageResponse['roles'] | undefined,
): string {
  if (!state) return '';
  const owner = roles?.[state.owner_role];
  switch (state.reason) {
    case 'primary_online':
      return `${state.owner_role} on duty`;
    case 'no_device':
      return `No ${state.owner_role} device at this outlet`;
    case 'coverage_disabled':
      return `${state.owner_role} owns this duty (fallback duties are off)`;
    case 'admin_fallback':
      return `Nobody on duty — the owner covers ${duty}`;
    default:
      return owner && owner.online === 0
        ? `${state.owner_role} offline — covered by ${state.acting_role ?? 'the owner'}`
        : `Covered by ${state.acting_role ?? 'the owner'}`;
  }
}
