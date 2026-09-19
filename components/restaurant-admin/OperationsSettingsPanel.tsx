'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, Building2, CheckCircle2, ChefHat, HandPlatter, Loader2, Mail, ReceiptText,
  RefreshCw, Save, ShieldCheck, Timer,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/context/AuthContext';
import { fetchBranches, type Branch } from '@/lib/branches';
import {
  fetchOperationsSettings, updateOperationsSettings,
  type OperationsSettings, type OperationsSettingsPatch,
} from '@/lib/operations';


interface NumericField {
  key: keyof OperationsSettings;
  label: string;
  help: string;
  min: number;
  max: number;
  /** Suffix shown after the input, e.g. "min". */
  unit: string;
}

interface ToggleField {
  key: keyof OperationsSettings;
  label: string;
  help: string;
  covers?: 'kitchen' | 'waiter' | 'billing' | 'coverage';
}

const COVERAGE_TOGGLES: ToggleField[] = [
  {
    key: 'coverage_enabled',
    label: 'Let the billing counter cover absent roles',
    help: 'Off means every duty belongs strictly to its own role — orders wait until that role logs in. Turn this off to reproduce the old behaviour.',
    covers: 'coverage',
  },
  {
    key: 'kitchen_has_device',
    label: 'Kitchen has a device',
    help: 'Turn off for outlets with no kitchen screen: kitchen duty goes to the billing counter immediately, without waiting for anyone to go offline.',
    covers: 'kitchen',
  },
  {
    key: 'waiter_has_device',
    label: 'Waiters have devices',
    help: 'Turn off when serving is done on paper: a ready order is dispatched to the billing counter instead of waiting for a waiter to accept it.',
    covers: 'waiter',
  },
  {
    key: 'billing_has_device',
    label: 'Billing counter has a device',
    help: 'Turn off for cash-only outlets: billing duty goes straight to the owner/admin after the fallbacks above.',
    covers: 'billing',
  },
];

const COVERAGE_NUMBERS: NumericField[] = [
  {
    key: 'default_prep_minutes',
    label: 'Default prep time when someone else accepts',
    help: 'Applied when the billing counter or the owner accepts on the kitchen\u2019s behalf, so the guest always gets an ETA. The kitchen sets its own time when a cook accepts.',
    min: 1,
    max: 180,
    unit: 'min',
  },
];

const ESCALATION_NUMBERS: NumericField[] = [
  {
    key: 'kitchen_ack_minutes',
    label: 'Alert if a pending order is not accepted',
    help: 'How long an accepted-payment order may sit without the kitchen starting before the coverage chain is alerted. 0 disables.',
    min: 0,
    max: 240,
    unit: 'min',
  },
  {
    key: 'serve_alert_minutes',
    label: 'Alert if a ready order is not served',
    help: 'How long a ready order may wait before the duty chain is alerted. 0 disables.',
    min: 0,
    max: 240,
    unit: 'min',
  },
  {
    key: 'bill_alert_minutes',
    label: 'Alert if a served order is not billed',
    help: 'How long a served order may stay open before the billing chain is alerted. 0 disables.',
    min: 0,
    max: 720,
    unit: 'min',
  },
  {
    key: 'escalation_repeat_minutes',
    label: 'Repeat an unhandled alert every',
    help: 'How often the same duty is re-alerted while nobody acts on it.',
    min: 1,
    max: 120,
    unit: 'min',
  },
];

const SWEEP_TOGGLES: ToggleField[] = [
  {
    key: 'auto_close_enabled',
    label: 'Auto-close orders that stay open too long',
    help: 'Keeps the kitchen, waiter and billing boards from filling with old orders.',
  },
];

const SWEEP_NUMBERS: NumericField[] = [
  {
    key: 'stale_pending_minutes',
    label: 'Cancel an unaccepted order after',
    help: 'Must stay above the accept-alert threshold, otherwise an order is cancelled before anyone is ever alerted.',
    min: 5,
    max: 720,
    unit: 'min',
  },
  {
    key: 'stale_active_hours',
    label: 'Close an accepted order after',
    help: 'Applies to confirmed, preparing and ready orders. 0 disables this part of the sweep.',
    min: 0,
    max: 72,
    unit: 'h',
  },
];

