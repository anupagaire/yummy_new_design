'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlarmClock, Ban, Bell, BellRing, CheckCircle2, HandPlatter, Plus, Printer,
  ReceiptText, Send, Trash2, UserPlus, Utensils,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import {
  acceptOrder, assignWaiter, callWaiter, cancelOrderAsStaff, claimOrder,
  dispatchOrder, fetchBill, nudgeOrder, setOrderStatus, type PresenceUser,
} from '@/lib/orderWorkflow';
import { loadOnDuty } from '@/lib/presenceCache';
import { printBillSmart } from '@/lib/printing';
import SettlePanel from './SettlePanel';

const QUICK_MINUTES = [5, 10, 15, 20, 30];
const DEFAULT_PREP_MINUTES = 15;
const MAX_PREP_MINUTES = 240;

/** Keep a typed prep time inside sane bounds (the API rejects nonsense anyway). */
function normaliseMinutes(raw: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 1) return DEFAULT_PREP_MINUTES;
  return Math.min(MAX_PREP_MINUTES, Math.round(value));
}

/**
 * The subset of an order this bar needs.
 *
 * Structural, so both the workspace `WorkflowOrder` and the admin board's order
 * type can be passed in without a cast — the two payloads differ in price fields
 * only, which this component never touches.
 */
export interface DispatchableOrder {
  id: number;
  status: string;
  /** Owning outlet — lets the settle panel scope the credit tab search. */
  restaurant?: number;
  is_billed?: boolean;
  bill_number?: string | null;
  billed_by_name?: string | null;
  assigned_waiter_name?: string | null;
  /** Bill total, used by the settle panel for the change preview. */
  total_price?: string | null;
}

interface DispatchBarProps {
  order: DispatchableOrder;
  /** Render the bill buttons (price-visible roles only). */
  showBill?: boolean;
  /** Refetch the board after a successful action. */
  onDone: () => void | Promise<void>;
  /** Report a failure to the page-level error banner. */
  onError: (message: string) => void;
  /** Waiter assignment needs `assign_waiter`; hide it where it is not allowed. */
  canAssign?: boolean;
  /** Waiter-only: show "Claim order" for an unassigned order (the API is waiter-only). */
  canClaim?: boolean;
  /**
   * Adds an "Add item" button. Omit it where the caller may not modify the
   * order's items (the kitchen, a price-blind board) — passing it *is* the
   * permission, and the board owns the dialog.
   */
  onAddItem?: (orderId: number) => void;
  /**
   * Adds a "Remove item" button (billing counter + admin only). Shown while the
   * order is still open — before the bill freezes it.
   */
  onRemoveItem?: (orderId: number) => void;
  /** Hide the price suffix on the bill button label. */
  compact?: boolean;
  /**
   * Hide the "Bill & settle" button. The billing board renders the settle
   * panel itself in its detail pane, so the bar must not also toggle an inline
   * one.
   */
  hideBillButton?: boolean;
}

const btn =
  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-50';
const btnGhost =
  'inline-flex items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-3 py-2 text-xs font-semibold text-primary/70 transition hover:bg-primary/10 disabled:opacity-50 dark:border-white/15 dark:bg-card dark:text-white/70 dark:hover:bg-white/10';

/**
 * The order action row shared by every board (kitchen, waiter, billing, admin).
 *
 * It carries the coverage story: when the kitchen is offline the same buttons a
 * cook would press are available here, and "Dispatch to kitchen" / "Nudge" push
 * the work to a role that may not be logged in at all.
 */
