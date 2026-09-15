'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlarmClock, Bell, BellRing, CheckCircle2, HandPlatter, Printer, ReceiptText,
  Send, Utensils,
} from 'lucide-react';

import {
  acceptOrder, assignWaiter, callWaiter, dispatchOrder, fetchBill, fetchPresence,
  nudgeOrder, settleBill, setOrderStatus, type PresenceUser,
} from '@/lib/orderWorkflow';
import { printBill } from '@/lib/printBill';

const QUICK_MINUTES = [5, 10, 15, 20, 30];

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
  is_billed?: boolean;
  bill_number?: string | null;
  billed_by_name?: string | null;
  assigned_waiter_name?: string | null;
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
  /** Hide the price suffix on the bill button label. */
  compact?: boolean;
}

const btn =
  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-50';
const btnGhost =
  'inline-flex items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-3 py-2 text-xs font-semibold text-primary/70 transition hover:bg-primary/5 disabled:opacity-50';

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
  compact = false,
}: DispatchBarProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [waiters, setWaiters] = useState<PresenceUser[]>([]);
  const [waiterMenuOpen, setWaiterMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const terminal = ['delivered', 'cancelled', 'abandoned'].includes(order.status);
  const isBilled = Boolean(order.is_billed);

  const loadWaiters = useCallback(async () => {
    if (!canAssign) return;
    try {
      const presence = await fetchPresence('waiter');
      setWaiters(presence.users ?? []);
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
    run('accept', () => acceptOrder(order.id, minutes ?? 15));

  const doAssign = (waiterId?: number) =>
    run('assign', async () => {
      await assignWaiter(order.id, waiterId);
      setWaiterMenuOpen(false);
      await loadWaiters();
    });

  /**
   * Print the bill, then settle it.
   *
   * Two separate API calls on purpose: `GET /bill/` is read-only now (it used to
   * settle an order as a side effect of a print preview), so the settle is an
   * explicit `POST` that also records who billed it.
   */
  const doPrint = async () => {
    setBusy('print');
    setNotice('');
    try {
      const bill = await fetchBill(order.id);
      printBill({ ...(bill as any), order_id: order.id });
      if (!isBilled) await settleBill(order.id);
      await onDone();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not generate the bill.');
    } finally {
      setBusy(null);
    }
  };

  /** Settle without printing — for a table that pays by card / already had a slip. */
  const doSettle = async () => {
    setBusy('settle');
    setNotice('');
    try {
      await settleBill(order.id);
      setNotice('Order settled.');
      await onDone();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not settle the order.');
    } finally {
      setBusy(null);
    }
  };

  if (terminal && !showBill) return null;

  const canKitchenWork = order.status === 'pending' || order.status === 'confirmed';
  const canMarkReady = order.status === 'preparing';
  const canServe = order.status === 'ready';
  const canBill = showBill && (order.status === 'ready' || order.status === 'delivered');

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
                  onClick={() => setMinutes(m)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    minutes === m
                      ? 'bg-accent text-white'
                      : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy === 'accept'}
              onClick={doAccept}
              className={`${btn} bg-accent text-white hover:bg-accent/90`}
            >
              <AlarmClock className="h-3.5 w-3.5" />
              {busy === 'accept' ? 'Accepting…' : 'Accept & start'}
            </button>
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
            <button
              type="button"
              disabled={busy === 'nudge'}
              onClick={() => doNudge('kitchen')}
              className={btnGhost}
            >
              <Bell className="h-3.5 w-3.5" />
              Nudge kitchen
            </button>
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

        {!terminal && (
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
              <div className="absolute left-0 z-30 mt-1 w-60 rounded-xl border border-primary/10 bg-white p-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={() => doAssign(undefined)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/5"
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
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/5"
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
                  className="mt-0.5 w-full rounded-lg border-t border-primary/10 px-2.5 py-2 text-left text-xs font-semibold text-accent hover:bg-accent/5"
                >
                  Broadcast to all waiters (even offline)
                </button>
              </div>
            )}
          </div>
        )}

        {canBill && (
          <>
            <button
              type="button"
              disabled={busy === 'print'}
              onClick={doPrint}
              className={`${btn} bg-primary text-white hover:bg-primary/90`}
            >
              <Printer className="h-3.5 w-3.5" />
              {busy === 'print'
                ? 'Preparing…'
                : isBilled
                  ? 'Reprint bill'
                  : compact
                    ? 'Bill & print'
                    : 'Print bill & settle'}
            </button>
            {!isBilled && (
              <button
                type="button"
                disabled={busy === 'settle'}
                onClick={doSettle}
                className={btnGhost}
                title="Mark the order billed without printing"
              >
                <ReceiptText className="h-3.5 w-3.5" />
                {busy === 'settle' ? 'Saving…' : 'Mark settled'}
              </button>
            )}
          </>
        )}
      </div>

      {(notice || isBilled) && (
        <p className="text-[11px] font-semibold text-primary/60">
          {notice ||
            `Billed${order.billed_by_name ? ` by ${order.billed_by_name}` : ''}${
              order.bill_number ? ` · ${order.bill_number}` : ''
            }`}
        </p>
      )}
    </div>
  );
}