const EMAIL_TOGGLES: ToggleField[] = [
  {
    key: 'email_admin_subscription',
    label: 'Plan and trial emails to admins',
    help: 'When your subscription or free trial is activated. Turn off if billing email feels like noise.',
  },
  {
    key: 'email_admin_monthly_report',
    label: 'Monthly performance report',
    help: 'A once-a-month summary of orders, revenue and reviews emailed to your admins.',
  },
  {
    key: 'email_customer_order_confirmation',
    label: 'Order confirmation to the customer',
    help: 'Sent when a customer places an order and has an email address on file.',
  },
  {
    key: 'email_customer_status_update',
    label: 'Order status updates to the customer',
    help: 'Sent as the order moves through confirmed, preparing, ready and delivered.',
  },
  {
    key: 'email_customer_review_reply',
    label: 'Review reply notification to the reviewer',
    help: 'Sent when you reply to a customer review so they know you answered.',
  },
];

const GUEST_NUMBERS: NumericField[] = [
  {
    key: 'cancel_window_minutes',
    label: 'Guests may cancel after placing an order for',
    help: '0 disables customer cancellation entirely.',
    min: 0,
    max: 120,
    unit: 'min',
  },
];

/** Which role ends up owning a duty, given the device/coverage switches. */
function chainFor(duty: 'kitchen' | 'waiter' | 'billing', settings: OperationsSettings): string[] {
  if (!settings.coverage_enabled) {
    return duty === 'billing'
      ? ['Billing counter', 'Owner / admin']
      : [duty === 'kitchen' ? 'Kitchen staff' : 'Waiters'];
  }
  const primary = duty === 'kitchen' ? 'Kitchen staff' : duty === 'waiter' ? 'Waiters' : 'Billing counter';
  const hasDevice =
    duty === 'kitchen'
      ? settings.kitchen_has_device
      : duty === 'waiter'
        ? settings.waiter_has_device
        : settings.billing_has_device;
  const chain = hasDevice ? [primary] : [];
  chain.push('Billing counter', 'Owner / admin');
  return chain;
}

function groupTone(active: boolean) {
  return active ? 'text-emerald-700' : 'text-amber-700';
}

