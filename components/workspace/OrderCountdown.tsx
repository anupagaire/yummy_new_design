'use client';

import { useEffect, useState } from 'react';

interface OrderCountdownProps {
  status: string;
  estimatedReadyAt?: string | null;
  secondsRemaining?: number | null;
  serverNow?: string | null;
  readyAt?: string | null;
  className?: string;
}

/**
 * Statuses where the kitchen clock no longer applies.
 *
 * `abandoned` is terminal like `cancelled` (see `stale_orders.py`), but it used
 * to be missing here: an auto-closed order kept ticking on the board because the
 * countdown only short-circuited ready/delivered/cancelled.
 */
const TERMINAL_STATUSES = new Set(['ready', 'delivered', 'cancelled', 'abandoned']);

function formatDuration(totalSeconds: number): string {
  const s = Math.abs(Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/**
 * Bold, live, decreasing countdown to the kitchen's ETA.
 *
 * Anchored to the *server* clock (`serverNow` vs the device clock) so a phone
 * with a wrong clock never shows a nonsense timer. Falls back to the device
 * clock if the server did not send one.
 */
export default function OrderCountdown({
  status,
  estimatedReadyAt,
  secondsRemaining,
  serverNow,
  readyAt,
  className = '',
}: OrderCountdownProps) {
  const [remaining, setRemaining] = useState<number | null>(
    typeof secondsRemaining === 'number' ? secondsRemaining : null,
  );

  useEffect(() => {
    if (TERMINAL_STATUSES.has(status)) {
      setRemaining(null);
      return;
    }
    if (!estimatedReadyAt) {
      setRemaining(null);
      return;
    }

    const target = new Date(estimatedReadyAt).getTime();
    if (Number.isNaN(target)) {
      setRemaining(null);
      return;
    }
    const parsedServerNow = serverNow ? new Date(serverNow).getTime() : NaN;
    const offset = Number.isNaN(parsedServerNow) ? 0 : parsedServerNow - Date.now();

    const compute = () => Math.round((target - (Date.now() + offset)) / 1000);
    setRemaining(compute());
    const timer = window.setInterval(() => setRemaining(compute()), 1000);
    return () => window.clearInterval(timer);
  }, [status, estimatedReadyAt, serverNow, secondsRemaining]);

  if (status === 'cancelled') {
    return <span className={`text-sm font-bold text-rose-600 ${className}`}>Cancelled</span>;
  }
  if (status === 'abandoned') {
    // The order was auto-closed by the stale-order sweep; there is no ETA left
    // to count down to.
    return <span className={`text-sm font-bold text-gray-500 ${className}`}>Closed</span>;
  }
  if (status === 'delivered') {
    return (
      <span className={`text-sm font-bold text-emerald-600 ${className}`}>
        Served{readyAt ? '' : ''}
      </span>
    );
  }
  if (status === 'ready') {
    return (
      <span className={`text-sm font-bold text-emerald-700 ${className}`}>
        Ready — waiting to be served
      </span>
    );
  }
  if (remaining == null) {
    return (
      <span className={`text-sm font-semibold text-amber-700 ${className}`}>
        Waiting for kitchen to accept
      </span>
    );
  }

  const late = remaining < 0;
  const almostReady = remaining >= 0 && remaining <= 60;

  return (
    <span
      className={`inline-flex items-baseline gap-1 font-extrabold tabular-nums ${
        late ? 'text-rose-600' : almostReady ? 'text-amber-600' : 'text-primary'
      } ${className}`}
      aria-live="polite"
    >
      <span className="text-lg sm:text-xl">{formatDuration(remaining)}</span>
      <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {late ? 'over' : almostReady ? 'almost ready' : 'left'}
      </span>
    </span>
  );
}
