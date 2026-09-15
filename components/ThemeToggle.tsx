'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';


export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme, isAdmin } = useTheme();

  if (!isAdmin) return null;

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