export default function OperationsSettingsPanel() {
  const { isBrandOwner } = useAuth();
  const [settings, setSettings] = useState<OperationsSettings | null>(null);
  const [draft, setDraft] = useState<OperationsSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [locationId, setLocationId] = useState<number | undefined>(undefined);

  const load = useCallback(async (target?: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchOperationsSettings(target);
      setSettings(data);
      setDraft(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load operations settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(locationId);
  }, [load, locationId]);

  // A brand owner tunes each outlet separately; everyone else only has one row.
  useEffect(() => {
    if (!isBrandOwner) return;
    fetchBranches({ includeRoot: true })
      .then(setBranches)
      .catch(() => setBranches([]));
  }, [isBrandOwner]);

  const dirty = useMemo(() => {
    if (!settings || !draft) return false;
    return (Object.keys(draft) as (keyof OperationsSettings)[]).some(
      (key) => draft[key] !== settings[key],
    );
  }, [settings, draft]);

  const patch = (next: OperationsSettingsPatch) => {
    setDraft((current) => (current ? { ...current, ...next } : current));
    setSaved('');
  };

  const save = async () => {
    if (!draft) return;
    // Send only what changed: a partial PATCH keeps one tab from clobbering a
    // value another admin changed on a different field in the meantime.
    const changed: OperationsSettingsPatch = {};
    (Object.keys(draft) as (keyof OperationsSettings)[]).forEach((key) => {
      if (!settings || draft[key] !== settings[key]) {
        (changed as Record<string, unknown>)[key] = draft[key];
      }
    });

    setSaving(true);
    setError('');
    setSaved('');
    try {
      const updated = await updateOperationsSettings(changed, locationId);
      setSettings(updated);
      setDraft(updated);
      setSaved('Saved.');
      window.setTimeout(() => setSaved(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save operations settings.');
    } finally {
      setSaving(false);
    }
  };

  const numericBlock = (fields: NumericField[]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-700">{field.label}</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={field.min}
              max={field.max}
              value={draft ? String(draft[field.key]) : ''}
              onChange={(e) => {
                const raw = e.target.value;
                patch({ [field.key]: raw === '' ? 0 : Number(raw) } as OperationsSettingsPatch);
              }}
              className="h-9 w-28"
            />
            <span className="text-xs text-gray-500">{field.unit}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-gray-500">{field.help}</p>
        </div>
      ))}
    </div>
  );

  const toggleBlock = (fields: ToggleField[]) => (
    <div className="space-y-3">
      {fields.map((field) => (
        <div
          key={field.key}
          className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800">{field.label}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">{field.help}</p>
          </div>
          <Switch
            checked={Boolean(draft?.[field.key])}
            onCheckedChange={(checked) =>
              patch({ [field.key]: checked } as OperationsSettingsPatch)
            }
            aria-label={field.label}
          />
        </div>
      ))}
    </div>
  );

  if (loading && !settings) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading operations settings…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary sm:text-3xl">Operations</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-500">
            Who runs the kitchen, the floor and the counter when someone is offline — and how
            long an order may wait before the system alerts the next role in the chain.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="flex items-center gap-2 text-sm"
            onClick={() => load(locationId)}
            disabled={loading || saving}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Reload
          </Button>
     <Button
  className="flex items-center gap-2 text-sm bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white"
  onClick={save}
  disabled={!dirty || saving}
>
  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
  {saving ? 'Saving…' : 'Save changes'}
</Button>
        </div>
      </div>

      {isBrandOwner && branches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <Building2 className="h-4 w-4" />
            Location:
          </label>
          <select
            value={locationId ?? ''}
            onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : undefined)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            disabled={saving}
          >
            <option value="">Main location</option>
            {branches
              .filter((branch) => !branch.is_root)
              .map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
          </select>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {saved}
        </div>
      )}

      {draft && (
        <>
          {/* Coverage chain preview — the settings above, resolved into roles. */}
          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Who covers what right now
              </h2>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {(
                [
                  { duty: 'kitchen' as const, label: 'Kitchen duty', icon: ChefHat },
                  { duty: 'waiter' as const, label: 'Serving duty', icon: HandPlatter },
                  { duty: 'billing' as const, label: 'Billing duty', icon: ReceiptText },
                ]
              ).map(({ duty, label, icon: Icon }) => {
                const chain = chainFor(duty, draft);
                return (
                  <div key={duty} className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </p>
                    <p className={`mt-1 text-sm font-semibold ${groupTone(chain.length > 1)}`}>
                      {chain.join(' → ') || 'Nobody'}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-gray-500">
              A role with no device is skipped entirely; otherwise it is used until its heartbeat
              goes quiet, then the next role in the chain takes over. Every covered action is
              recorded on the order so the day can be reconciled.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Coverage &amp; fallback
              </h2>
            </div>
            <div className="mt-3 space-y-4">
              {toggleBlock(COVERAGE_TOGGLES)}
              {numericBlock(COVERAGE_NUMBERS)}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Escalation thresholds
              </h2>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-gray-500">
              An unhandled duty is alerted to the role that owns it, then the billing counter,
              then the owner. These are the waits before each alert.
            </p>
            <div className="mt-3">{numericBlock(ESCALATION_NUMBERS)}</div>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Guest cancellation
              </h2>
            </div>
            <div className="mt-3">{numericBlock(GUEST_NUMBERS)}</div>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Email notifications
              </h2>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-gray-500">
              Choose which automated email this outlet sends. Account and security email
              (welcome, login alerts, password reset, bill receipts) is always sent.
            </p>
            <div className="mt-3">{toggleBlock(EMAIL_TOGGLES)}</div>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">
                Stale-order sweep
              </h2>
            </div>
            <div className="mt-3 space-y-4">
              {toggleBlock(SWEEP_TOGGLES)}
              {numericBlock(SWEEP_NUMBERS)}
            </div>
          </section>

          <div className="flex items-center justify-end gap-2">
            {dirty && <span className="text-xs text-amber-700">Unsaved changes</span>}
            <Button
  className="flex items-center gap-2 text-sm bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white disabled:opacity-50 disabled:text-white/70"
  onClick={save}
  disabled={!dirty || saving}
>
  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
  {saving ? 'Saving…' : 'Save changes'}
</Button>
          </div>
        </>
      )}
    </div>
  );
}
