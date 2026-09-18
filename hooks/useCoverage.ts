'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { fetchCoverage, type CoverageResponse, type DutyKey } from '@/lib/coverage';

const POLL_MS = 60_000;

/**
 * Live coverage state for a workspace.
 *
 * The backend publishes `presence_changed` when somebody comes on or goes off
 * duty (the heartbeat detects coming online exactly, and the once-a-minute
 * escalation sweep detects drop-outs), so the banner flips within seconds. The
 * poll is the fallback for when the SSE stream is down.
 */
export function useCoverage(enabled = true) {
  const [coverage, setCoverage] = useState<CoverageResponse | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const realtime = useRealtimeStream();
  const connected = realtime?.connected ?? false;

  const load = useCallback(
    async (silent = false) => {
      if (!enabled || inFlight.current) return;
      inFlight.current = true;
      if (!silent) setLoading(true);
      try {
        setCoverage(await fetchCoverage());
        setError('');
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Could not load staff coverage.');
        }
      } finally {
        inFlight.current = false;
        setLoading(false);
      }
    },
    [enabled],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // Presence changes are the fast path; polling is the safety net.
  useEffect(() => {
    if (!realtime || !enabled) return;
    const unsubscribe = realtime.subscribe('presence_changed', () => load(true));
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, enabled, load]);

  // `presence_changed` over SSE is the fast path; this poll is the safety net,
  // so it backs off while the stream is live and pauses on a hidden tab.
  useEffect(() => {
    if (!enabled) return;
    const intervalMs = connected ? POLL_MS * 5 : POLL_MS;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load(true);
    }, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, load, connected]);

  const duty = useCallback(
    (key: DutyKey) => coverage?.duties?.[key],
    [coverage],
  );

  return {
    coverage,
    loading,
    error,
    duty,
    reload: load,
    /** Master switch — when off, every board falls back to today's behaviour. */
    coverageEnabled: coverage?.coverage_enabled ?? true,
  };
}
