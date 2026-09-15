'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';

import { fetchOrderOperations, type OrderOperation } from '@/lib/orderWorkflow';

function timeOf(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const ACTION_TONE: Record<string, string> = {
  escalated: 'bg-rose-100 text-rose-700',
  dispatched: 'bg-sky-100 text-sky-700',
  nudged: 'bg-sky-100 text-sky-700',
  billed: 'bg-emerald-100 text-emerald-700',
  served: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-rose-100 text-rose-700',
};

/**
 * Audit trail for one order: who did what, when, and who was standing in for
 * which duty. This is what makes "the counter covered the kitchen" checkable
 * instead of folklore.
 */
export default function OrderTimeline({
  orderId,
  defaultOpen = false,
}: {
  orderId: number;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [rows, setRows] = useState<OrderOperation[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await fetchOrderOperations(orderId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the history.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (open && rows === null) load();
  }, [open, rows, load]);

  return (
    <div className="mt-2 rounded-xl border border-primary/10 bg-primary/[0.02]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wide text-primary/60"
        aria-expanded={open}
      >
        <span className="flex items-center gap-1.5">
          <History className="h-3.5 w-3.5" />
          History
        </span>
        <span className="text-primary/40">{open ? 'Hide' : 'Show'}</span>
      </button>

      {open && (
        <div className="border-t border-primary/10 px-2.5 py-2">
          {loading ? (
            <p className="text-[11px] text-primary/50">Loading…</p>
          ) : error ? (
            <p className="text-[11px] text-rose-700">{error}</p>
          ) : (rows ?? []).length === 0 ? (
            <p className="text-[11px] text-primary/50">Nothing recorded yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {(rows ?? []).map((row) => (
                <li key={row.id} className="flex items-start gap-2 text-[11px] text-primary">
                  <span className="shrink-0 font-mono text-primary/50">
                    {timeOf(row.created_on)}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 font-bold ${
                      ACTION_TONE[row.action] ?? 'bg-primary/10 text-primary/70'
                    }`}
                  >
                    {row.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">
                      {row.actor_name || row.actor_role || 'System'}
                    </span>
                    {row.covered_for && (
                      <span className="text-amber-700">
                        {' '}
                        (covering {row.covered_label || row.covered_for})
                      </span>
                    )}
                    {row.note ? <span className="text-primary/60"> — {row.note}</span> : null}
                    {typeof row.metadata?.level === 'number' && (
                      <span className="text-primary/60"> · level {row.metadata.level}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={load}
            className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-primary/40 hover:text-primary/70"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
      )}
    </div>
  );
}
