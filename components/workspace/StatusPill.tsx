'use client';

import { statusMeta } from '@/lib/orderWorkflow';

/** Small status chip shared by the kitchen/waiter/billing boards. */
export default function StatusPill({ status, label }: { status: string; label?: string }) {
  const meta = statusMeta(status);
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold"
      style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.border}` }}
    >
      {label ?? meta.label}
    </span>
  );
}
