'use client';

import { useEffect, useRef, useState } from 'react';
import { Printer, TriangleAlert } from 'lucide-react';

import {
  ackBrowserJob,
  fetchBrowserOutbox,
  printTicketHtml,
  type PrintJob,
} from '@/lib/printing';

const POLL_MS = 4000;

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
          let started = false;
          try {
            started = printTicketHtml(job.payload?.html ?? '');
          } catch {
            started = false;
          }
          if (!started) {
            // Nothing was handed to the printer — a payload with no rendered
            // HTML, or a browser that refused the iframe. Acknowledging this as
            // printed would lose the ticket silently, so it stays queued and is
            // surfaced below instead.
            notPrinted.push(job);
            continue;
          }
          try {
            await ackBrowserJob(job.id, true);
          } catch {
            // It printed but could not be acknowledged (offline). Reporting it
            // is better than a silent retry that prints a duplicate.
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

    run();
    const interval = window.setInterval(run, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);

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
