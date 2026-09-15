'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

/**
 * Compact sun/moon switch used in the dashboard headers (admin panel and the
 * kitchen / waiter / billing workspaces). It follows the existing header button
 * styling (`text-primary`, `hover:bg-primary/5`) so light mode looks unchanged.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme, isThemed } = useTheme();

  if (!isThemed) return null;

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      aria-pressed={isDark}
      className={`p-2 rounded-lg text-primary hover:bg-primary/5 transition-colors shrink-0 ${className}`}
    >
      {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