export default function DispatchBar({
  order,
  showBill = false,
  onDone,
  onError,
  canAssign = true,
  canClaim = false,
  onAddItem,
  onRemoveItem,
  compact = false,
  hideBillButton = false,
}: DispatchBarProps) {
  const { currentUser } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(String(DEFAULT_PREP_MINUTES));
  const [waiters, setWaiters] = useState<PresenceUser[]>([]);
  const [waiterMenuOpen, setWaiterMenuOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [notice, setNotice] = useState('');

  // Role-aware action gating. Kitchen work — accept, prep time, mark ready — is
  // `user_can_work_kitchen` on the server: Kitchen owns it, the Billing Counter
  // and the admin family cover it, and a Waiter may run the line when the kitchen
  // is stuck. Every role that reaches a board may do that part, so it is not
  // gated here; only the two actions where a role would be acting on itself are.
  const viewerRole = (currentUser?.role ?? '').toLowerCase();
  /** Dispatching to the kitchen line is pointless when this *is* the kitchen. */
  const canAskKitchen = viewerRole !== 'kitchen';
  /** Calling a waiter is a kitchen → floor action; a waiter would call themselves. */
  const canCallWaiter = viewerRole !== 'waiter';
  const prepMinutes = normaliseMinutes(minutes);

  const terminal = ['delivered', 'cancelled', 'abandoned'].includes(order.status);
  /**
   * Cancelling is a till decision: the admin family and the billing counter may
   * do it, the kitchen/waiter may not (server-enforced by
   * `user_can_cancel_orders`). A **settled** order can still be force-cancelled
   * with a reason — that is the escape hatch for a bill raised in error — so
   * this is deliberately not hidden once `is_billed`.
   */
  const canCancel =
    ['owner', 'admin', 'branch_manager', 'super_admin', 'billing'].includes(viewerRole) &&
    order.status !== 'cancelled' &&
    order.status !== 'abandoned';
  const isBilled = Boolean(order.is_billed);
  // Billed = closed: no item changes and no re-settling, only a reprint.
  const closed = isBilled;
  const canEditItems = !closed && order.status !== 'cancelled' && order.status !== 'abandoned';

  const loadWaiters = useCallback(async () => {
    if (!canAssign) return;
    try {
      // Cached: every order card renders a DispatchBar, so asking the API from
      // each one turned one board render into one request per card. The cache
      // collapses that to a single call per window.
      setWaiters(await loadOnDuty('waiter'));
    } catch {
      setWaiters([]);
    }
  }, [canAssign]);

  useEffect(() => {
    loadWaiters();
  }, [loadWaiters]);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    setNotice('');
    try {
      await fn();
      await onDone();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(null);
    }
  };

  const doDispatch = (target: 'kitchen' | 'waiter', userId?: number) =>
    run('dispatch', async () => {
      const result = await dispatchOrder(order.id, { target, userId });
      setNotice(result.detail);
      window.setTimeout(() => setNotice(''), 6000);
    });

  const doNudge = (target: 'kitchen' | 'waiter') =>
    run('nudge', async () => {
      const result = await nudgeOrder(order.id, { target });
      setNotice(result.detail);
      window.setTimeout(() => setNotice(''), 6000);
    });

  const doAccept = () =>
    run('accept', () => acceptOrder(order.id, prepMinutes));

  const doAssign = (waiterId?: number) =>
    run('assign', async () => {
      await assignWaiter(order.id, waiterId);
      setWaiterMenuOpen(false);
      await loadWaiters();
    });

  /**
   * Reprint the bill for an order that is already settled.
   *
   * `GET /bill/` is read-only (it used to settle an order as a side effect of a
   * print preview), so a reprint never touches order state. Settling — with its
   * payment method and discount — is owned by `SettlePanel`.
   */
  const doPrint = async () => {
    setBusy('print');
    setNotice('');
    try {
      const bill = await fetchBill(order.id);
      const how = await printBillSmart(order.id, { ...bill, order_id: order.id });
      await onDone();
      setNotice(how === 'printer' ? 'Bill sent to the counter printer.' : 'Bill opened in the print dialog.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not generate the bill.');
    } finally {
      setBusy(null);
    }
  };

  /**
   * Cancel the order (admin family / billing). The reason is optional and
   * prompted inline; a settled order is called out so nobody voids a paid bill
   * by reflex.
   */
  const doCancel = () => {
    if (typeof window !== 'undefined') {
      const warning = isBilled
        ? ' This order is already settled — cancelling it is a correction, not a normal flow.'
        : '';
      if (!window.confirm(`Cancel order #${order.id}?${warning}`)) return;
    }
    return run('cancel', async () => {
      const reason =
        typeof window !== 'undefined'
          ? window.prompt('Reason for cancelling (optional)') ?? ''
          : '';
      await cancelOrderAsStaff(order.id, reason);
      setNotice('Order cancelled.');
      window.setTimeout(() => setNotice(''), 6000);
    });
  };

  if (terminal && !showBill && !canCancel) return null;

  const canKitchenWork = order.status === 'pending' || order.status === 'confirmed';
  const canMarkReady = order.status === 'preparing';
  const canServe = order.status === 'ready';
  // A bill can only be generated once the order has been **served** (delivered);
  // "ready" still needs the waiter to hand the food over first.
  const canBill = showBill && order.status === 'delivered' && !closed;
  // Once billed, the only remaining print action is a reprint of that bill.
  const canReprintBill = showBill && closed;

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {canKitchenWork && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutes(String(m))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    minutes === String(m)
                      ? 'bg-accent text-accent-foreground'
                      : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
                  }`}
                >
                  {m}m
                </button>
              ))}
              <label
                className="flex items-center gap-1 rounded-lg border border-primary/15 bg-white px-2 py-1 text-xs font-bold text-primary/70 dark:border-white/15 dark:bg-card dark:text-white/70"
                title={`Or type a custom prep time (1–${MAX_PREP_MINUTES} minutes)`}
              >
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_PREP_MINUTES}
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                  aria-label="Custom preparation time in minutes"
                  className="w-12 border-0 bg-transparent text-center text-xs font-bold text-primary outline-none"
                />
                <span>min</span>
              </label>
            </div>
            <button
              type="button"
              disabled={busy === 'accept'}
              onClick={doAccept}
              className={`${btn} bg-accent text-accent-foreground hover:bg-accent/90`}
            >
              <AlarmClock className="h-3.5 w-3.5" />
              {busy === 'accept' ? 'Accepting…' : 'Accept & start'}
            </button>
            {canAskKitchen && (
              <button
                type="button"
                disabled={busy === 'dispatch'}
                onClick={() => doDispatch('kitchen')}
                className={btnGhost}
                title="Push this order to every kitchen account (works when they are offline)"
              >
                <Send className="h-3.5 w-3.5" />
                Dispatch to kitchen
              </button>
            )}
            {canAskKitchen && (
              <button
                type="button"
                disabled={busy === 'nudge'}
                onClick={() => doNudge('kitchen')}
                className={btnGhost}
              >
                <Bell className="h-3.5 w-3.5" />
                Nudge kitchen
              </button>
            )}
          </>
        )}

        {canMarkReady && (
          <button
            type="button"
            disabled={busy === 'ready'}
            onClick={() => run('ready', () => setOrderStatus(order.id, 'ready'))}
            className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {busy === 'ready' ? 'Saving…' : 'Mark ready'}
          </button>
        )}

        {canServe && (
          <button
            type="button"
            disabled={busy === 'serve'}
            onClick={() => run('serve', () => setOrderStatus(order.id, 'delivered'))}
            className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}
          >
            <HandPlatter className="h-3.5 w-3.5" />
            {busy === 'serve' ? 'Saving…' : 'Mark served'}
          </button>
        )}

        {onAddItem && canEditItems && (
          <button
            type="button"
            onClick={() => onAddItem(order.id)}
            className={btnGhost}
            title="Add another item to this order"
          >
            <Plus className="h-3.5 w-3.5" />
            Add item
          </button>
        )}

        {onRemoveItem && canEditItems && (
          <button
            type="button"
            onClick={() => onRemoveItem(order.id)}
            className={btnGhost}
            title="Remove an item before the bill is generated"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove item
          </button>
        )}

        {canClaim && !terminal && (
          <button
            type="button"
            disabled={busy === 'claim'}
            onClick={() => run('claim', () => claimOrder(order.id))}
            className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}
            title="Take this order as yours"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {busy === 'claim' ? 'Claiming…' : 'Claim order'}
          </button>
        )}

        {canCallWaiter && !terminal && (
          <button
            type="button"
            disabled={busy === 'call'}
            onClick={() => run('call', () => callWaiter(order.id))}
            className={btnGhost}
          >
            <BellRing className="h-3.5 w-3.5" />
            Call waiter
          </button>
        )}

        {canAssign && !terminal && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setWaiterMenuOpen((open) => !open)}
              className={btnGhost}
              aria-expanded={waiterMenuOpen}
            >
              <Utensils className="h-3.5 w-3.5" />
              {order.assigned_waiter_name
                ? `Waiter: ${order.assigned_waiter_name}`
                : 'Assign waiter'}
            </button>
            {waiterMenuOpen && (
              <div className="absolute left-0 z-30 mt-1 w-60 rounded-xl border border-primary/10 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-card">
                <button
                  type="button"
                  onClick={() => doAssign(undefined)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  Least busy (auto)
                </button>
                {waiters.length === 0 ? (
                  <p className="px-2.5 py-2 text-[11px] text-primary/50">
                    No waiter is online.
                  </p>
                ) : (
                  waiters.map((waiter) => (
                    <button
                      key={waiter.id}
                      type="button"
                      onClick={() => doAssign(waiter.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10"
                    >
                      <span className="truncate">{waiter.name}</span>
                      <span className="shrink-0 text-[10px] text-primary/50">
                        {waiter.active_orders} active
                      </span>
                    </button>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => doDispatch('waiter')}
                  className="mt-0.5 w-full rounded-lg border-t border-primary/10 px-2.5 py-2 text-left text-xs font-semibold text-accent hover:bg-accent/20"
                >
                  Broadcast to all waiters (even offline)
                </button>
              </div>
            )}
          </div>
        )}

        {canBill && !hideBillButton && (
          <button
            type="button"
            onClick={() => setSettleOpen((open) => !open)}
            className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}
            aria-expanded={settleOpen}
            title="Choose the payment method, apply a discount, then print"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            {compact ? 'Bill & settle' : 'Bill, discount & settle'}
          </button>
        )}

        {canReprintBill && (
          <button
            type="button"
            disabled={busy === 'print'}
            onClick={doPrint}
            className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}
          >
            <Printer className="h-3.5 w-3.5" />
            {busy === 'print' ? 'Preparing…' : 'Reprint bill'}
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            disabled={busy === 'cancel'}
            onClick={doCancel}
            className={`${btnGhost} border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/10`}
            title={
              isBilled
                ? 'Cancel this already-settled order (use only for a bill raised in error)'
                : 'Cancel this order'
            }
          >
            <Ban className="h-3.5 w-3.5" />
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel order'}
          </button>
        )}
      </div>

      {settleOpen && canBill && !isBilled && (
        <SettlePanel
          orderId={order.id}
          totalPrice={order.total_price ?? undefined}
          restaurantId={order.restaurant}
          onDone={onDone}
          onError={onError}
          onClose={() => setSettleOpen(false)}
        />
      )}

      {(notice || isBilled) && (
        <p className="text-[11px] font-semibold text-primary/60">
          {notice ||
            `Closed · billed${order.billed_by_name ? ` by ${order.billed_by_name}` : ''}${
              order.bill_number ? ` · ${order.bill_number}` : ''
            }`}
        </p>
      )}
    </div>
  );
}
