'use client';

import { useEffect, useState } from 'react';

export type PlanLimits = Record<string, unknown>;

/**
 * The current subscription's plan limits, shared by every consumer.
 *
 * The sidebar used to fetch this on every mount and the dashboard hub needs the
 * same data to decide which links to show, so it lives here behind a TTL cache:
 * one request per session instead of one per component, and the two surfaces
 * cannot disagree about what the plan includes.
 *
 * Uses a raw `fetch` rather than `apiFetch` on purpose — `apiFetch` appends
 * `?branch=<id>`, which can scope a brand-level subscription check to the wrong
 * outlet.
 */

let cache: PlanLimits | null = null;
let cachedAt = 0;
let inflight: Promise<PlanLimits | null> | null = null;

const CACHE_TTL = 5 * 60_000;

export async function fetchPlanLimits(): Promise<PlanLimits | null> {
  const now = Date.now();
  if (cache && now - cachedAt < CACHE_TTL) return cache;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? ''}/api/v1/subscription/subscriptions/current/`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) return cache;
      const data = await res.json();
      const limits = data?.current_subscription?.plan?.limits;
      if (limits && typeof limits === 'object') {
        cache = limits as PlanLimits;
        cachedAt = Date.now();
        return cache;
      }
      return cache;
    } catch {
      // Offline or blocked: keep the last known limits, and let callers treat
      // "not loaded" as "don't gate anything".
      return cache;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/** Drop the cache — call after a plan change so the nav updates immediately. */
export function clearPlanLimitsCache(): void {
  cache = null;
  cachedAt = 0;
}

export function usePlanLimits(): { limits: PlanLimits | null; loading: boolean } {
  const [limits, setLimits] = useState<PlanLimits | null>(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    let active = true;
    fetchPlanLimits().then((next) => {
      if (!active) return;
      setLimits(next);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { limits, loading };
}
