'use client';

import type { ReactNode } from 'react';
import { Info, ShieldCheck, TriangleAlert, UserCheck, WifiOff } from 'lucide-react';

import { coverageSummary, type CoverageDutyState, type CoverageResponse, type DutyKey } from '@/lib/coverage';
import { WORKSPACE_GROUP } from '@/lib/roles';

type Tone = 'covering' | 'info' | 'ok' | 'muted';

const TONE_STYLES: Record<Tone, { wrap: string; icon: ReactNode }> = {
  covering: {
    wrap: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200',
    icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
  },
  info: {
    wrap: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200',
    icon: <Info className="h-4 w-4 shrink-0" />,
  },
ok: {
  wrap: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-400/90 dark:bg-emerald-500/20 dark:text-white',
  icon: <UserCheck className="h-4 w-4 shrink-0" />,
},
  muted: {
    wrap: 'border-primary/10 bg-white text-primary/70 dark:border-white/10 dark:bg-white/5 dark:text-white/70',
    icon: <WifiOff className="h-4 w-4 shrink-0" />,
  },
};

/** Backend role name ("Kitchen") → coverage key ("kitchen"). */
const ROLE_KEY: Record<string, DutyKey> = {
  [WORKSPACE_GROUP.kitchen]: 'kitchen',
  [WORKSPACE_GROUP.waiter]: 'waiter',
  [WORKSPACE_GROUP.billing]: 'billing',
};

function toneFor(state: CoverageDutyState): Tone {
  if (!state.covered && state.reason !== 'coverage_disabled') return 'ok';
  if (state.reason === 'no_device') return 'info';
  if (state.needs_admin) return 'covering';
  if (state.reason === 'coverage_disabled') return 'muted';
  return 'covering';
}

/**
 * Explains, on the board it affects, who is expected to do the work right now.
 *
 * A covered board is never silent: the operator has to know they are standing in
 * for an absent role — and that the action will be attributed to them as
 * "covering" in the audit trail — otherwise the counter ends up redoing work the
 * kitchen already did.
 */
export default function CoverageBanner({
  duty,
  state,
  coverage,
  compact = false,
  loading = false,
}: {
  duty: DutyKey;
  state: CoverageDutyState | undefined;
  coverage: CoverageResponse | null;
  compact?: boolean;
  /**
   * True only while the coverage request is genuinely in flight (`useCoverage`
   * clears it on error). The banner sits above the work queue on every board, so
   * appearing a second late used to shove the whole queue down — the shift
   * Cloudflare reports on /billing and the order boards.
   */
  loading?: boolean;
}) {
  if (!state) {
    // Hold exactly the space a one-line banner needs, so resolving coverage
    // costs no layout shift. `invisible` keeps it out of the accessibility tree
    // and the tab order, and it is only held while a response is actually
    // coming: an error or a disabled module still renders nothing at all.
    if (!loading) return null;
    return (
      <div
        aria-hidden
        className={`invisible flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
          compact ? '' : 'mb-3'
        }`}
      >
        <Info className="h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p>&nbsp;</p>
        </div>
      </div>
    );
  }

  const styles = TONE_STYLES[toneFor(state)];
  const ownerKey = ROLE_KEY[state.owner_role];
  const onlineCount = ownerKey
    ? coverage?.roles?.[ownerKey]?.online ?? 0
    : 0;
  const headline =
    dutyHeadline(duty, state) ?? coverageSummary(duty, state, coverage?.roles);

  return (
    <div
      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
        styles.wrap
      } ${compact ? '' : 'mb-3'}`}
      role="status"
    >
      {styles.icon}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p>{headline}</p>
        {state.covered && !state.needs_admin && (
          <p className="text-[11px] font-medium opacity-80">
            {state.owner_role}: {onlineCount} online. Your actions are recorded as
            &ldquo;covering {duty}&rdquo;.
          </p>
        )}
        {state.needs_admin && (
          <p className="text-[11px] font-medium opacity-80">
            No {state.owner_role} account is available — the owner is the last resort.
          </p>
        )}
      </div>
    </div>
  );
}

/** Duty-specific wording, so the same component reads naturally everywhere. */
function dutyHeadline(duty: DutyKey, state: CoverageDutyState): string | null {
  if (duty === 'kitchen') {
    if (state.reason === 'no_device') {
      return 'Kitchen: no device at this outlet — the counter runs kitchen ops.';
    }
    if (state.reason === 'primary_online') {
      return 'Kitchen is on duty — orders will be accepted there.';
    }
    if (state.covered) return 'Kitchen offline — you are covering kitchen ops.';
    if (state.needs_admin) {
      return 'Kitchen offline and nobody is covering — the owner must act.';
    }
  }
  if (duty === 'waiter') {
    if (state.reason === 'no_device') {
      return 'No waiter device at this outlet — the counter serves and assigns.';
    }
    if (state.reason === 'primary_online') {
      return 'A waiter is on duty — serving stays with them.';
    }
    if (state.covered) return 'No waiter on duty — you are covering serving.';
  }
  if (duty === 'billing') {
    if (state.reason === 'primary_online') return 'The billing counter is on duty.';
    if (state.covered) return 'The billing counter is offline — billing falls to you.';
  }
  return null;
}

/** Small pill used in board headers ("Covering kitchen"). */
export function CoveringPill({ duty, label }: { duty: DutyKey; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
      <TriangleAlert className="h-3 w-3" />
      {label ?? `Covering ${duty}`}
    </span>
  );
}