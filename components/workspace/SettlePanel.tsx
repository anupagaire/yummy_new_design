'use client';

/**
 * Settlement panel for the billing counter.
 *
 * This is where the money decisions happen, so it collects all three in one
 * place and in the right order:
 *
 * 1. **Discount** — capped per account by the outlet (shown live, so nobody
 *    discovers the limit by being refused),
 * 2. **Payment method** — cash vs online/card/wallet/credit; cash needs an open
 *    drawer or the shift could not be reconciled, and credit (pay later) needs
 *    the customer whose tab the total goes on,
 * 3. **Print** — the bill copy, then settle (or settle without printing).
 *
 * Opening the drawer is offered inline: a cashier should not have to leave the
 * order to start a shift.
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Banknote, Loader2, Receipt, Search, ShieldAlert, UserPlus } from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { canOpenAdminArea } from '@/lib/roles';
import { fetchBill, settleBill } from '@/lib/orderWorkflow';
import { printBillSmart, printEstimatedBillSmart } from '@/lib/printing';
import {
  PAYMENT_METHODS,
  fetchCreditAccounts,
  fetchDrawerCurrent,
  fetchStaffDiscounts,
  formatMoney,
  openDrawer,
  type CreditAccountRow,
  type DrawerCurrent,
} from '@/lib/billing';

interface SettlePanelProps {
  orderId: number;
  /** Order total, used only for the client-side change preview. */
  totalPrice?: number | string;
  /**
   * Outlet the order belongs to. Accounts without an outlet of their own (a
   * super admin) have nothing for the server to scope the tab search to, so it
   * must be named explicitly — otherwise the lookup 403s and no customer is
   * ever found.
   */
  restaurantId?: number;
  onDone: () => void | Promise<void>;
  onError: (message: string) => void;
  onClose: () => void;
}

const chipBase =
  'rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50';
const inputClass =
  'h-9 w-full rounded-lg border border-primary/15 bg-white px-2.5 text-sm text-primary outline-none focus:border-primary/40';

