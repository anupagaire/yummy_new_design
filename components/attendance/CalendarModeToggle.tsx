'use client';

import type { CalendarMode } from '@/hooks/useCalendarMode';

interface CalendarModeToggleProps {
  mode: CalendarMode;
  onChange: (mode: CalendarMode) => void;
  className?: string;
}

/**
 * Segmented control that switches the attendance dates between the English
 * (Gregorian) and Nepali (Bikram Sambat) calendars. The Nepali option keeps its
 * Devanagari label so it is identifiable at a glance.
 */
export default function CalendarModeToggle({ mode, onChange, className = '' }: CalendarModeToggleProps) {
  const options: { value: CalendarMode; label: string; title: string }[] = [
    { value: 'ad', label: 'AD', title: 'English (Gregorian) calendar' },
    { value: 'bs', label: 'नेपाली', title: 'Nepali (Bikram Sambat) calendar' },
  ];

  return (
    <div
      role="group"
      aria-label="Calendar"
      className={`inline-flex items-center rounded-full border border-primary/10 bg-primary/[0.03] p-0.5 ${className}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          aria-pressed={mode === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
            mode === option.value
              ? 'bg-primary text-white shadow-sm'
              : 'text-primary/55 hover:text-primary'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
