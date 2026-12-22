import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className = '' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 bg-white/90 text-ink-secondary shadow-2xs transition-colors hover:bg-emerald-50 hover:text-brand ${
        compact ? 'h-9 w-9' : 'min-h-[36px] px-3 text-xs font-bold'
      } ${className}`}
    >
      <span className="relative inline-flex h-4 w-4 items-center justify-center">
        <Sun
          aria-hidden="true"
          className={`h-4 w-4 text-amber-500 transition-all duration-300 ${
            isDark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0 absolute'
          }`}
        />
        <Moon
          aria-hidden="true"
          className={`h-4 w-4 text-brand transition-all duration-300 ${
            isDark ? 'rotate-90 scale-0 opacity-0 absolute' : 'rotate-0 scale-100 opacity-100'
          }`}
        />
      </span>
      {!compact ? <span>{isDark ? 'Light' : 'Dark'}</span> : null}
    </button>
  );
}
