'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Printer, PrinterCheck, PrinterX } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useAuth } from '@/context/AuthContext';
import { canOpenAdminArea } from '@/lib/roles';
import { fetchPrintStatus, type PrintStatus } from '@/lib/printing';

/**
 * Safety-net poll, not the trigger.
 *
 * The server publishes `print_status_changed` on ticket creation, on
 * acknowledgement and on a printer health flip — the only three things this
 * chip displays. The poll only exists so a dropped event does not leave a dead
 * printer looking healthy; it is deliberately slow because the chip is
 * informational.
 */
const FALLBACK_POLL_MS = 300000;

/**
 * "Is the kitchen printer working?" at a glance, for every workspace header.
 *
 * Deliberately honest: it shows the *server's* view (agent heartbeat + reported
 * printer health) plus how many tickets have not been printed, so a silent
 * printer failure is visible on the floor instead of being discovered by a cook
 * who never received an order.
 */
export default function PrintStatusChip() {
  const { currentUser } = useAuth();
  const [status, setStatus] = useState<PrintStatus | null>(null);
  const realtime = useRealtimeStream();

  const load = useCallback(async () => {
    try {
      setStatus(await fetchPrintStatus());
    } catch {
      /* informational only */
    }
  }, []);


  useEffect(() => {
    load();
    // Informational chip mounted in every workspace header: it refreshes on the
    // published change events and on tab focus, so the poll is only a slow
    // safety net.
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, FALLBACK_POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);

  // A ticket was created/acknowledged or a printer's health flipped.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe('print_status_changed', load);
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, load]);

  // A ticket failing to print is pushed as a notification; refresh right away.
  useEffect(() => {
    if (!realtime) return;
    const unsub = realtime.subscribe('notification', (payload: { notification_type?: string; type?: string }) => {
      const type = payload?.notification_type || payload?.type;
      if (type === 'print_failed') load();
    });
    return () => {
      try {
        unsub();
      } catch {
        /* noop */
      }
    };
  }, [realtime, load]);

  if (!status || !status.printing_enabled) return null;

  const unprinted = status.unprinted?.count ?? 0;
  const hasPrinter = status.kitchen.configured;
  const healthy = status.kitchen.online && unprinted === 0;

  const tone = !hasPrinter
    ? 'border-primary/15 bg-white text-primary/60'
    : healthy
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-amber-300 bg-amber-50 text-amber-900';

  const Icon = !hasPrinter ? Printer : healthy ? PrinterCheck : PrinterX;
  const label = !hasPrinter
    ? 'No kitchen printer'
    : healthy
      ? 'Kitchen printer ready'
      : unprinted > 0
        ? `${unprinted} ticket${unprinted > 1 ? 's' : ''} not printed`
        : 'Kitchen printer offline';

  const chipClass =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition';
  const title = hasPrinter
    ? `${status.kitchen.count} kitchen printer(s) configured`
    : 'Open printer settings';

  // Printer settings live in the admin panel, which the edge middleware closes
  // to the operational roles — they are bounced to their own board. Show the
  // status as a plain chip there instead of a link that silently does nothing.
  if (!canOpenAdminArea(currentUser?.role)) {
    return (
      <span title={title} className={`${chipClass} ${tone}`}>
        <Icon className="h-3.5 w-3.5" />
        {label}
      </span>
    );
  }

  return (
    <Link
      href="/restaurant-admin/printers"
      title={title}
      className={`${chipClass} hover:brightness-[0.98] ${tone}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </Link>
  );
}
