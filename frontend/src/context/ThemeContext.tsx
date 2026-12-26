import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'kabanko_theme';

interface ThemeContextValue {
  theme: Theme;
  isDark: boolean;
  setTheme: (next: Theme) => void;
  toggleTheme: () => void;
}

function readInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage access errors.
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function applyThemeToDom(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

function applyThemeWithTransition(next: Theme) {
  if (typeof document === 'undefined') return;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isTest = import.meta.env.MODE === 'test';

  if (!isTest && !prefersReduced && typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(() => {
      applyThemeToDom(next);
    });
  } else {
    applyThemeToDom(next);
  }
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readInitialTheme());

  useEffect(() => {
    applyThemeToDom(theme);
    // Only sync storage & class on mount/change; transitions fire explicitly from setTheme/toggleTheme.
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors.
    }
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    applyThemeWithTransition(next);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      applyThemeWithTransition(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Reads active light/dark theme. Falls back to direct DOM class toggling when rendered
 * outside ThemeProvider (e.g. isolated unit tests rendering AppRoutes directly).
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const [fallbackTheme, setFallbackTheme] = useState<Theme>(() => readInitialTheme());

  if (ctx) {
    return ctx;
  }

  return {
    theme: fallbackTheme,
    isDark: fallbackTheme === 'dark',
    setTheme: (next: Theme) => {
      applyThemeToDom(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      setFallbackTheme(next);
    },
    toggleTheme: () => {
      const next: Theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
      applyThemeToDom(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      setFallbackTheme(next);
    },
  };
}
