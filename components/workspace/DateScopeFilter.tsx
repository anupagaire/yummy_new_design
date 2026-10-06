'use client';

import { CalendarDays } from 'lucide-react';

import type { DateScope } from '@/hooks/useWorkspaceOrders';

const SCOPES: { key: DateScope; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: 'all', label: 'All' },
];

/**
 * Date scope selector for the operational boards.
 *
 * Defaults to "Today" everywhere so a forgotten order from last week can never
 * sit in the kitchen queue looking like current work.
 */
export default function DateScopeFilter({
  value,
  onChange,
  className = '',
}: {
  value: DateScope;
  onChange: (scope: DateScope) => void;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <CalendarDays className="hidden h-4 w-4 shrink-0 text-primary/40 sm:block" />
      <div className="flex flex-wrap gap-1.5">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => onChange(s.key)}
            aria-pressed={value === s.key}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
              value === s.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-white text-primary/70 border border-primary/10 hover:bg-primary/10 dark:border-white/10 dark:bg-card dark:text-white/70 dark:hover:bg-white/10'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
