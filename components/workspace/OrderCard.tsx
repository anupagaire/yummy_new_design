'use client';

import type { ReactNode } from 'react';
import type { WorkflowOrder } from '@/lib/orderWorkflow';
import OrderPrintButtons from '@/components/printing/OrderPrintButtons';
import OrderCountdown from './OrderCountdown';
import StatusPill from './StatusPill';

export function locationLabel(order: WorkflowOrder): string {
  if (order.table_number) return `Table ${order.table_number}`;
  if (order.room_number) return `Room ${order.room_number}`;
  return 'Online order';
}

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

const TERMINAL = new Set(['delivered', 'cancelled', 'abandoned']);

/**
 * Marks a line the counter priced by hand (e.g. 40 Rs chowmin) so no board
 * mistakes it for the item's normal portion. The kitchen ticket carries the
 * same tag on paper.
 */
function CustomRateTag() {
  return (
    <span className="ml-1.5 inline-block rounded-full bg-amber-100 px-1.5 py-0.5 align-middle text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
      CUSTOM
    </span>
  );
}

/**
 * How long this order has been sitting on the board.
 *
 * Nothing is highlighted for terminal orders, and the severity only exists to
 * give the operator a chance to act *before* the stale-order sweep closes it.
 */
export function orderAge(order: WorkflowOrder): { label: string; tone: 'warn' | 'danger' } | null {
  if (TERMINAL.has(order.status)) return null;
  const diff = Math.max(0, Date.now() - new Date(order.created_on).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return null;

  const label = mins < 60 ? `${mins} min open` : `${Math.floor(mins / 60)}h ${mins % 60}m open`;
  const isPending = order.status === 'pending';
  const warnAfter = isPending ? 25 : 90;   // minutes
  const dangerAfter = isPending ? 40 : 165;
  if (mins >= dangerAfter) return { label, tone: 'danger' };
  if (mins >= warnAfter) return { label, tone: 'warn' };
  return null;
}

interface OrderCardProps {
  order: WorkflowOrder;
  /** Render per-order prices (admin/billing only). */
  showPrice?: boolean;
  /** Highlight the card (e.g. kitchen call or new assignment). */
  highlight?: boolean;
  /** Highlight + scroll target for a notification deep link (?highlight=<id>). */
  pulse?: boolean;
  children?: ReactNode;
}

export default function OrderCard({
  order,
  showPrice = false,
  highlight = false,
  pulse = false,
  children,
}: OrderCardProps) {
  const batches = order.batches ?? [];
  const useBatches = batches.length > 1;
  const age = orderAge(order);
  const ringed = highlight || pulse;

  return (
    <article
      id={`order-${order.id}`}
      className={`rounded-2xl border bg-white p-3 sm:p-4 shadow-sm transition dark:bg-card ${
        ringed ? 'border-accent ring-2 ring-accent/25' : 'border-primary/10 dark:border-white/10'
      }`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold text-primary sm:text-base">
              #{order.id} · {locationLabel(order)}
            </h3>
            <StatusPill status={order.status} />
            {age ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  age.tone === 'danger'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {age.label}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-[11px] text-primary/50">
            {timeAgo(order.created_on)}
            {order.customer_name ? ` · ${order.customer_name}` : ''}
            {order.assigned_waiter_name ? ` · Waiter: ${order.assigned_waiter_name}` : ''}
          </p>
        </div>
        {showPrice && order.total_price != null && (
          <span className="shrink-0 text-sm font-bold text-primary">
            Rs. {Number(order.total_price).toFixed(0)}
          </span>
        )}
      </header>

      <div className="mt-2 rounded-xl bg-primary/[0.03] px-2.5 py-2">
        <OrderCountdown
          status={order.status}
          estimatedReadyAt={order.estimated_ready_at}
          secondsRemaining={order.seconds_remaining}
          serverNow={order.server_now}
          readyAt={order.ready_at}
        />
        {order.prep_time_minutes ? (
          <p className="mt-0.5 text-[11px] text-primary/50">
            Kitchen estimate: {order.prep_time_minutes} min
          </p>
        ) : null}
      </div>

      <ul className="mt-3 space-y-1.5">
        {useBatches
          ? batches.map((batch) => (
              <li key={batch.batch_id} className="rounded-lg border border-primary/10 p-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
                    Batch {batch.batch_id}
                  </span>
                  <StatusPill status={batch.batch_status} label={batch.batch_status_display} />
                </div>
                <ul className="space-y-1">
                  {batch.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 text-sm text-primary">
                      <span className="min-w-6 font-extrabold text-accent">{item.quantity}×</span>
                      <span className="min-w-0 flex-1 break-words">
                        {item.menu_name}
                        {item.is_custom_price ? <CustomRateTag /> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))
          : order.items.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-sm text-primary">
                <span className="min-w-6 font-extrabold text-accent">{item.quantity}×</span>
                <span className="min-w-0 flex-1">
                  {item.display_name || item.custom_name || item.menu?.name || `Item #${item.id}`}
                  {item.is_custom_price ? <CustomRateTag /> : null}
                  {item.notes ? (
                    <span className="block text-[11px] italic text-primary/50">{item.notes}</span>
                  ) : null}
                </span>
              </li>
            ))}
      </ul>

      {order.notes ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Note: {order.notes}
        </p>
      ) : null}

      {/* Printing lives on the card so every board (kitchen, waiter, billing)
          gets it without each one re-implementing the call. It renders only
          when the kitchen is still missing something — bills are produced by
          "Bill & settle", never from here. */}
      <div className="mt-3 border-t border-primary/10 pt-2">
        <OrderPrintButtons
          orderId={order.id}
          status={order.status}
          needsKitchenTicket={Boolean(order.needs_kitchen_ticket)}
        />
      </div>

      {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
    </article>
  );
}
