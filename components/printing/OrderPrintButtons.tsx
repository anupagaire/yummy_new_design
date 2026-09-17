'use client';

import { useState } from 'react';
import { Loader2, Printer, ReceiptText } from 'lucide-react';

import { printOrderTicket } from '@/lib/printing';

const TERMINAL = new Set(['cancelled', 'abandoned']);

/**
 * "Send to kitchen" / "Print bill" for one order.
 *
 * Works on every board (the backend decides who may do what), and it works even
 * when the outlet has no printer configured at all: the ticket is queued and the
 * counter page's browser printer prints it. The error copy comes from the API so
 * the operator is told what to fix ("no printer configured") instead of a
 * generic failure.
 */
export default function OrderPrintButtons({
  orderId,
  status,
  showBill = false,
  compact = true,
}: {
  orderId: number;
  status?: string;
  showBill?: boolean;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState<'kot' | 'bill' | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (status && TERMINAL.has(status)) return null;

  const send = async (kind: 'kot' | 'bill') => {
    setBusy(kind);
    setMessage('');
    setError('');
    try {
      const jobs = await printOrderTicket(orderId, kind);
      const target = jobs[0]?.printer_name ? ` → ${jobs[0].printer_name}` : '';
      setMessage(
        kind === 'bill'
          ? `Bill queued${target}`
          : `Sent to the kitchen${target}`,
      );
      window.setTimeout(() => setMessage(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not queue the ticket.');
    } finally {
      setBusy(null);
    }
  };

  const size = compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs';

  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => send('kot')}
        disabled={busy !== null}
        className={`inline-flex items-center gap-1.5 rounded-full border border-primary/15 font-bold text-primary/80 transition hover:bg-primary/5 disabled:opacity-50 ${size}`}
      >
        {busy === 'kot' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {status === 'pending' ? 'Send to kitchen' : 'Reprint ticket'}
      </button>

      {showBill && (
        <button
          type="button"
          onClick={() => send('bill')}
          disabled={busy !== null}
          className={`inline-flex items-center gap-1.5 rounded-full border border-primary/15 font-bold text-primary/80 transition hover:bg-primary/5 disabled:opacity-50 ${size}`}
        >
          {busy === 'bill' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ReceiptText className="h-3.5 w-3.5" />}
          Print bill
        </button>
      )}

      {message ? <span className="text-[11px] font-semibold text-emerald-700">{message}</span> : null}
      {error ? <span className="text-[11px] font-semibold text-rose-700">{error}</span> : null}
    </div>
  );
}
