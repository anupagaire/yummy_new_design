'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Printer, PrinterCheck, PrinterX } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { fetchPrintStatus, type PrintStatus } from '@/lib/printing';

const POLL_MS = 30000;

/**
 * "Is the kitchen printer working?" at a glance, for every workspace header.
 *
 * Deliberately honest: it shows the *server's* view (agent heartbeat + reported
 * printer health) plus how many tickets have not been printed, so a silent
 * printer failure is visible on the floor instead of being discovered by a cook
 * who never received an order.
 */
export default function PrintStatusChip() {
  const [status, setStatus] = useState<PrintStatus | null>(null);
  const realtime = useRealtimeStream();

  const load = useCallback(async () => {
    try {
      setStatus(await fetchPrintStatus());
    } catch {
      /* informational only */
    }
  }, []);

  const connected = realtime?.connected ?? false;

  useEffect(() => {
    load();
    // Informational chip mounted in every workspace header: back off while SSE
    // is live (a `print_failed` notification refreshes immediately below) and
    // skip it entirely while the tab is hidden.
    const intervalMs = connected ? 180_000 : POLL_MS;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load, connected]);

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

  return (
    <Link
      href="/restaurant-admin/printers"
      title={hasPrinter ? `${status.kitchen.count} kitchen printer(s) configured` : 'Open printer settings'}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition hover:brightness-[0.98] ${tone}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </Link>
  );
}
