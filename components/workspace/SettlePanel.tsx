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

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Banknote,
  Loader2,
  Receipt,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { canOpenAdminArea } from '@/lib/roles';
import { fetchBill, settleBill } from '@/lib/orderWorkflow';
import { getTerminalAgentId, printBillSmart, printEstimatedBillSmart } from '@/lib/printing';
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
  /** Absent when the parent keeps the panel pinned open (the billing console). */
  onClose?: () => void;
  /**
   * Called right after a successful settle. The board normally advances to the
   * next order before this panel's own notice could be read, so the confirmation
   * has to live with the parent.
   */
  onSettled?: (info: { printed: boolean }) => void;
}

const chipBase =
  'rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50';
const inputClass =
  'h-9 w-full rounded-lg border border-primary/15 bg-white px-2.5 text-sm text-primary outline-none focus:border-primary/40 dark:border-white/15 dark:bg-white/5 dark:text-white';

const round2 = (value: number) => Math.round(value * 100) / 100;
const roundUpTo5 = (value: number) => Math.ceil(value / 5) * 5;

/**
 * Remember the cashier's usual payment method. A busy till takes the same kind
 * of money all evening, and re-picking that chip for every bill is a wasted
 * click. Stored per browser; the server never sees it.
 */
const LAST_METHOD_KEY = 'printing.settle.method';

/**
 * Round tender amounts offered as one-tap chips: the exact bill, then these
 * notes above it, so the usual "guest hands over a 500" is a single click.
 */
const QUICK_TENDER_NOTES = [500, 1000, 2000];

/**
 * Payable total once a discount is applied — a client mirror of
 * `Order.calculate_total`, so the panel shows the same money the server will
 * record. VAT is charged on the full subtotal, the discount comes off the
 * VAT-inclusive amount (after VAT), and only the final payable is rounded up to
 * the next Rs. 5. That way a Rs. 50 discount always takes exactly Rs. 50 off
 * what the cashier collects.
 */
function payableTotalAfterDiscount(
  subtotal: number,
  vatRate: number,
  discount: { percent: number; amount: number },
): number {
  const vat = vatRate > 0 ? round2((subtotal * vatRate) / 100) : 0;
  const gross = subtotal + vat;
  let off = 0;
  if (discount.amount > 0) off = Math.min(discount.amount, gross);
  else if (discount.percent > 0) off = round2((gross * discount.percent) / 100);
  return roundUpTo5(gross - off);
}

