'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Banknote, CheckCircle2, Loader2, RefreshCw,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRequirePermission } from '@/hooks/usePermission';
import {
  closeDrawer, fetchCreditAccounts, fetchCreditSummary, fetchDrawerCurrent,
  fetchDrawerSessions, fetchDrawerSummary, formatMoney, openDrawer, recordCreditPayment,
  type CashDrawerSession, type CreditAccountRow, type CreditSummary, type DrawerCurrent,
  type DrawerSummary,
} from '@/lib/billing';
import CreditLedger from '@/components/restaurant-admin/CreditLedger';

/**
 * `YYYY-MM-DD` for a date in the viewer's own timezone.
 *
 * The API filters shifts by their local calendar day, so using `toISOString()`
 * here is wrong for this +05:45 outlet: a shift opened at 00:30 local would be
 * dated to the previous day and vanish from the window.
 */
function toDateOnly(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function today(): string {
  return toDateOnly(new Date());
}

function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">{label}</p>
      <p className={`mt-1 text-lg font-extrabold ${tone || 'text-[#513012]'}`}>{value}</p>
    </div>
  );
}

export default function CashDrawerPage() {
  useRequirePermission('operationsSettings');

  const [current, setCurrent] = useState<DrawerCurrent | null>(null);
  const [summary, setSummary] = useState<DrawerSummary | null>(null);
  const [sessions, setSessions] = useState<CashDrawerSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  // First paint only: point the report window at the day the open shift started,
  // so an open shift is never hidden behind an empty "today". The check runs off
  // a ref so a later date change (or a StrictMode remount) cannot clobber dates
  // the user picked themselves.
  const bootstrappedWindow = useRef(false);
  const [openingFloat, setOpeningFloat] = useState('');
  const [counted, setCounted] = useState('');
  const [closeNotes, setCloseNotes] = useState('');
  const [openNotes, setOpenNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const [nextCurrent, nextSummary, nextSessions] = await Promise.all([
        fetchDrawerCurrent(),
        fetchDrawerSummary({ dateFrom, dateTo }),
        fetchDrawerSessions({ dateFrom, dateTo }),
      ]);
      setCurrent(nextCurrent);
      setSummary(nextSummary);
      setSessions(nextSessions);
      setOpeningFloat(nextCurrent.suggested_opening_float ?? '0');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the drawer.');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!bootstrappedWindow.current) {
        try {
          const next = await fetchDrawerCurrent();
          const openedDate = next.session?.opened_at
            ? toDateOnly(new Date(next.session.opened_at))
            : null;
          if (openedDate && openedDate !== dateFrom) {
            bootstrappedWindow.current = true;
            // Setting the dates re-runs this effect, which then loads the shift.
            setDateFrom(openedDate);
            setDateTo(openedDate);
            return;
          }
        } catch {
          // Let load() surface the error in the UI.
        }
        bootstrappedWindow.current = true;
      }
      if (!cancelled) load();
    })();
    return () => {
      cancelled = true;
    };
    // dateFrom is read only for the one-time bootstrap above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const session = current?.session ?? null;

  const doOpen = async () => {
    setBusy('open');
    setError('');
    try {
      await openDrawer(openingFloat, openNotes);
      setOpenNotes('');
      flash('Drawer opened. Cash sales now count into this shift.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the drawer.');
    } finally {
      setBusy(null);
    }
  };

  const doClose = async () => {
    if (!session) return;
    setBusy('close');
    setError('');
    try {
      const closed = await closeDrawer(session.id, counted, closeNotes);
      flash(
        `Drawer closed. Expected Rs. ${formatMoney(closed.expected_cash)}, counted Rs. ${formatMoney(closed.counted_cash)}, variance Rs. ${formatMoney(closed.variance)}.`,
      );
      setCounted('');
      setCloseNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close the drawer.');
    } finally {
      setBusy(null);
    }
  };

  // Preview the variance before committing, so a cashier catches a miscount.
  const variancePreview = useMemo(() => {
    if (!session || counted.trim() === '') return null;
    const expected = parseFloat(session.live_expected_cash || '0');
    const value = parseFloat(counted || '0');
    if (!Number.isFinite(value)) return null;
    return value - expected;
  }, [session, counted]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading cash drawer…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-[#513012]">
            <Banknote className="h-5 w-5" /> Cash drawer
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-gray-500">
            Starting cash and ending cash for each shift. When you open a drawer without entering a
            starting amount, yesterday&apos;s closing counted cash is used automatically — the notes
            left in the drawer overnight are what today starts with. Cash settlements are tracked
            here; online, card and wallet payments are reported separately, and credit (pay later)
            tabs have their own section below so you can see who still owes money.
          </p>
        </div>
        <Button variant="outline" onClick={load} className="text-sm">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" className="text-xs font-bold" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}

      {/* Current shift */}
      {session ? (
        <section className="rounded-2xl border border-[#513012]/20 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Banknote className="h-4 w-4 text-[#513012]" />
            <h2 className="text-sm font-bold text-[#513012]">Shift open</h2>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              {session.status_label}
            </span>
            <span className="text-[11px] text-gray-500">
              opened {new Date(session.opened_at).toLocaleString()}
              {session.opened_by_name ? ` by ${session.opened_by_name}` : ''}
            </span>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Stat
              label="Opening cash"
              value={`Rs. ${formatMoney(session.opening_float)}`}
            />
            <Stat
              label="Cash sales"
              value={`Rs. ${formatMoney(session.cash_sales)}`}
              tone="text-emerald-700"
            />
            <Stat
              label="Expected in drawer"
              value={`Rs. ${formatMoney(session.live_expected_cash)}`}
            />
            <Stat
              label="Non-cash settled"
              value={`Rs. ${formatMoney(session.non_cash_sales)}`}
            />
          </div>

          {session.opening_float_source === 'previous_session' && (
            <p className="mt-2 text-[11px] text-gray-500">
              Opening cash was carried forward from the previous shift&apos;s closing count.
            </p>
          )}
          {session.opening_float_source === 'explicit' && (
            <p className="mt-2 text-[11px] text-gray-500">Opening cash was entered by hand.</p>
          )}

          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="text-sm font-bold text-[#513012]">Close the shift</p>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700">Cash counted in drawer</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={counted}
                  onChange={(event) => setCounted(event.target.value)}
                  className="h-9 w-36"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700">Notes (optional)</Label>
                <Input
                  value={closeNotes}
                  onChange={(event) => setCloseNotes(event.target.value)}
                  placeholder="e.g. Rs. 200 paid for gas"
                  className="h-9 w-64"
                />
              </div>
              <Button
                onClick={doClose}
                disabled={busy === 'close' || counted.trim() === ''}
                className="text-sm"
                style={{ background: '#513012' }}
              >
                {busy === 'close' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Close drawer
              </Button>
            </div>
            {variancePreview !== null && (
              <p
                className={`mt-2 text-[11px] font-semibold ${
                  Math.abs(variancePreview) < 0.01
                    ? 'text-emerald-700'
                    : variancePreview < 0
                      ? 'text-rose-700'
                      : 'text-amber-700'
                }`}
              >
                {Math.abs(variancePreview) < 0.01
                  ? 'Drawer matches — no variance.'
                  : variancePreview < 0
                    ? `Short by Rs. ${formatMoney(Math.abs(variancePreview))}.`
                    : `Over by Rs. ${formatMoney(variancePreview)}.`}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4">
          <h2 className="text-sm font-bold text-amber-900">No shift open</h2>
          <p className="mt-1 max-w-2xl text-xs text-amber-900/80 dark:text-white">
            Open a drawer before taking cash so every cash sale lands in this shift&apos;s count.
            Leave the amount as suggested to carry forward the last closing count.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Starting cash in drawer</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={openingFloat}
                onChange={(event) => setOpeningFloat(event.target.value)}
                className="h-9 w-36"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Notes (optional)</Label>
              <Input
                value={openNotes}
                onChange={(event) => setOpenNotes(event.target.value)}
                className="h-9 w-64"
              />
            </div>
           <Button
  onClick={doOpen}
  disabled={busy === 'open'}
  className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 disabled:hover:bg-[#513012] dark:disabled:hover:bg-[#8B5A2B]"
>
  {busy === 'open' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
  Open Drawer
</Button>
          </div>
          {current?.suggested_source === 'previous_session' && current.previous_closing_cash && (
            <p className="mt-2 text-[11px] font-semibold text-amber-900/80">
              Suggested from the last shift&apos;s closing cash: Rs.{' '}
              {formatMoney(current.previous_closing_cash)}.
            </p>
          )}
        </section>
      )}

      {/* Report window */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-700">From</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-40" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-700">To</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-40" />
          </div>
        </div>

        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Stat label="Settled total" value={`Rs. ${formatMoney(summary.settled_total)}`} />
            <Stat label="Cash" value={`Rs. ${formatMoney(summary.cash_total)}`} tone="text-emerald-700" />
            <Stat label="Online" value={`Rs. ${formatMoney(summary.online_total)}`} />
            <Stat label="Card" value={`Rs. ${formatMoney(summary.card_total)}`} />
            <Stat label="Wallet" value={`Rs. ${formatMoney(summary.wallet_total)}`} />
            <Stat
              label="Credit given"
              value={`Rs. ${formatMoney(summary.credit_total)}`}
              tone="text-amber-700"
            />
            <Stat
              label="Credit collected"
              value={`Rs. ${formatMoney(summary.credit_collected_total)}`}
              tone="text-emerald-700"
            />
            <Stat label="Discounts given" value={`Rs. ${formatMoney(summary.discount_total)}`} tone="text-amber-700" />
            <Stat
              label="Drawer variance"
              value={`Rs. ${formatMoney(summary.variance_total)}`}
              tone={parseFloat(summary.variance_total) < 0 ? 'text-rose-700' : 'text-[#513012]'}
            />
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-bold text-[#513012]">Shifts</p>
            <p className="mt-0.5 text-[11px] text-gray-500">
              A shift nobody closes is closed automatically at midnight. It carries no
              counted amount — an uncounted drawer is shown as auto-closed, never as balanced.
            </p>
          </div>
          {sessions.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-gray-500">
              No shifts in this window.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-2 font-bold">Opened</th>
                    <th className="px-4 py-2 font-bold">By</th>
                    <th className="px-4 py-2 font-bold">Opening</th>
                    <th className="px-4 py-2 font-bold">Cash sales</th>
                    <th className="px-4 py-2 font-bold">Expected</th>
                    <th className="px-4 py-2 font-bold">Counted</th>
                    <th className="px-4 py-2 font-bold">Variance</th>
                    <th className="px-4 py-2 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sessions.map((row) => {
                    const variance = row.variance === null ? null : parseFloat(row.variance);
                    return (
                      <tr key={row.id}>
                        <td className="px-4 py-2 text-gray-600">
                          {new Date(row.opened_at).toLocaleString()}
                        </td>
                        <td className="px-4 py-2 text-gray-600">{row.opened_by_name || '—'}</td>
                        <td className="px-4 py-2 text-gray-600">{formatMoney(row.opening_float)}</td>
                        <td className="px-4 py-2 text-gray-600">{formatMoney(row.cash_sales)}</td>
                        <td className="px-4 py-2 text-gray-600">
                          {formatMoney(row.status === 'closed' ? row.expected_cash : row.live_expected_cash)}
                        </td>
                        <td className="px-4 py-2 text-gray-600">
                          {row.counted_cash === null ? '—' : formatMoney(row.counted_cash)}
                        </td>
                        <td
                          className={`px-4 py-2 font-bold ${
                            variance === null
                              ? 'text-gray-400'
                              : Math.abs(variance) < 0.01
                                ? 'text-emerald-700'
                                : variance < 0
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {variance === null ? '—' : formatMoney(row.variance)}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              row.auto_closed
                                ? 'bg-amber-100 text-amber-800'
                                : row.status === 'open'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-gray-100 text-gray-600'
                            }`}
                            title={
                              row.auto_closed
                                ? 'Closed by the system at midnight — nobody counted this drawer.'
                                : undefined
                            }
                          >
                            {row.auto_closed ? 'Auto-closed' : row.status_label}
                          </span>
                        </td>
                      </tr>
                    );                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Credit (pay later) tabs — settled slips that were never paid, and the
          place a shift collects them. Shares the report window above. */}
      <CreditLedger dateFrom={dateFrom} dateTo={dateTo} />
    </div>
  );
}