export default function SettlePanel({
  orderId,
  totalPrice,
  restaurantId,
  onDone,
  onError,
  onClose,
}: SettlePanelProps) {
  const { currentUser } = useAuth();
  const [method, setMethod] = useState('cash');
  const [paid, setPaid] = useState('');
  const [reference, setReference] = useState('');
  const [discount, setDiscount] = useState('');
  // Discount can be entered either as a percentage or a flat Rs. amount; the
  // two are mutually exclusive (the server rejects both at once).
  const [discountMode, setDiscountMode] = useState<'percent' | 'amount'>('percent');
  const [flatDiscount, setFlatDiscount] = useState('');
  const [reason, setReason] = useState('');
  // Split settlement: the guest pays part by the primary method and part by a
  // second one (typically part online, part cash). Only the second amount is
  // entered; the primary portion is the bill remainder, computed server-side.
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitMethod, setSplitMethod] = useState('online');
  const [splitAmount, setSplitAmount] = useState('');
  const [splitReference, setSplitReference] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const [drawer, setDrawer] = useState<DrawerCurrent | null>(null);
  const [cap, setCap] = useState<string | null>(null);
  const [canDiscount, setCanDiscount] = useState(false);
  const [openingFloat, setOpeningFloat] = useState('');
  const [showOpenDrawer, setShowOpenDrawer] = useState(false);

  // Credit (pay later): the slip closes now and the money is collected later, so
  // the panel must record *whose* tab it goes on — an unattributed credit sale
  // is money nobody can ever chase.
  const [creditQuery, setCreditQuery] = useState('');
  const [creditResults, setCreditResults] = useState<CreditAccountRow[]>([]);
  const [creditSearching, setCreditSearching] = useState(false);
  // A failed search must not masquerade as "no such customer": the endpoint is
  // gated by role, so a 403 here reads as "find by phone is broken" unless the
  // reason is shown.
  const [creditError, setCreditError] = useState('');
  const [creditPicked, setCreditPicked] = useState<CreditAccountRow | null>(null);
  const [creditName, setCreditName] = useState('');
  const [creditPhone, setCreditPhone] = useState('');

  const loadContext = useCallback(async () => {
    // Both calls are best-effort: a role that cannot see the drawer still gets
    // to settle by card, so a failure here must not block the panel.
    try {
      const current = await fetchDrawerCurrent();
      setDrawer(current);
      setOpeningFloat(current.suggested_opening_float ?? '0');
    } catch {
      setDrawer(null);
    }
    try {
      const policy = await fetchStaffDiscounts();
      setCap(policy.my_max_discount_percent);
      setCanDiscount(policy.can_apply_discounts);
    } catch {
      setCap('0');
      setCanDiscount(false);
    }
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const total = parseFloat(String(totalPrice ?? '0')) || 0;
  const paidValue = parseFloat(paid || '0');
  const change = paid.trim() !== '' && paidValue > total ? paidValue - total : 0;

  // Full amount is exactly accounted for once split is on, so the cash-tender
  // rules ("must cover the bill", change) do not apply there.
  const splitValue = splitAmount.trim() === '' ? 0 : parseFloat(splitAmount) || 0;
  const splitRemaining = Math.max(total - splitValue, 0);
  const splitInvalid =
    splitOpen &&
    (splitMethod === '' || splitMethod === method || splitValue <= 0 || splitValue >= total);
  const primaryLabel = PAYMENT_METHODS.find((option) => option.value === method)?.label ?? method;
  const splitSecondLabel =
    PAYMENT_METHODS.find((option) => option.value === splitMethod)?.label ?? splitMethod;
  // Cash on *either* side of the split needs the drawer open.
  const usesCash = method === 'cash' || (splitOpen && splitMethod === 'cash');
  // Cash cannot be short of the bill: there is no "change" to give back and the
  // order would be recorded as paid for less than it cost. The server refuses a
  // short tender too (see `_settle_bill`), but the counter must never get that
  // far — hence the button is disabled and the input says by how much.
  const cashShort = !splitOpen && method === 'cash' && paid.trim() !== '' && paidValue < total;

  const capValue = cap === null ? null : parseFloat(cap) || 0;
  const discountValue = discount.trim() === '' ? 0 : parseFloat(discount) || 0;
  const flatValue = flatDiscount.trim() === '' ? 0 : parseFloat(flatDiscount) || 0;
  const activeDiscount = discountMode === 'percent' ? discountValue : flatValue;
  // Only the percentage has a client-side cap preview; a flat Rs. amount is
  // checked against the same limit server-side (cap % converted to money), so
  // an over-limit amount is refused with a clear message rather than guessed at
  // here from a total that still includes VAT.
  const overCap = discountMode === 'percent' && capValue !== null && discountValue > capValue;
  const cashNeedsDrawer = usesCash && !drawer?.session;

  const creditPhoneDigits = creditPhone.replace(/\D/g, '');
  // Either an account was picked from the search, or enough of a customer was
  // typed for the server to open/reuse one by phone.
  const creditReady =
    creditPicked !== null || (creditPhoneDigits.length >= 7 && creditName.trim().length > 0);
  const creditBlocked = method === 'credit' && !creditReady;

  // Typeahead over existing tabs. Debounced: this fires while the cashier types
  // a phone number, and it must not hammer the API on every keystroke.
  useEffect(() => {
    if (method !== 'credit') return;
    const query = creditQuery.trim();
    if (creditPicked || query.length < 2) {
      setCreditResults([]);
      setCreditError('');
      return;
    }
    let cancelled = false;
    setCreditSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const rows = await fetchCreditAccounts({ query, restaurantId });
        if (!cancelled) {
          setCreditResults(rows);
          setCreditError('');
        }
      } catch (err) {
        if (!cancelled) {
          setCreditResults([]);
          setCreditError(
            err instanceof Error && err.message
              ? err.message
              : 'Could not search credit accounts.',
          );
        }
      } finally {
        if (!cancelled) setCreditSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setCreditSearching(false);
    };
  }, [method, creditQuery, creditPicked, restaurantId]);

  const doOpenDrawer = async () => {
    setBusy('drawer');
    setNotice('');
    try {
      await openDrawer(openingFloat);
      await loadContext();
      setShowOpenDrawer(false);
      setNotice('Drawer opened.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open the drawer.');
    } finally {
      setBusy(null);
    }
  };

  /** Turn the split on/off, keeping the two methods distinct. */
  const toggleSplit = () => {
    const next = !splitOpen;
    setSplitOpen(next);
    if (next) {
      // Credit cannot be half-settled (there is no partial tab), and the two
      // methods must differ, so nudge the picks off an invalid combination.
      if (method === 'credit') setMethod('cash');
      if (splitMethod === method) {
        setSplitMethod(method === 'cash' ? 'online' : 'cash');
      }
    }
  };

  const doSettle = async (withPrint: boolean) => {
    if (splitInvalid) {
      onError('Enter a split amount below the bill total and pick a second method.');
      return;
    }
    if (overCap) {
      onError(`Your discount limit is ${cap}%.`);
      return;
    }
    if (cashShort) {
      onError(`Cash tendered must cover the bill of Rs. ${formatMoney(total)}.`);
      return;
    }
    if (cashNeedsDrawer) {
      setShowOpenDrawer(true);
      onError('Open the cash drawer before taking a cash payment.');
      return;
    }
    if (creditBlocked) {
      onError(
        'Credit (pay later) needs the customer: pick an existing tab or enter a name and phone.',
      );
      return;
    }

    setBusy(withPrint ? 'print' : 'settle');
    setNotice('');
    try {
      const options = {
        payment_method: method as 'cash' | 'online' | 'wallet' | 'card' | 'credit',
        // A split derives the first amount from the bill, so a cash tender is
        // only sent for an ordinary single-method settlement.
        paid_amount:
          !splitOpen && method === 'cash' && paid.trim() !== '' ? paidValue : undefined,
        payment_reference: reference.trim() || undefined,
        split_payment_method: splitOpen
          ? (splitMethod as 'cash' | 'online' | 'wallet' | 'card')
          : undefined,
        split_payment_amount: splitOpen && splitValue > 0 ? splitValue : undefined,
        split_payment_reference:
          splitOpen && splitMethod !== 'cash' ? splitReference.trim() || undefined : undefined,
        discount_percent:
          discountMode === 'percent' && discountValue > 0 ? discountValue : undefined,
        discount_amount: discountMode === 'amount' && flatValue > 0 ? flatValue : undefined,
        discount_reason: activeDiscount > 0 ? reason.trim() : undefined,
        // Exactly one of the two identifies the tab; the server creates the
        // account on first use when only a name + phone are supplied.
        credit_account: method === 'credit' && creditPicked ? creditPicked.id : undefined,
        credit_customer_name:
          method === 'credit' && !creditPicked ? creditName.trim() : undefined,
        credit_customer_phone:
          method === 'credit' && !creditPicked ? creditPhone.trim() : undefined,
      };

      // Settle first, then render: the discount and payment method only appear
      // on the bill payload after the settle has been recorded, so re-fetch the
      // bill rather than reusing a pre-settle snapshot.
      await settleBill(orderId, options);
      if (withPrint) {
        const bill = await fetchBill(orderId);
        await printBillSmart(orderId, bill);
      }

      setNotice(withPrint ? 'Bill settled and printed.' : 'Order settled.');
      await onDone();
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not settle the order.');
    } finally {
      setBusy(null);
    }
  };

  const doPrintEstimate = async () => {
    setBusy('estimate');
    setNotice('');
    try {
      const bill = await fetchBill(orderId);
      const how = await printEstimatedBillSmart(orderId, bill);
      setNotice(
        how === 'printer'
          ? 'Estimated bill sent to the counter printer.'
          : 'Estimated bill opened in the print dialog.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not print the estimated bill.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-primary/15 bg-primary/[0.02] p-3">
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-primary/60" />
        <p className="text-xs font-bold text-primary">Settle this order</p>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-[11px] font-bold text-primary/50 hover:text-primary"
        >
          Close
        </button>
      </div>

      {/* Payment method */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
          Payment method
        </p>
        <div className="flex flex-wrap gap-1.5">
          {PAYMENT_METHODS.filter((option) => !splitOpen || option.value !== 'credit').map(
            (option) => (
            <button
              key={option.value}
              type="button"
              title={option.hint}
              onClick={() => setMethod(option.value)}
              className={`${chipBase} ${
                method === option.value
                  ? 'bg-primary text-white'
                  : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
              }`}
            >
              {option.label}
            </button>
            ),
          )}
        </div>
        <button
          type="button"
          onClick={toggleSplit}
          title="The guest pays part by one method and the rest by another — e.g. part online, part cash"
          className={`${chipBase} ${
            splitOpen ? 'bg-primary text-white' : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
          }`}
        >
          {splitOpen ? 'Remove split payment' : 'Split payment (part cash / part online)'}
        </button>
      </div>

      {splitOpen && (
        <div className="space-y-2 rounded-lg border border-primary/15 bg-white p-2.5">
          <p className="text-[11px] font-semibold text-primary/70">
            {primaryLabel} pays Rs. {formatMoney(splitRemaining)} and {splitSecondLabel} pays
            the rest. A split is exact money — there is no change.
          </p>
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">Second method</span>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.filter(
                (option) => option.value !== 'credit' && option.value !== method,
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSplitMethod(option.value)}
                  className={`${chipBase} ${
                    splitMethod === option.value
                      ? 'bg-primary text-white'
                      : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-primary/60">
                Amount paid by {splitSecondLabel} (Rs.)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={splitAmount}
                onChange={(event) => setSplitAmount(event.target.value)}
                placeholder="e.g. 200"
                className={`${inputClass} ${splitInvalid ? 'border-rose-400' : ''}`}
              />
            </label>
            {splitMethod !== 'cash' && (
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-primary/60">
                  {splitSecondLabel} reference
                </span>
                <input
                  value={splitReference}
                  onChange={(event) => setSplitReference(event.target.value)}
                  placeholder="e.g. TXN-4821"
                  className={inputClass}
                />
              </label>
            )}
          </div>
          {splitValue > 0 && (
            <p className="text-[11px] text-primary/60">
              {primaryLabel}: Rs. {formatMoney(splitRemaining)} · {splitSecondLabel}: Rs.{' '}
              {formatMoney(splitValue)}
            </p>
          )}
          {splitInvalid && splitValue > 0 && (
            <p className="text-[10px] font-semibold text-rose-600">
              Enter a second amount above zero and below the bill of Rs. {formatMoney(total)}.
            </p>
          )}
        </div>
      )}

      {method === 'cash' && !splitOpen && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">Cash tendered</span>
            <input
              type="number"
              inputMode="decimal"
              // The bill is the floor — this is the same rule the server
              // enforces, offered to the cashier before they press Settle.
              min={total}
              step="0.01"
              value={paid}
              onChange={(event) => setPaid(event.target.value)}
              placeholder={formatMoney(total)}
              aria-invalid={cashShort || undefined}
              className={`${inputClass} ${cashShort ? 'border-rose-400' : ''}`}
            />
            {cashShort && (
              <p className="text-[10px] font-semibold text-rose-600">
                Short by Rs. {formatMoney(total - paidValue)} — cash must cover the
                bill of Rs. {formatMoney(total)}.
              </p>
            )}
          </label>
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">Change to return</span>
            <p className="flex h-9 items-center rounded-lg bg-white px-2.5 text-sm font-bold text-emerald-700">
              Rs. {formatMoney(change)}
            </p>
          </div>
        </div>
      )}

      {(method === 'online' || method === 'card' || method === 'wallet') && (
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-primary/60">
            Reference (transaction id)
          </span>
          <input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. TXN-4821"
            className={inputClass}
          />
        </label>
      )}

      {/* Credit (pay later) — whose tab is this order going on? */}
      {method === 'credit' && (
        <div className="space-y-2 rounded-lg border border-amber-300/70 bg-amber-50/60 p-2.5">
          <p className="text-[11px] font-semibold text-amber-900">
            Pay later — Rs. {formatMoney(total)} is added to a customer&apos;s credit
            account. No money is collected now and the slip does not enter the drawer.
          </p>
          <p className="text-[10px] text-amber-800">
            {/* The ledger is an admin page; a covering counter or a staff member
                would only be bounced out of /restaurant-admin by the middleware,
                so they get the instruction without a dead link. */}
            {canOpenAdminArea(currentUser?.role) ? (
              <>
                Collect it later in{' '}
                <Link href="/restaurant-admin/credit" className="font-bold underline">
                  Credit / Pay later
                </Link>
                , including this customer&apos;s outstanding total.
              </>
            ) : (
              <>
                Collect it later in the Credit / Pay later ledger, including this
                customer&apos;s outstanding total.
              </>
            )}
          </p>

          {creditPicked ? (
            <div className="rounded-lg bg-white p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-primary">{creditPicked.name}</p>
                  <p className="text-[11px] text-primary/60">{creditPicked.phone}</p>
                  <p className="mt-1 text-[11px] text-primary/70">
                    Owes now Rs. {formatMoney(creditPicked.outstanding)} → after this order{' '}
                    <strong>
                      Rs. {formatMoney(parseFloat(creditPicked.outstanding || '0') + total)}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreditPicked(null)}
                  className="text-[11px] font-bold text-primary/50 hover:text-primary"
                >
                  Change
                </button>
              </div>
            </div>
          ) : (
            <>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-primary/60">
                  Find an existing customer (name or phone)
                </span>
                <span className="relative block">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-primary/40" />
                  <input
                    value={creditQuery}
                    onChange={(event) => setCreditQuery(event.target.value)}
                    placeholder="e.g. 9812345678 or Ram"
                    className={`${inputClass} pl-8`}
                  />
                </span>
              </label>

              {creditSearching ? (
                <p className="flex items-center gap-1.5 text-[11px] text-primary/50">
                  <Loader2 className="h-3 w-3 animate-spin" /> Searching…
                </p>
              ) : creditError ? (
                <p className="text-[11px] font-semibold text-rose-600">{creditError}</p>
              ) : creditResults.length > 0 ? (
                <ul className="max-h-40 space-y-1 overflow-y-auto">
                  {creditResults.map((account) => (
                    <li key={account.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setCreditPicked(account);
                          setCreditResults([]);
                        }}
                        className="w-full rounded-lg bg-white px-2.5 py-1.5 text-left transition hover:bg-primary/5"
                      >
                        <span className="block text-xs font-bold text-primary">
                          {account.name}
                        </span>
                        <span className="block text-[11px] text-primary/60">
                          {account.phone} · owes Rs. {formatMoney(account.outstanding)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : creditQuery.trim().length >= 2 ? (
                <p className="text-[11px] text-primary/50">
                  No credit account matches — enter the details below to open one.
                </p>
              ) : null}

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-primary/60">
                    <UserPlus className="h-3 w-3" /> New customer name
                  </span>
                  <input
                    value={creditName}
                    onChange={(event) => setCreditName(event.target.value)}
                    placeholder="e.g. Ram Bahadur"
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-primary/60">
                    Phone (used to find them again)
                  </span>
                  <input
                    value={creditPhone}
                    onChange={(event) => setCreditPhone(event.target.value)}
                    placeholder="98XXXXXXXX"
                    inputMode="tel"
                    className={inputClass}
                  />
                </label>
              </div>
              {creditPhoneDigits.length > 0 && creditPhoneDigits.length < 7 && (
                <p className="text-[10px] font-semibold text-rose-600">
                  Enter at least 7 digits so this tab can be traced back to them.
                </p>
              )}
              {creditBlocked && creditPhoneDigits.length === 0 && creditName.trim() === '' && (
                <p className="text-[10px] font-semibold text-amber-800">
                  Pick a customer or fill in the name and phone to settle on credit.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Cash drawer state */}
      {usesCash && (
        <div className="rounded-lg border border-primary/10 bg-white p-2.5">
          {drawer?.session ? (
            <p className="text-[11px] text-primary/70">
              Drawer opened {new Date(drawer.session.opened_at).toLocaleTimeString()} by{' '}
              {drawer.session.opened_by_name || 'staff'} · expected now Rs.{' '}
              <strong>{formatMoney(drawer.session.live_expected_cash)}</strong>
            </p>
          ) : (
            <div className="space-y-2">
              <p className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-800">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                No drawer is open. Cash cannot be recorded until a shift is started.
              </p>
              {!showOpenDrawer ? (
                <button
                  type="button"
                  onClick={() => setShowOpenDrawer(true)}
                  className={`${chipBase} bg-primary text-white hover:bg-primary/90`}
                >
                  <Banknote className="mr-1 inline h-3.5 w-3.5" />
                  Open drawer
                </button>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-primary/60">
                      Opening cash in drawer
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={openingFloat}
                      onChange={(event) => setOpeningFloat(event.target.value)}
                      className={`${inputClass} w-36`}
                    />
                  </label>
                  {drawer?.suggested_source === 'previous_session' && (
                    <p className="pb-2 text-[10px] text-primary/50">
                      Carried forward from last shift&apos;s closing cash
                      {drawer.previous_closing_cash
                        ? ` (Rs. ${formatMoney(drawer.previous_closing_cash)})`
                        : ''}
                      .
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={busy === 'drawer'}
                    onClick={doOpenDrawer}
                    className={`${chipBase} mb-0.5 bg-primary text-white hover:bg-primary/90`}
                  >
                    {busy === 'drawer' ? 'Opening…' : 'Start shift'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Discount */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
            Discount
            {cap !== null && (
              <span className="ml-1 font-normal normal-case tracking-normal text-primary/40">
                (your limit {cap}%)
              </span>
            )}
          </span>
          <div className="ml-auto flex gap-1">
            {(['percent', 'amount'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDiscountMode(mode)}
                className={`${chipBase} ${
                  discountMode === mode
                    ? 'bg-primary text-white'
                    : 'bg-primary/5 text-primary/70 hover:bg-primary/10'
                }`}
              >
                {mode === 'percent' ? '% Percent' : 'Rs. Flat'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">
              {discountMode === 'percent' ? 'Discount %' : 'Discount amount (Rs.)'}
            </span>
            {discountMode === 'percent' ? (
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={capValue ?? 100}
                step="0.5"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                disabled={!canDiscount}
                placeholder="0"
                className={`${inputClass} ${overCap ? 'border-rose-400' : ''}`}
              />
            ) : (
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                value={flatDiscount}
                onChange={(event) => setFlatDiscount(event.target.value)}
                disabled={!canDiscount}
                placeholder="e.g. 200"
                className={inputClass}
              />
            )}
            {overCap && (
              <p className="text-[10px] font-semibold text-rose-600">
                Above your limit of {cap}%. Ask the owner to approve it.
              </p>
            )}
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">
              Reason (printed on the bill)
            </span>
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={activeDiscount <= 0}
              placeholder="e.g. Regular guest"
              className={inputClass}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={
            busy !== null || overCap || cashNeedsDrawer || creditBlocked || cashShort || splitInvalid
          }
          onClick={() => doSettle(true)}
          className={`${chipBase} bg-primary text-white hover:bg-primary/90`}
        >
          {busy === 'print' ? <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" /> : null}
          {busy === 'print' ? 'Settling…' : 'Settle & print bill'}
        </button>
        <button
          type="button"
          disabled={
            busy !== null || overCap || cashNeedsDrawer || creditBlocked || cashShort || splitInvalid
          }
          onClick={() => doSettle(false)}
          className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/5`}
        >
          {busy === 'settle' ? 'Saving…' : 'Settle without printing'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={doPrintEstimate}
          title="Print the current figure for the guest — does not settle the order"
          className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/5`}
        >
          {busy === 'estimate' ? 'Preparing…' : 'Print estimated bill'}
        </button>
        {notice && <p className="text-[11px] font-semibold text-emerald-700">{notice}</p>}
      </div>
    </div>
  );
}
