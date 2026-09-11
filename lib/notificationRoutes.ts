import type { Notification } from '@/context/NotificationContext';

/**
 * Map a notification to its deep-link route.
 *
 * Used by the NotificationBell (dropdown) and the admin notifications page.
 * Single source of truth — keep in sync with backend notification_type choices.
 */
export function getNotificationPath(n: Notification): string | null {
  const d = (n.data ?? {}) as Record<string, unknown>;

  switch (n.notification_type) {
    // ── Restaurant admin ──────────────────────────
    case 'new_order':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;

    // Items added to an existing order (staff add-item or a customer's
    // follow-up order merged into the same visit) — same destination as a new
    // order, so the admin lands on the order the bell is about.
    case 'order_item_added':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;

    case 'new_review':
      return `/restaurant-admin/review?highlight=${d.review_id}`;

    // ── Customer ──────────────────────────────────
    // `order_status_changed` is only ever sent to the order's own customer
    // (restaurant staff get `new_order`), so it must deep-link to the
    // customer account — /restaurant-admin is not accessible to customers.
    case 'order_status_changed':
      return `/customer/orders`;

    // ── Subscription / billing ────────────────────
    case 'subscription_activated':
    case 'subscription_expired':
    case 'grace_period_ending':
    case 'subscription_restricted':
    case 'staff_grace_ended':
    case 'payment_approved':
    case 'payment_rejected':
    case 'limit_reached':
      return `/restaurant-admin/subscription`;

    // ── Support (restaurant + super admin) ────────
    // Restaurant team receives support_ticket_reply / support_ticket_status;
    // super admins receive support_ticket_new / support_ticket_activity.
    case 'support_ticket_reply':
    case 'support_ticket_status':
      return `/restaurant-admin/support?focus=${d.ticket_id}`;

    case 'support_ticket_new':
    case 'support_ticket_activity':
      return `/super-admin/support?focus=${d.ticket_id}`;

    // ── Super admin ───────────────────────────────
    case 'new_registration':
    case 'registration_approved':
    case 'registration_rejected':
      return `/super-admin/restaurant-applications?highlight=${d.registration_id}`;

    case 'new_contact_message':
      return `/super-admin/contact?highlight=${d.message_id}`;

    case 'payment_request_created':
      return `/super-admin/payments`;

    case 'restaurant_created':
      return `/super-admin/restaurant-applications?highlight=${d.restaurant_id}`;

    case 'enterprise_inquiry':
      return `/super-admin/restaurant-applications?highlight=${d.restaurant_id}`;

    default:
      return null;
  }
}
