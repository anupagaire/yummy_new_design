'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { usePathname } from 'next/navigation';

export type Theme = 'light' | 'dark';

/** localStorage key shared with the inline boot script in app/layout.tsx. */
export const THEME_STORAGE_KEY = 'yn-theme';

/**
 * Dark mode is an admin-dashboard feature. The `.dark` class is only ever
 * applied to <html> on these route prefixes so the public marketing site keeps
 * its light-only design. Applying it on <html> (rather than the admin layout)
 * is what lets Tailwind's `dark:` variant reach portals such as dialogs,
 * dropdowns and selects, which render into document.body.
 */
const ADMIN_ROUTE_PREFIXES = ['/restaurant-admin', '/super-admin'];

export function isAdminRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return ADMIN_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/*
 * Tiny external store for the persisted theme. Using useSyncExternalStore keeps
 * the value in sync with localStorage (including across tabs) without calling
 * setState from an effect, and lets React use the server snapshot during
 * hydration instead of producing a mismatch.
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

function persistTheme(next: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* storage unavailable (private mode) — the theme still applies this session */
  }
  emit();
}

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  /** Whether the current route supports theming at all. */
  isAdmin: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = isAdminRoute(pathname);
  const theme = useSyncExternalStore(
    subscribe,
    readStoredTheme,
    () => 'light' as Theme
  );

  // Only admins get a dark UI; everywhere else is forced back to light.
  // The boot script in app/layout.tsx has already handled the first paint.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isAdmin && theme === 'dark');
  }, [isAdmin, theme]);

  const setTheme = useCallback((next: Theme) => persistTheme(next), []);

  const toggleTheme = useCallback(() => {
    persistTheme(readStoredTheme() === 'dark' ? 'light' : 'dark');
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, isAdmin }),
    [theme, setTheme, toggleTheme, isAdmin]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
