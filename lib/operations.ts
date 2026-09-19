import { apiFetch } from '@/lib/api';

/**
 * Operational policy for one outlet: how long a guest may cancel, when a stale
 * order is swept, which duties the billing counter/owner cover when a role is
 * offline, and when an unhandled duty is escalated.
 *
 * These drive `restaurant/stale_orders.py`, `restaurant/coverage.py` and
 * `restaurant/escalation.py` on the backend. Defaults reproduce a fully staffed
 * restaurant, so an owner who never opens this page sees standard behaviour.
 */
export interface OperationsSettings {
  cancel_window_minutes: number;
  auto_close_enabled: boolean;
  stale_pending_minutes: number;
  stale_active_hours: number;
  coverage_enabled: boolean;
  kitchen_has_device: boolean;
  waiter_has_device: boolean;
  billing_has_device: boolean;
  default_prep_minutes: number;
  kitchen_ack_minutes: number;
  serve_alert_minutes: number;
  bill_alert_minutes: number;
  escalation_repeat_minutes: number;
  // Automated email notifications (owner-managed). Security/account emails are
  // never gated by these.
  email_admin_subscription: boolean;
  email_admin_monthly_report: boolean;
  email_customer_order_confirmation: boolean;
  email_customer_status_update: boolean;
  email_customer_review_reply: boolean;
}

export type OperationsSettingsPatch = Partial<OperationsSettings>;

async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.detail === 'string') return data.detail;
  if (typeof data === 'object') {
    // DRF field errors: { kitchen_ack_minutes: ["Must be below ..."] }
    const first = Object.entries(data as Record<string, unknown>).find(([, value]) => value);
    if (first) {
      const [field, value] = first;
      const text = Array.isArray(value) ? value[0] : value;
      return typeof text === 'string' ? `${field}: ${text}` : fallback;
    }
  }
  return fallback;
}

/**
 * Read the outlet's operational settings.
 *
 * `restaurantId` targets a specific branch (a brand owner tuning a location);
 * omit it to read the caller's own outlet.
 */
export async function fetchOperationsSettings(
  restaurantId?: number,
): Promise<OperationsSettings> {
  const qs = restaurantId ? `?restaurant=${restaurantId}` : '';
  const res = await apiFetch(`/api/v1/restaurant/operations-settings/${qs}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load operations settings.'));
  return res.json();
}

/** Patch the outlet's operational settings (partial — send only what changed). */
export async function updateOperationsSettings(
  patch: OperationsSettingsPatch,
  restaurantId?: number,
): Promise<OperationsSettings> {
  const body = restaurantId ? { ...patch, restaurant: restaurantId } : patch;
  const res = await apiFetch('/api/v1/restaurant/operations-settings/', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to save operations settings.'));
  return res.json();
}
