'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BadgePercent, CheckCircle2, Loader2, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  fetchStaffDiscounts, setOutletDefaultDiscount, setStaffCreditAccess, setStaffDiscount,
  type DiscountPolicy, type StaffDiscountRow,
} from '@/lib/billing';

/** A cap of 0 means "may not discount at all" — worth saying out loud. */
function capLabel(row: StaffDiscountRow): string {
  if (row.max_discount_percent === null) return `Outlet default (${row.effective_max_discount_percent}%)`;
  if (parseFloat(row.effective_max_discount_percent) <= 0) return 'No discount allowed';
  return `${row.max_discount_percent}%`;
}

export default function DiscountsPage() {
  const [policy, setPolicy] = useState<DiscountPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Per-row inputs, keyed by user id, so edits survive a re-render.
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [outletDefault, setOutletDefault] = useState('');

  const load = useCallback(async () => {
    try {
      const next = await fetchStaffDiscounts();
      setPolicy(next);
      setOutletDefault(next.default_max_discount_percent);
      setDrafts({});
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load discount settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const saveDefault = async () => {
    setBusy('outlet');
    setError('');
    try {
      await setOutletDefaultDiscount(outletDefault);
      flash('Outlet discount limit saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the outlet limit.');
    } finally {
      setBusy(null);
    }
  };

  const saveRow = async (row: StaffDiscountRow) => {
    const raw = drafts[row.id];
    // An empty box means "inherit the outlet default", which is a real choice,
    // not an ignored edit.
    const value = raw === undefined ? null : raw.trim() === '' ? null : raw.trim();
    setBusy(`row-${row.id}`);
    setError('');
    try {
      await setStaffDiscount(row.id, value);
      flash(`Limit updated for ${row.name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that limit.');
    } finally {
      setBusy(null);
    }
  };

  const saveCredit = async (row: StaffDiscountRow, allowed: boolean) => {
    setBusy(`credit-${row.id}`);
    setError('');
    try {
      await setStaffCreditAccess(row.id, allowed);
      flash(`Credit (pay later) ${allowed ? 'enabled' : 'disabled'} for ${row.name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save credit access.');
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading discount settings…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-lg font-bold text-[#513012]">
          <BadgePercent className="h-5 w-5" /> Discounts
        </h1>
        <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-gray-500">
          Set how much each person may discount at the billing counter, and whether they may settle
          a bill as credit (pay later). Both are enforced on the server when the bill is settled, so
          they apply no matter which screen or device is used. A blank cap means the staff member
          follows the outlet default; credit is off for everyone except admins until you switch it on
          here.
        </p>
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

      {/* Everyone sees this: their own limit. */}
      <section className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Your limit</p>
        <p className="mt-1 text-3xl font-extrabold text-[#513012]">
          {policy?.my_max_discount_percent ?? '0'}%
        </p>
        <p className="mt-1 text-[11px] text-gray-500">
          {policy?.can_apply_discounts
            ? 'You may discount a bill up to this much. Anything above it must be approved by the owner.'
            : 'Your role does not apply discounts at the counter.'}
        </p>
      </section>

      {policy?.is_manager ? (
        <>
          <section className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-[#513012]">Outlet default</p>
            <p className="mt-0.5 text-[11px] text-gray-500">
              Used for any staff member with no personal cap. Set it to 0 to switch counter
              discounts off entirely.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700">Default max discount (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={outletDefault}
                  onChange={(event) => setOutletDefault(event.target.value)}
                  className="h-9 w-32"
                />
              </div>
             <Button
  onClick={saveDefault}
  disabled={busy === 'outlet' || outletDefault === policy.default_max_discount_percent}
  className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 disabled:hover:bg-[#513012] dark:disabled:hover:bg-[#8B5A2B]"
>
  {busy === 'outlet' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
  Save default
</Button>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-4 py-3">
              <p className="text-sm font-bold text-[#513012]">Per staff member</p>
              <p className="mt-0.5 text-[11px] text-gray-500">
                {policy.staff.length} account{policy.staff.length === 1 ? '' : 's'} at this outlet.
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              {policy.staff.map((row) => {
                const draftValue = drafts[row.id];
                const dirty = draftValue !== undefined
                  && draftValue.trim() !== (row.max_discount_percent ?? '');
                return (
                  <div key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-800">
                        {row.name}
                        {row.is_self && (
                          <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                            you
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-gray-500">
                        {row.email}
                        {row.roles.length > 0 ? ` · ${row.roles.join(', ')}` : ''}
                      </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#513012]/70 dark:text-white">
  Applies: {capLabel(row)}
</p>
                    </div>
                    {row.roles.includes('Admin') ? (
                      <span
                        className="rounded-full bg-[#f0faf4] px-2.5 py-1 text-[11px] font-bold text-[#16a34a]"
                        title="Admins may always settle on credit."
                      >
                        Credit: always on
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy === `credit-${row.id}`}
                        onClick={() => saveCredit(row, !row.can_settle_on_credit)}
                        title="Allow this account to settle a bill as credit (pay later). Off by default."
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          row.can_settle_on_credit
                            ? 'bg-[#f0faf4] text-[#16a34a]'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {busy === `credit-${row.id}`
                          ? 'Saving…'
                          : row.can_settle_on_credit
                            ? 'Credit: on'
                            : 'Credit: off'}
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={draftValue ?? (row.max_discount_percent ?? '')}
                        onChange={(event) =>
                          setDrafts((prev) => ({ ...prev, [row.id]: event.target.value }))
                        }
                        placeholder="default"
                        className="h-9 w-24"
                      />
                      <Button
                        variant="outline"
                        className="text-xs"
                        disabled={!dirty || busy === `row-${row.id}`}
                        onClick={() => saveRow(row)}
                      >
                        {busy === `row-${row.id}`
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Save className="h-3.5 w-3.5" />}
                        Save
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
          Only the owner, an admin or a branch manager can change discount limits. Your own limit is
          shown above.
        </p>
      )}
    </div>
  );
}
