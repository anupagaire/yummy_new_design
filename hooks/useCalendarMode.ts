'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Which calendar the attendance dates are shown in.
 *
 * `ad` = Gregorian (English), `bs` = Bikram Sambat (Nepali). The choice is
 * remembered per device so a Nepali-speaking staff member only picks it once.
 */
export type CalendarMode = 'ad' | 'bs';

const STORAGE_KEY = 'attendance_calendar_mode';
/** Fired on the current tab; the `storage` event only reaches other tabs. */
const CHANGE_EVENT = 'attendance-calendar-mode-change';

function toMode(raw: string | null): CalendarMode {
  return raw === 'bs' ? 'bs' : 'ad';
}

/**
 * Read through React's external-store API rather than syncing in an effect: the
 * stored choice has to be visible on first paint, and a `setState` inside an
 * effect would render the default first and then cascade into a second render.
 */
function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot(): CalendarMode {
  try {
    return toMode(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'ad';
  }
}

/** Server and first client render must agree, so both start on English. */
function getServerSnapshot(): CalendarMode {
  return 'ad';
}

export function useCalendarMode(): [CalendarMode, (mode: CalendarMode) => void] {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setMode = useCallback((next: CalendarMode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage disabled — the choice still applies for this session via the event */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [mode, setMode];
}
