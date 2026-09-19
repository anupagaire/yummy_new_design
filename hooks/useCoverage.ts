'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { fetchCoverage, type CoverageResponse, type DutyKey } from '@/lib/coverage';

/**
 * How long a fetched response stays good enough to reuse.
 *
 * Several components want coverage at the same time — the sidebar, the board
 * (Kitchen / Waiter / Billing) and the on-duty panel — and each one used to own
 * its own copy of this hook. A single page mount therefore fired one GET per
 * component, and every navigation fired them all again. One shared store plus a
 * short freshness window turns that into one request.
 */
const FRESH_MS = 10_000;

interface CoverageState {
  coverage: CoverageResponse | null;
  error: string;
  fetchedAt: number;
}

let state: CoverageState = { coverage: null, error: '', fetchedAt: 0 };
/** The request currently running, so concurrent callers join it. */
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Identity must stay stable between changes: `useSyncExternalStore` re-reads
 * this on every render and would loop on a fresh object each time.
 */
function getSnapshot(): CoverageState {
  return state;
}

/** Forget the cached coverage — used when the signed-in account changes. */
export function resetCoverageStore(): void {
  state = { coverage: null, error: '', fetchedAt: 0 };
  inflight = null;
  emit();
}

/**
 * Fetch once and share the result with every consumer.
 *
 * ``maxAgeMs > 0`` accepts a recent response instead of calling the API again
 * (that is what a plain mount passes, so navigating between pages reuses the
 * data rather than refetching). Callers arriving mid-request join the request in
 * flight. A failure keeps the last good snapshot and records the message.
 */
export function refreshCoverage(maxAgeMs = 0): Promise<void> {
  if (maxAgeMs > 0 && state.coverage && Date.now() - state.fetchedAt < maxAgeMs) {
    return Promise.resolve();
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const coverage = await fetchCoverage();
      state = { coverage, error: '', fetchedAt: Date.now() };
    } catch (err) {
      state = {
        ...state,
        error: err instanceof Error ? err.message : 'Could not load staff coverage.',
      };
    } finally {
      inflight = null;
      emit();
    }
  })();

  return inflight;
}

// A different account must never inherit the previous one's coverage. Fired on
// login, logout and a forced session clear (see `lib/authEvents`).
if (typeof window !== 'undefined') {
  window.addEventListener('auth-tokens-changed', resetCoverageStore);
}

/**
 * Live coverage state for a workspace.
 *
 * Event-driven, with no polling interval. The backend publishes
 * `presence_changed` when somebody comes on duty (detected exactly by the
 * heartbeat that flips `last_seen_at`) and when somebody drops out (the
 * once-a-minute escalation sweep), so the banner flips within seconds.
 *
 * Two things cover a missed event without a poll: the subscription reloads on
 * reconnect after a dropped stream, and the tab refetches whenever it is
 * brought back to the foreground (`visibilitychange`) — which is also the moment
 * a floor tablet is actually looked at.
 */
export function useCoverage(enabled = true) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const realtime = useRealtimeStream();

  useEffect(() => {
    if (enabled) void refreshCoverage(FRESH_MS);
  }, [enabled]);

  // The fast path. It bypasses the freshness window because the server only
  // sends this when something actually changed.
  useEffect(() => {
    if (!enabled || !realtime) return;
    const unsubscribe = realtime.subscribe('presence_changed', () => {
      void refreshCoverage();
    });
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [enabled, realtime]);

  // Refetch when the tab comes back to the foreground.
  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refreshCoverage();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [enabled]);

  /** Force a read that ignores the freshness window. */
  const reload = useCallback(() => refreshCoverage(), []);

  const duty = useCallback(
    (key: DutyKey) => snapshot.coverage?.duties?.[key],
    [snapshot.coverage],
  );

  return {
    coverage: snapshot.coverage,
    loading: enabled && snapshot.coverage === null && !snapshot.error,
    error: snapshot.error,
    duty,
    reload,
    /** Master switch — when off, every board falls back to today's behaviour. */
    coverageEnabled: snapshot.coverage?.coverage_enabled ?? true,
  };
}
