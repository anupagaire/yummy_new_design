'use client';

import { useEffect, useRef, useState } from 'react';
import { Printer, TriangleAlert } from 'lucide-react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import {
  ackBrowserJob,
  claimBrowserJob,
  fetchBrowserOutbox,
  printTicketHtml,
  retryPrintJob,
  type PrintJob,
} from '@/lib/printing';

/**
 * Safety-net poll, not the trigger.
 *
 * The server publishes `browser_print_queued` the moment a browser ticket is
 * created, so printing is immediate. This poll only exists so a dropped SSE
 * event delays a ticket instead of losing it — which is why it is a slow
 * fallback (60s) rather than the old 4s sweep.
 */
const FALLBACK_POLL_MS = 60000;

/**
 * Prints tickets for printers configured as **Browser print** — the path for an
 * outlet that installed nothing at all.
 *
 * Mounted by the workspaces, so it runs on the counter screen as long as the
 * tab is open. Tickets are claimed server-side on acknowledgement, which is what
 * keeps two open tabs (or the counter and a phone) from printing one order
 * twice. If the browser blocks printing, the ticket stays queued and is shown
 * here rather than lost.
 */
export default function BrowserPrintQueue({ enabled = true }: { enabled?: boolean }) {
  const running = useRef(false);
  const [stuck, setStuck] = useState<PrintJob[]>([]);
  const realtime = useRealtimeStream();

  /**
   * Kept in a ref so the interval and the SSE subscription share one function
   * without re-subscribing on every render.
   */
  const runRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    let cancelled = false;

    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const jobs = await fetchBrowserOutbox();
        if (cancelled || jobs.length === 0) return;

        const notPrinted: PrintJob[] = [];
        for (const job of jobs) {
          // Claim FIRST, print second. Every open tab polls the same outbox, so
          // printing before claiming let two kitchen tabs print one ticket
          // twice. The loser of the claim gets false and skips it silently.
          let claimed = false;
          try {
            claimed = await claimBrowserJob(job.id);
          } catch {
            // Could not reach the server: do NOT print, or we may duplicate a
            // ticket another tab is handling. Retried on the next tick.
            continue;
          }
          if (!claimed) continue;

          let started = false;
          try {
            started = printTicketHtml(job.payload?.html ?? '');
          } catch {
            started = false;
          }
          if (!started) {
            // Nothing was handed to the printer — a payload with no rendered
            // HTML, or a browser that refused the iframe. Acknowledging this as
            // printed would lose the ticket silently, so hand the claim back
            // (the queue stays visible below) instead of leaving it stuck.
            notPrinted.push(job);
            try {
              await retryPrintJob(job.id);
            } catch {
              /* the stale-claim sweep will release it */
            }
            continue;
          }
          try {
            await ackBrowserJob(job.id, true);
          } catch {
            // It printed but could not be acknowledged (offline). Reporting it
            // is better than a silent retry that prints a duplicate; the
            // stale-claim sweep releases it again after a while.
            notPrinted.push(job);
          }
        }
        if (!cancelled) setStuck(notPrinted);
      } catch {
        /* offline or not permitted — retry on the next tick */
      } finally {
        running.current = false;
      }
    };

    runRef.current = run;
    run();
    const interval = window.setInterval(run, FALLBACK_POLL_MS);
    const onVisible = () => {
      // A hidden tab may have missed events; catch up the moment it is shown.
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      runRef.current = null;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);

  // The fast path: a ticket was queued for a browser printer, so print it now.
  useEffect(() => {
    if (!enabled || !realtime) return;
    const unsubscribe = realtime.subscribe('browser_print_queued', () => {
      void runRef.current?.();
    });
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [enabled, realtime]);

  if (stuck.length === 0) return null;

  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <div>
        <p className="font-bold">
          <Printer className="mr-1 inline h-3 w-3" />
          {stuck.length} kitchen ticket{stuck.length > 1 ? 's' : ''} waiting
        </p>
        <p className="mt-0.5">
          This screen could not print {stuck.length > 1 ? 'them' : 'it'} yet. Allow printing for
          this page, or open Settings → Printers to check the printer. The tickets stay queued.
        </p>
      </div>
    </div>
  );
}
