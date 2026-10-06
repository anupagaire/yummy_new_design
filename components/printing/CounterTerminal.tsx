'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';

import {
  fetchAgents,
  fetchPrintStatus,
  getTerminalAgentId,
  resolveTerminalAgentId,
  setTerminalAgentId,
  type PrintAgent,
} from '@/lib/printing';

/**
 * Tells the counter which machine it is, once.
 *
 * A restaurant can run two billing counters; the receipt must come out where the
 * cashier actually took the money. The counter page tries the local Print Bridge
 * first (loopback only — see `print_bridge/src/terminal.js`), and only if that
 * cannot answer does it ask the operator, once, and remember the choice in this
 * browser. No admin login is involved: the person standing at the counter is the
 * one who knows which counter it is.
 *
 * Renders nothing while checking or once identified (just a quiet chip), so the
 * common case — an installed agent — adds no clicks at all.
 */
export default function CounterTerminal() {
  const [agents, setAgents] = useState<PrintAgent[]>([]);
  const [agentId, setAgentId] = useState<number | null>(null);
  const [checking, setChecking] = useState(true);
  // Only ambiguous when the outlet actually has two or more counter printers.
  const [needed, setNeeded] = useState(false);
  // "Use the default" for this session — the operator is not at a fixed counter.
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, status] = await Promise.all([fetchAgents(), fetchPrintStatus()]);
        if (cancelled) return;
        const active = list.filter((agent) => agent.is_active);
        setAgents(active);
        // One counter printer (or none) is unambiguous — routing already works,
        // so there is nothing to ask and no chip to show.
        const counterPrinters = (status.printers ?? []).filter(
          (printer) => printer.enabled && printer.station === 'counter',
        );
        const ambiguous = counterPrinters.length >= 2;
        setNeeded(ambiguous);
        if (ambiguous) {
          const resolved = await resolveTerminalAgentId(active.map((agent) => agent.id));
          if (!cancelled) setAgentId(resolved);
        }
      } catch {
        // Printing may simply not be configured; never blank the board over it.
        if (!cancelled) setAgentId(getTerminalAgentId());
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (checking || !needed) return null;

  const current = agentId ? agents.find((agent) => agent.id === agentId) : undefined;
  if (agentId && !dismissed) {
    return (
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/10 bg-white px-3 py-1 text-[11px] font-semibold text-primary/60 dark:border-white/10 dark:bg-card dark:text-white/70">
        <Printer className="h-3.5 w-3.5" />
        Bills print on this counter{current ? `: ${current.name}` : ''}
        <button
          type="button"
          className="text-primary/40 underline hover:text-primary/70"
          onClick={() => {
            setTerminalAgentId(null);
            setAgentId(null);
          }}
        >
          change
        </button>
      </div>
    );
  }

  if (dismissed) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <Printer className="h-4 w-4 shrink-0" />
      <span className="font-semibold">
        Which counter is this PC? Bills print on that counter&apos;s printer.
      </span>
      <select
        value=""
        onChange={(event) => {
          const value = event.target.value ? Number(event.target.value) : null;
          if (value) {
            setTerminalAgentId(value);
            setAgentId(value);
          }
        }}
        className="h-8 rounded-lg border border-amber-300 bg-white px-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-card dark:text-amber-200"
      >
        <option value="">Choose this counter…</option>
        {agents.map((agent) => (
          <option key={agent.id} value={agent.id}>
            {agent.name}
            {agent.is_online ? ' (online)' : ' (offline)'}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="ml-auto text-[11px] font-bold underline"
        onClick={() => setDismissed(true)}
      >
        Use the default for now
      </button>
    </div>
  );
}
