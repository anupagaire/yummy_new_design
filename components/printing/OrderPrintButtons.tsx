'use client';

import { useState } from 'react';
import { Loader2, Printer } from 'lucide-react';

import { printOrderTicket } from '@/lib/printing';

const TERMINAL = new Set(['cancelled', 'abandoned']);

/**
 * "Send to kitchen" for one order.
 *
 * Only shown when the board says there is something the kitchen has **not**
 * received yet (`needs_kitchen_ticket`), and it prints only those batches — so
 * printing after a guest adds an item can never duplicate the food the kitchen
 * already cooked. Bills are not printed here: a bill is produced by
 * **Bill & settle**, which records the payment at the same time.
 *
 * Works with no printer configured at all: the ticket is queued and the counter
 * page's browser printer picks it up.
 */
export default function OrderPrintButtons({
  orderId,
  status,
  needsKitchenTicket = false,
  compact = true,
}: {
  orderId: number;
  status?: string;
  /** From the order payload: some batch has never been sent to the kitchen. */
  needsKitchenTicket?: boolean;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (status && TERMINAL.has(status)) return null;
  if (!needsKitchenTicket) return null;

  const send = async () => {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const jobs = await printOrderTicket(orderId, 'addon');
      const target = jobs[0]?.printer_name ? ` → ${jobs[0].printer_name}` : '';
      setMessage(`New items sent to the kitchen${target}`);
      window.setTimeout(() => setMessage(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not queue the ticket.');
    } finally {
      setBusy(false);
    }
  };

  const size = compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs';

  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={send}
        disabled={busy}
        title="Prints only what the kitchen has not received yet — never duplicated"
        className={`inline-flex items-center gap-1.5 rounded-full border border-primary/15 font-bold text-primary/80 transition hover:bg-primary/5 disabled:opacity-50 ${size}`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        Send to kitchen
      </button>

      {message ? <span className="text-[11px] font-semibold text-emerald-700">{message}</span> : null}
      {error ? <span className="text-[11px] font-semibold text-rose-700">{error}</span> : null}
    </div>
  );
}
