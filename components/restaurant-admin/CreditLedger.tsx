'use client';

/**
 * Credit ("pay later") ledger for the cash-drawer page.
 *
 * Answers the one question a tab exists for: **who owes how much**. The list is
 * the outlet's outstanding credit accounts; opening one shows every movement
 * (credit given per order, payments received) and records a repayment.
 *
 * A cash repayment is real notes in the till, so it is validated server-side
 * against the open drawer and counts into that shift's expected cash.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle, Banknote, CheckCircle2, ChevronDown, ChevronRight, Loader2, Search, Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  PAYMENT_METHODS, fetchCreditAccount, fetchCreditAccounts, fetchCreditSummary, formatMoney,
  recordCreditPayment, type CreditAccountDetail, type CreditAccountRow, type CreditSummary,
} from '@/lib/billing';

/** Cash, card, wallet or online — never "credit" against a credit tab. */
const REPAYMENT_METHODS = PAYMENT_METHODS.filter((option) => option.value !== 'credit');

function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">{label}</p>
      <p className={`mt-1 text-lg font-extrabold ${tone || 'text-[#513012]'}`}>{value}</p>
    </div>
  );
}

export default function CreditLedger({
  dateFrom,
  dateTo,
}: {
  dateFrom?: string;
  dateTo?: string;
}) {
  const [summary, setSummary] = useState<CreditSummary | null>(null);
  const [accounts, setAccounts] = useState<CreditAccountRow[]>([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<CreditAccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Repayment form (for the account currently open).
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payReference, setPayReference] = useState('');
  const [payNote, setPayNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [nextSummary, nextAccounts] = await Promise.all([
        fetchCreditSummary({ dateFrom, dateTo }),
        fetchCreditAccounts({ query, outstandingOnly: !query }),
      ]);
      setSummary(nextSummary);
      setAccounts(nextAccounts);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the credit ledger.');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, query]);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const toggleOpen = async (account: CreditAccountRow) => {
    if (openId === account.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(account.id);
    setDetail(null);
    setPayAmount('');
    setPayMethod('cash');
    setPayReference('');
    setPayNote('');
    setBusy(`open-${account.id}`);
    try {
      setDetail(await fetchCreditAccount(account.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open that credit account.');
    } finally {
      setBusy(null);
    }
  };

  const doPay = async (account: CreditAccountRow | CreditAccountDetail) => {
    setBusy(`pay-${account.id}`);
    setError('');
    try {
      const result = await recordCreditPayment(account.id, {
        amount: payAmount,
        payment_method: payMethod,
        reference: payReference,
        note: payNote,
      });
      flash(
        `Payment recorded for ${account.name}. Outstanding is now Rs. ${formatMoney(result.outstanding)}.`,
      );
      setPayAmount('');
      setPayReference('');
      setPayNote('');
      await load();
      if (openId === account.id) setDetail(await fetchCreditAccount(account.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the payment.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Users className="h-4 w-4 text-[#513012]" />
        <h2 className="text-sm font-bold text-[#513012]">Credit (pay later)</h2>
        <p className="text-[11px] text-gray-500">
          Orders settled on credit are money owed, not collected. Collect here when the
          customer pays — a cash repayment counts into the open shift.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" className="font-bold" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> {notice}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 p-4 text-xs text-gray-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading credit ledger…
        </div>
      ) : (
        <>
          {summary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <Stat
                label="Outstanding (owed to you)"
                value={`Rs. ${formatMoney(summary.outstanding_total)}`}
                tone={parseFloat(summary.outstanding_total) > 0 ? 'text-amber-700' : 'text-[#513012]'}
              />
              <Stat label="Customers owing" value={`${summary.debtor_count}`} />
              <Stat
                label="Credit given (window)"
                value={`Rs. ${formatMoney(summary.credit_given_total)}`}
              />
              <Stat
                label="Collected (window)"
                value={`Rs. ${formatMoney(summary.collected_total)}`}
                tone="text-emerald-700"
              />
            </div>
          )}

          <div className="rounded-2xl border border-gray-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
              <p className="text-sm font-bold text-[#513012]">Credit accounts</p>
              <label className="relative block">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name or phone"
                  className="h-8 w-56 pl-8 text-xs"
                />
              </label>
            </div>

            {accounts.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-gray-500">
                {query
                  ? 'No credit account matches that search.'
                  : 'Nobody owes anything. Credit orders are added to a customer here when they are settled.'}
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {accounts.map((account) => {
                  const outstanding = parseFloat(account.outstanding || '0');
                  const isOpen = openId === account.id;
                  return (
                    <li key={account.id}>
                      <button
                        type="button"
                        onClick={() => toggleOpen(account)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-[#513012]">
                            {account.name}
                          </span>
                          <span className="block text-[11px] text-gray-500">
                            {account.phone}
                            {account.last_activity
                              ? ` · last activity ${new Date(account.last_activity).toLocaleDateString()}`
                              : ''}
                          </span>
                        </span>
                        <span className="text-right">
                          <span
                            className={`block text-xs font-extrabold ${
                              outstanding > 0 ? 'text-amber-700' : 'text-gray-400'
                            }`}
                          >
                            Rs. {formatMoney(account.outstanding)}
                          </span>
                          <span className="block text-[10px] uppercase tracking-wide text-gray-400">
                            owed
                          </span>
                        </span>
                      </button>

                      {isOpen && (
                        <div className="space-y-3 border-t border-gray-100 bg-gray-50/60 px-4 py-3">
                          {busy === `open-${account.id}` || !detail ? (
                            <p className="flex items-center gap-2 text-[11px] text-gray-500">
                              <Loader2 className="h-3 w-3 animate-spin" /> Loading history…
                            </p>
                          ) : (
                            <>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-[11px]">
                                  <thead className="text-[10px] uppercase tracking-wide text-gray-500">
                                    <tr>
                                      <th className="py-1 pr-3 font-bold">When</th>
                                      <th className="py-1 pr-3 font-bold">Movement</th>
                                      <th className="py-1 pr-3 font-bold">Order</th>
                                      <th className="py-1 pr-3 font-bold">Method</th>
                                      <th className="py-1 pr-3 font-bold">By</th>
                                      <th className="py-1 text-right font-bold">Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {detail.entries.length === 0 ? (
                                      <tr>
                                        <td colSpan={6} className="py-2 text-gray-500">
                                          No movements yet.
                                        </td>
                                      </tr>
                                    ) : (
                                      detail.entries.map((entry) => (
                                        <tr key={entry.id}>
                                          <td className="py-1 pr-3 text-gray-600">
                                            {new Date(entry.created_on).toLocaleString()}
                                          </td>
                                          <td className="py-1 pr-3 text-gray-700">
                                            {entry.kind_label}
                                          </td>
                                          <td className="py-1 pr-3 text-gray-600">
                                            {entry.order ? `#${entry.order}` : '—'}
                                          </td>
                                          <td className="py-1 pr-3 text-gray-600">
                                            {entry.kind === 'charge'
                                              ? '—'
                                              : entry.payment_method_label || '—'}
                                          </td>
                                          <td className="py-1 pr-3 text-gray-600">
                                            {entry.recorded_by_name || '—'}
                                          </td>
                                          <td
                                            className={`py-1 text-right font-bold ${
                                              entry.kind === 'charge'
                                                ? 'text-amber-700'
                                                : 'text-emerald-700'
                                            }`}
                                          >
                                            {entry.kind === 'charge' ? '+' : '−'}
                                            {formatMoney(entry.amount)}
                                          </td>
                                        </tr>
                                      ))
                                    )}
                                  </tbody>
                                </table>
                              </div>

                              <div className="rounded-xl border border-gray-200 bg-white p-3">
                                <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#513012]">
                                  <Banknote className="h-3.5 w-3.5" /> Record a payment
                                </p>
                                <div className="mt-2 flex flex-wrap items-end gap-2">
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-semibold text-gray-700">
                                      Amount
                                    </Label>
                                    <Input
                                      type="number"
                                      min={0}
                                      step="0.01"
                                      value={payAmount}
                                      onChange={(event) => setPayAmount(event.target.value)}
                                      placeholder={formatMoney(account.outstanding)}
                                      className="h-8 w-28 text-xs"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-semibold text-gray-700">
                                      Method
                                    </Label>
                                    <div className="flex gap-1">
                                      {REPAYMENT_METHODS.map((option) => (
                                        <button
                                          key={option.value}
                                          type="button"
                                          title={option.hint}
                                          onClick={() => setPayMethod(option.value)}
                                          className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                                            payMethod === option.value
                                              ? 'bg-[#513012] text-white'
                                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                          }`}
                                        >
                                          {option.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-semibold text-gray-700">
                                      Reference (optional)
                                    </Label>
                                    <Input
                                      value={payReference}
                                      onChange={(event) => setPayReference(event.target.value)}
                                      placeholder="TXN / note"
                                      className="h-8 w-36 text-xs"
                                    />
                                  </div>
                                  <Button
                                    onClick={() => doPay(detail)}
                                    disabled={busy === `pay-${account.id}` || payAmount.trim() === ''}
                                    className="h-8 text-xs"
                                    style={{ background: '#513012' }}
                                  >
                                    {busy === `pay-${account.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : null}
                                    Save payment
                                  </Button>
                                </div>
                                {payMethod === 'cash' && (
                                  <p className="mt-2 text-[10px] text-gray-500">
                                    Cash payments need an open drawer and count into this
                                    shift&apos;s expected cash.
                                  </p>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