export default function SettlePanel({
  orderId,
  totalPrice,
  restaurantId,
  onDone,
  onError,
  onClose,
  onSettled,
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
  // Real customer details to print on this bill. A QR guest orders as
  // "Customer", so the cashier can put the guest's actual name and number on
  // the receipt here instead. Never washes out details already on file.
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  // Split settlement is two halves. One half is typed (the amount actually
  // counted/received) and the other is derived as the remainder, so the two
  // always add up to the bill exactly. Either half may be cash — a guest can
  // pay part cash, or split entirely between card / online / wallet.
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitMethodA, setSplitMethodA] = useState('cash');
  const [splitMethodB, setSplitMethodB] = useState('card');
  // Which half the cashier types; the other shows the computed remainder.
  const [splitTyped, setSplitTyped] = useState<'A' | 'B'>('A');
  const [splitAmount, setSplitAmount] = useState('');
  const [splitRefA, setSplitRefA] = useState('');
  const [splitRefB, setSplitRefB] = useState('');
  // The order's ex-VAT subtotal + VAT rate, fetched once so the panel can show
  // the payable total *after* the entered discount. A split has to add up to the
  // discounted bill, not the pre-discount one.
  const [base, setBase] = useState<{ subtotal: number; vatRate: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  // Caret target for the cash field: a cash sale should be typeable the moment
  // the panel opens, without reaching for the mouse.
  const cashInputRef = useRef<HTMLInputElement>(null);

  const [drawer, setDrawer] = useState<DrawerCurrent | null>(null);
  const [cap, setCap] = useState<string | null>(null);
  const [canDiscount, setCanDiscount] = useState(false);
  // Credit (pay later) is admin-only by default; it appears once the server
  // says this account may use it (the Discounts page switch).
  const [canCredit, setCanCredit] = useState(false);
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
      setCanCredit(policy.can_settle_on_credit === true);
    } catch {
      setCap('0');
      setCanDiscount(false);
      // Fail closed: without a confirmed answer, credit stays hidden.
      setCanCredit(false);
    }
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  // Restore the method this browser used last — a till tends to take the same
  // method all evening — and put the caret in the cash field at once, so the
  // common cash sale is typeable without a click.
  useEffect(() => {
    let saved = 'cash';
    try {
      const stored = window.localStorage.getItem(LAST_METHOD_KEY);
      if (stored && PAYMENT_METHODS.some((option) => option.value === stored)) {
        saved = stored;
      }
    } catch {
      /* localStorage can be blocked; cash stays the default */
    }
    setMethod(saved);
    const timer =
      saved === 'cash' ? window.setTimeout(() => cashInputRef.current?.focus(), 0) : 0;
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // A stored "credit" choice survives a policy change; drop it the moment the
  // account is not allowed to use credit, so the hidden method can never be
  // left selected.
  useEffect(() => {
    if (!canCredit && method === 'credit') {
      setMethod('cash');
      try {
        window.localStorage.setItem(LAST_METHOD_KEY, 'cash');
      } catch {
        /* ignore */
      }
    }
  }, [canCredit, method]);

  // Best-effort: without the breakdown the panel falls back to the order total,
  // which is still correct whenever no discount is entered.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bill = await fetchBill(orderId);
        if (cancelled) return;
        setBase({
          subtotal: parseFloat(String(bill.subtotal ?? '0')) || 0,
          vatRate: parseFloat(String(bill.vat_rate ?? '0').replace('%', '')) || 0,
        });
      } catch {
        if (!cancelled) setBase(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const total = parseFloat(String(totalPrice ?? '0')) || 0;
  const discountValue = discount.trim() === '' ? 0 : parseFloat(discount) || 0;
  const flatValue = flatDiscount.trim() === '' ? 0 : parseFloat(flatDiscount) || 0;
  const activeDiscount = discountMode === 'percent' ? discountValue : flatValue;
  // The payable total once the entered discount is applied. A split must add up
  // to this, not the pre-discount total: the server applies the discount first,
  // then derives the non-fixed half from the discounted bill.
  const payableTotal =
    activeDiscount > 0 && base
      ? payableTotalAfterDiscount(base.subtotal, base.vatRate, {
          percent: discountMode === 'percent' ? discountValue : 0,
          amount: discountMode === 'amount' ? flatValue : 0,
        })
      : total;
  const paidValue = parseFloat(paid || '0');
  // One-tap tender amounts: the exact bill first, then the notes above it.
  const quickTenders: number[] = [];
  if (payableTotal > 0) {
    for (const amount of [payableTotal, ...QUICK_TENDER_NOTES]) {
      if (amount >= payableTotal && !quickTenders.includes(amount)) quickTenders.push(amount);
    }
  }
  const change =
    paid.trim() !== '' && paidValue > payableTotal ? paidValue - payableTotal : 0;

  // Full amount is exactly accounted for once split is on, so the cash-tender
  // rules ("must cover the bill", change) do not apply there. The typed half is
  // taken as-is and the other half is the remainder of the bill.
  const splitTypedValue = splitAmount.trim() === '' ? 0 : parseFloat(splitAmount) || 0;
  const splitOtherValue = Math.max(payableTotal - splitTypedValue, 0);
  const splitAmountA = splitTyped === 'A' ? splitTypedValue : splitOtherValue;
  const splitAmountB = splitTyped === 'B' ? splitTypedValue : splitOtherValue;
  const splitAmountEntered = splitAmount.trim() !== '';
  const splitMethodALabel =
    PAYMENT_METHODS.find((option) => option.value === splitMethodA)?.label ?? splitMethodA;
  const splitMethodBLabel =
    PAYMENT_METHODS.find((option) => option.value === splitMethodB)?.label ?? splitMethodB;
  const splitInvalid =
    splitOpen &&
    (splitMethodA === '' ||
      splitMethodB === '' ||
      splitMethodA === splitMethodB ||
      splitTypedValue <= 0 ||
      splitTypedValue >= payableTotal);
  // Cash on *either* half of the split needs the drawer open.
  const usesCash = splitOpen
    ? splitMethodA === 'cash' || splitMethodB === 'cash'
    : method === 'cash';
  // Cash cannot be short of the bill: there is no "change" to give back and the
  // order would be recorded as paid for less than it cost. The server refuses a
  // short tender too (see `_settle_bill`), but the counter must never get that
  // far — hence the button is disabled and the input says by how much.
  const cashShort =
    !splitOpen && method === 'cash' && paid.trim() !== '' && paidValue < payableTotal;

  const capValue = cap === null ? null : parseFloat(cap) || 0;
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

  /**
   * Turn the split on/off.
   *
   * Opening a split resets it to the most common shape (part cash, rest by
   * card) and puts the typed half on cash — the amount a cashier actually
   * counts. Credit cannot be half-settled (there is no partial tab), so it is
   * never offered inside a split.
   */
  const toggleSplit = () => {
    const next = !splitOpen;
    setSplitOpen(next);
    if (next) {
      setSplitMethodA('cash');
      setSplitMethodB('card');
      setSplitTyped('A');
      if (method === 'credit') setMethod('card');
    }
  };

  /**
   * Choose the method for one half of a split. Picking the method already on the
   * other half swaps them, so a duplicate can never be set and the cashier does
   * not have to clear the other side first.
   */
  const chooseSplitMethod = (side: 'A' | 'B', value: string) => {
    if (side === 'A') {
      if (value === splitMethodB) setSplitMethodB(splitMethodA);
      setSplitMethodA(value);
    } else {
      if (value === splitMethodA) setSplitMethodA(splitMethodB);
      setSplitMethodB(value);
    }
  };

  /** Remember the chosen method for the next bill in this browser. */
  const chooseMethod = (value: string) => {
    setMethod(value);
    try {
      window.localStorage.setItem(LAST_METHOD_KEY, value);
    } catch {
      /* ignore */
    }
  };

  const doSettle = async (withPrint: boolean) => {
    if (splitInvalid) {
      onError(
        'Pick two different methods and enter the half you are typing — above zero and below the bill total.',
      );
      return;
    }
    if (overCap) {
      onError(`Your discount limit is ${cap}%.`);
      return;
    }
    if (cashShort) {
      onError(`Cash tendered must cover the bill of Rs. ${formatMoney(payableTotal)}.`);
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
      // The half the cashier typed is the money they actually counted, so it is
      // the FIXED side of the split (`split_payment_amount`) and the other half
      // is derived from the bill. Sending it the other way round let a discount
      // quietly shrink the counted half instead of the derived one.
      const splitTypedMethod = splitTyped === 'A' ? splitMethodA : splitMethodB;
      const splitOtherMethod = splitTyped === 'A' ? splitMethodB : splitMethodA;
      const splitTypedReference = splitTyped === 'A' ? splitRefA : splitRefB;
      const splitOtherReference = splitTyped === 'A' ? splitRefB : splitRefA;
      const options = {
        payment_method: (splitOpen ? splitOtherMethod : method) as
          | 'cash'
          | 'online'
          | 'wallet'
          | 'card'
          | 'credit',
        // A split derives the first amount from the bill, so a cash tender is
        // only sent for an ordinary single-method settlement.
        paid_amount:
          !splitOpen && method === 'cash' && paid.trim() !== '' ? paidValue : undefined,
        // One reference per non-cash half; a cash half has nothing to reference.
        payment_reference:
          (splitOpen
            ? splitOtherMethod !== 'cash'
              ? splitOtherReference.trim()
              : ''
            : reference.trim()) || undefined,
        split_payment_method: splitOpen
          ? (splitTypedMethod as 'cash' | 'online' | 'wallet' | 'card')
          : undefined,
        split_payment_amount: splitOpen && splitTypedValue > 0 ? splitTypedValue : undefined,
        split_payment_reference:
          splitOpen && splitTypedMethod !== 'cash'
            ? splitTypedReference.trim() || undefined
            : undefined,
        discount_percent:
          discountMode === 'percent' && discountValue > 0 ? discountValue : undefined,
        discount_amount: discountMode === 'amount' && flatValue > 0 ? flatValue : undefined,
        discount_reason: activeDiscount > 0 ? reason.trim() : undefined,
        customer_name: customerName.trim() || undefined,
        customer_phone: customerPhone.trim() || undefined,
        // Exactly one of the two identifies the tab; the server creates the
        // account on first use when only a name + phone are supplied.
        credit_account: method === 'credit' && creditPicked ? creditPicked.id : undefined,
        credit_customer_name:
          method === 'credit' && !creditPicked ? creditName.trim() : undefined,
        credit_customer_phone:
          method === 'credit' && !creditPicked ? creditPhone.trim() : undefined,
        // Which counter this PC is, so an automatic bill copy prints at the
        // counter that actually took the payment (see Printers → This counter PC).
        terminal_agent: getTerminalAgentId() ?? undefined,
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
      // Tell the parent too: the board swaps to the next order immediately, so a
      // notice kept only in this panel would never be seen.
      onSettled?.({ printed: withPrint });
      await onDone();
      onClose?.();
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
    <div
      className="@container space-y-3 rounded-xl border border-primary/15 bg-primary/[0.02] p-3"
      onKeyDown={(event) => {
        // Esc closes and Enter settles & prints — the two keys a cashier reaches
        // for. A focused button keeps its own Enter, so nothing fires twice.
        if (event.key === 'Escape') {
          if (!onClose) return;
          event.preventDefault();
          onClose();
          return;
        }
        if (event.key !== 'Enter' || event.shiftKey) return;
        const target = event.target as HTMLElement | null;
        if (target && target.tagName === 'BUTTON') return;
        if (busy !== null) return;
        event.preventDefault();
        void doSettle(true);
      }}
    >
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-primary/60" />
        <p className="text-xs font-bold text-primary">Settle this order</p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="ml-auto text-[11px] font-bold text-primary/50 hover:text-primary"
          >
            Close
          </button>
        )}
      </div>

      {/* Live amount due — the figure the cashier reads out. It moves the moment
          a discount is typed, so nobody has to work out the new total by hand. */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-primary/10 bg-white px-3 py-2 dark:border-white/10 dark:bg-card">
        <span className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
          Amount due
        </span>
        <span className="flex items-baseline gap-2">
          {activeDiscount > 0 && (
            <span className="text-[11px] text-primary/40 line-through">
              Rs. {formatMoney(total)}
            </span>
          )}
          <span className="text-lg font-extrabold text-primary">
            Rs. {formatMoney(payableTotal)}
          </span>
        </span>
      </div>

      {/* Two columns once the panel itself is wide enough, so the whole settle
          fits without scrolling in a full-width row — and it stays one column in
          the narrow order-card columns on the boards. Container-based, not
          viewport-based, so a big monitor with a small card still stacks. */}
      <div className="grid gap-3 @lg:grid-cols-2 @lg:items-start">
      <div className="space-y-3">
      {/* Payment: one method, or a two-method split. A split is a self-contained
          block with both method pickers, so the single-method chips are hidden
          while it is open rather than sitting above it and looking like a
          leftover choice. */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
            Payment
          </span>
          <div className="ml-auto flex gap-1">
            <button
              type="button"
              onClick={() => {
                if (splitOpen) toggleSplit();
              }}
              className={`${chipBase} ${
                !splitOpen
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
              }`}
            >
              Single method
            </button>
            <button
              type="button"
              onClick={() => {
                if (!splitOpen) toggleSplit();
              }}
              title="Two methods on one bill — part cash, or split between card / online / wallet"
              className={`${chipBase} ${
                splitOpen
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
              }`}
            >
              Split payment
            </button>
          </div>
        </div>

        {!splitOpen && (
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_METHODS.filter(
              (option) => canCredit || option.value !== 'credit',
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                title={option.hint}
                onClick={() => chooseMethod(option.value)}
                className={`${chipBase} ${
                  method === option.value
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {splitOpen && (
        <div className="space-y-2.5 rounded-lg border border-primary/15 bg-white p-2.5 dark:border-white/15 dark:bg-card">
          <p className="text-[11px] font-semibold text-primary/70">
            Split this bill in two. Type one half — the other is worked out as the
            remainder, so the two always add up to the bill and there is no change
            to give.
          </p>

          {(['A', 'B'] as const).map((side) => {
            const sideMethod = side === 'A' ? splitMethodA : splitMethodB;
            const sideLabel = side === 'A' ? splitMethodALabel : splitMethodBLabel;
            const sideAmount = side === 'A' ? splitAmountA : splitAmountB;
            const typed = splitTyped === side;
            return (
              <div
                key={side}
                className={`space-y-1.5 rounded-lg border p-2 ${
                  typed ? 'border-primary/30 bg-primary/[0.03]' : 'border-primary/10 dark:border-white/10'
                }`}
              >
                <span className="text-[11px] font-bold text-primary/70">
                  {side === 'A' ? 'Guest pays' : 'Remaining by'}
                  <span className="ml-1 font-normal text-primary/40">
                    {typed ? '— you type' : '— auto'}
                  </span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.filter((option) => option.value !== 'credit').map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      title={option.hint}
                      onClick={() => chooseSplitMethod(side, option.value)}
                      className={`${chipBase} ${
                        sideMethod === option.value
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {typed ? (
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-primary/60">
                      {sideLabel} amount (Rs.)
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={splitAmount}
                      onChange={(event) => setSplitAmount(event.target.value)}
                      placeholder="e.g. 150"
                      className={`${inputClass} ${
                        splitInvalid && splitAmountEntered ? 'border-rose-400' : ''
                      }`}
                    />
                  </label>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-primary/60">
                      {sideLabel} amount (Rs.)
                    </span>
                    <p className="flex h-9 items-center rounded-lg bg-primary/[0.04] px-2.5 text-sm font-bold text-primary/80">
                      Rs. {formatMoney(sideAmount)}
                    </p>
                  </div>
                )}

                {sideMethod !== 'cash' && (
                  <input
                    value={side === 'A' ? splitRefA : splitRefB}
                    onChange={(event) =>
                      side === 'A'
                        ? setSplitRefA(event.target.value)
                        : setSplitRefB(event.target.value)
                    }
                    placeholder="Reference for this half (e.g. TXN-4821)"
                    className={inputClass}
                  />
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const next = splitTyped === 'A' ? 'B' : 'A';
                // Carry the other half's current amount into the input so the
                // split is preserved — moving the input must not move the money.
                if (splitAmountEntered) {
                  const nextAmount = next === 'A' ? splitAmountA : splitAmountB;
                  setSplitAmount(String(Math.round(nextAmount * 100) / 100));
                }
                setSplitTyped(next);
              }}
              className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/10 dark:border-white/15 dark:bg-card dark:text-white/70 dark:hover:bg-white/10`}
            >
              <ArrowLeftRight className="mr-1 inline h-3.5 w-3.5" />
              Type the other half
            </button>
            <p className="text-[11px] font-semibold text-primary/70">
              {splitMethodALabel} Rs. {formatMoney(splitAmountA)} + {splitMethodBLabel} Rs.{' '}
              {formatMoney(splitAmountB)} = Rs. {formatMoney(payableTotal)}
            </p>
          </div>

          {splitInvalid && splitAmountEntered && (
            <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
              {splitTypedValue <= 0
                ? `Enter the amount for the ${
                    splitTyped === 'A' ? splitMethodALabel : splitMethodBLabel
                  } half.`
                : `Enter an amount above zero and below the bill of Rs. ${formatMoney(payableTotal)}.`}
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
              ref={cashInputRef}
              min={payableTotal}
              step="0.01"
              value={paid}
              onChange={(event) => setPaid(event.target.value)}
              placeholder={formatMoney(payableTotal)}
              aria-invalid={cashShort || undefined}
              className={`${inputClass} ${cashShort ? 'border-rose-400' : ''}`}
            />
            {cashShort && (
              <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                Short by Rs. {formatMoney(payableTotal - paidValue)} — cash must
                cover the bill of Rs. {formatMoney(payableTotal)}.
              </p>
            )}
          </label>
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-primary/60">Change to return</span>
            <p className="flex h-9 items-center rounded-lg bg-white px-2.5 text-sm font-bold text-emerald-700 dark:bg-card dark:text-emerald-400">
              Rs. {formatMoney(change)}
            </p>
          </div>
        </div>
      )}

      {/* One-tap tender amounts, so a cash sale is a click, not a type. */}
      {method === 'cash' && !splitOpen && quickTenders.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-primary/50">Tendered</span>
          {quickTenders.map((amount, index) => (
            <button
              key={amount}
              type="button"
              onClick={() => setPaid(String(amount))}
              className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/10 dark:border-white/15 dark:bg-card dark:text-white/70 dark:hover:bg-white/10 ${
                paidValue === amount ? 'border-primary/40 text-primary' : ''
              }`}
            >
              {index === 0 ? `Exact ${formatMoney(amount)}` : formatMoney(amount)}
            </button>
          ))}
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

      {/* Credit (pay later) — whose tab is this order going on? Only reachable
          when the account is allowed to use it. */}
      {canCredit && method === 'credit' && (
        <div className="space-y-2 rounded-lg border border-amber-300/70 bg-amber-50/60 p-2.5 dark:border-amber-500/40 dark:bg-amber-500/10">
          <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
            Pay later — Rs. {formatMoney(payableTotal)} is added to a customer&apos;s credit
            account. No money is collected now and the slip does not enter the drawer.
          </p>
          <p className="text-[10px] text-amber-800 dark:text-amber-300">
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
            <div className="rounded-lg bg-white p-2.5 dark:bg-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-primary">{creditPicked.name}</p>
                  <p className="text-[11px] text-primary/60">{creditPicked.phone}</p>
                  <p className="mt-1 text-[11px] text-primary/70">
                    Owes now Rs. {formatMoney(creditPicked.outstanding)} → after this order{' '}
                    <strong>
                      Rs. {formatMoney(parseFloat(creditPicked.outstanding || '0') + payableTotal)}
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
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{creditError}</p>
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
                        className="w-full rounded-lg bg-white px-2.5 py-1.5 text-left transition hover:bg-primary/10 dark:bg-card dark:hover:bg-white/10"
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
                <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                  Enter at least 7 digits so this tab can be traced back to them.
                </p>
              )}
              {creditBlocked && creditPhoneDigits.length === 0 && creditName.trim() === '' && (
                <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                  Pick a customer or fill in the name and phone to settle on credit.
                </p>
              )}
            </>
          )}
        </div>
      )}

      </div>

      <div className="space-y-3">
      {/* Customer details for the printed bill. Optional: the QR guest orders
          as "Customer", and the counter can add the guest's real name and
          number so the receipt carries them. */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wide text-primary/50">
          Customer on the bill
          <span className="ml-1 font-normal normal-case tracking-normal text-primary/40">
            (optional)
          </span>
        </span>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="Customer name"
            className={inputClass}
          />
          <input
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            placeholder="Phone number"
            inputMode="tel"
            className={inputClass}
          />
        </div>
      </div>

      {/* Cash drawer state */}
      {usesCash && (
        <div className="rounded-lg border border-primary/10 bg-white p-2.5 dark:border-white/10 dark:bg-card">
          {drawer?.session ? (
            <p className="text-[11px] text-primary/70">
              Drawer opened {new Date(drawer.session.opened_at).toLocaleTimeString()} by{' '}
              {drawer.session.opened_by_name || 'staff'} · expected now Rs.{' '}
              <strong>{formatMoney(drawer.session.live_expected_cash)}</strong>
            </p>
          ) : (
            <div className="space-y-2">
              <p className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                No drawer is open. Cash cannot be recorded until a shift is started.
              </p>
              {!showOpenDrawer ? (
                <button
                  type="button"
                  onClick={() => setShowOpenDrawer(true)}
                  className={`${chipBase} bg-primary text-primary-foreground hover:bg-primary/90`}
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
                    className={`${chipBase} mb-0.5 bg-primary text-primary-foreground hover:bg-primary/90`}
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
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-primary/5 text-primary/70 hover:bg-primary/15'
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
              <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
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
      </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={
            busy !== null || overCap || cashNeedsDrawer || creditBlocked || cashShort || splitInvalid
          }
          onClick={() => doSettle(true)}
          className={`${chipBase} bg-primary text-primary-foreground hover:bg-primary/90`}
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
          className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/10 dark:border-white/15 dark:bg-card dark:text-white/70 dark:hover:bg-white/10`}
        >
          {busy === 'settle' ? 'Saving…' : 'Settle without printing'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={doPrintEstimate}
          title="Print the current figure for the guest — does not settle the order"
          className={`${chipBase} border border-primary/15 bg-white text-primary/70 hover:bg-primary/10 dark:border-white/15 dark:bg-card dark:text-white/70 dark:hover:bg-white/10`}
        >
          {busy === 'estimate' ? 'Preparing…' : 'Print estimated bill'}
        </button>
        {notice && <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{notice}</p>}
      </div>
    </div>
  );
}
