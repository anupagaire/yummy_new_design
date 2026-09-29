import type { Notification } from '@/context/NotificationContext';

/** Order notifications route into the caller's own workspace, not the admin panel. */
const ORDER_NOTIFICATION_TYPES = new Set([
  'new_order',
  'order_item_added',
  'order_assigned',
  'order_accepted',
  'order_ready',
  'order_served',
  'waiter_called',
  'order_cancelled',
  'order_status_changed',
  // Coverage / hand-off types. `order_dispatched` is a deliberate push of an
  // order into a role's queue (possibly that of an offline or device-less role),
  // `order_nudged` re-sends it, and `order_escalated` fires when nobody acted.
  'order_dispatched',
  'order_nudged',
  'order_escalated',
  // A kitchen ticket that never reached a printer. It carries the same
  // `order_id`, so an operator in their own workspace should land on the order
  // it belongs to and reprint it from there.
  'print_failed',
]);

const WORKSPACE_HOME: Record<string, string> = {
  kitchen: '/kitchen',
  waiter: '/waiter',
  billing: '/billing',
  staff: '/staff',
};

/**
 * Which notification types each operational workspace shows in its notification
 * center. Purely a presentation filter — the recipient sets are decided by the
 * backend (`notify_restaurant_team` / role-aware fan-out).
 *
 * The first entries are the "priority" types that also play a sound.
 */
export const WORKSPACE_NOTIFICATION_TYPES: Record<string, string[]> = {
  kitchen: [
    'new_order', 'order_item_added', 'waiter_called', 'order_dispatched',
    'order_nudged', 'order_escalated', 'order_cancelled', 'print_failed',
  ],
  waiter: [
    'waiter_called', 'order_assigned', 'order_ready', 'new_order',
    'order_dispatched', 'order_nudged', 'order_escalated', 'order_cancelled',
  ],
  billing: [
    'new_order', 'order_ready', 'waiter_called', 'order_dispatched',
    'order_nudged', 'order_escalated', 'order_cancelled', 'print_failed',
  ],
  staff: [
    'new_order', 'order_item_added', 'order_cancelled', 'order_status_changed',
    'order_dispatched', 'order_escalated',
  ],
};

/** The subset that should ring when it arrives. */
export const WORKSPACE_PRIORITY_TYPES: Record<string, string[]> = {
  kitchen: [
    'new_order', 'order_item_added', 'waiter_called', 'order_dispatched',
    'order_escalated',
  ],
  waiter: [
    'waiter_called', 'order_assigned', 'order_ready', 'order_dispatched',
    'order_escalated',
  ],
  billing: [
    'new_order', 'waiter_called', 'order_ready', 'order_dispatched',
    'order_escalated',
    // Rings: a ticket sitting in a broken printer is only useful news if the
    // counter actually hears about it.
    'print_failed',
  ],
  staff: ['new_order', 'order_escalated'],
};

/**
 * Map a notification to its deep-link route.
 *
 * Used by `NotificationBell` (dropdown), the admin notifications page and the
 * shared `/notifications` workspace center. Single source of truth — keep in
 * sync with backend notification_type choices.
 *
 * Pass `role` for operational users: order notifications then open **their**
 * workspace (`/kitchen`, `/waiter`, `/billing`, `/staff`) with the order
 * highlighted, because kitchen/waiter/billing cannot open `/restaurant-admin`.
 */
export function getNotificationPath(n: Notification, role?: string | null): string | null {
  const d = (n.data ?? {}) as Record<string, unknown>;
  const workspaceHome = WORKSPACE_HOME[(role ?? '').toLowerCase()];

  if (workspaceHome && ORDER_NOTIFICATION_TYPES.has(n.notification_type)) {
    const orderId = d.order_id;
    return orderId ? `${workspaceHome}?highlight=${orderId}` : workspaceHome;
  }

  switch (n.notification_type) {
    // ── Restaurant admin ──────────────────────────
    case 'new_order':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;

    // Items added to an existing order (staff add-item or a customer's
    // follow-up order merged into the same visit) — same destination as a new
    // order, so the admin lands on the order the bell is about.
    case 'order_item_added':
      return `/restaurant-admin/orders?highlight=${d.order_id}`;

    // Manual hand-off / reminders / "nobody acted" alerts. Operational roles
    // were routed to their own workspace above; these cases cover the owner and
    // branch manager, who land on the order itself.
    case 'order_dispatched':
    case 'order_nudged':
    case 'order_escalated':
      return d.order_id
        ? `/restaurant-admin/orders?highlight=${d.order_id}`
        : `/restaurant-admin/orders`;

    // Printing problems land on the printer settings page: that is where the
    // queue, the test print and the agent status live.
    case 'print_failed':
      return '/restaurant-admin/printers';

    case 'new_review':
      // Review moderation is an admin page. Operational roles receive the alert
      // (the review fan-out targets the whole restaurant team) but cannot open
      // it, so leave them on the list rather than bouncing them out of
      // /restaurant-admin.
      if (workspaceHome) return null;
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
      // Kitchen/Waiter/Billing/Staff cannot open the admin support page — the
      // middleware pushes them to their own workspace — so leave them on the
      // notification list (mark-read only) instead of a dead deep link.
      if (workspaceHome) return null;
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
