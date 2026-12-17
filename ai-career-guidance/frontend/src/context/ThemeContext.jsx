import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'pathfinder_theme';
const VALID_MODES = ['light', 'dark', 'system'];

function readStoredMode() {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_MODES.includes(val) ? val : 'light';
  } catch {
    return 'light';
  }
}

export function resolveThemeMode(mode) {
  if (mode === 'dark' || mode === 'light') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyThemeToDom(mode) {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', mode);
  }
  return resolved;
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeMode, setThemeModeState] = useState(() => readStoredMode());
  const [resolvedTheme, setResolvedTheme] = useState(() => applyThemeToDom(readStoredMode()));

  const setThemeMode = useCallback((nextMode) => {
    const safeMode = VALID_MODES.includes(nextMode) ? nextMode : 'light';
    setThemeModeState(safeMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, safeMode);
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setResolvedTheme(applyThemeToDom(safeMode));
  }, []);

  const cycleTheme = useCallback(() => {
    const order = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  }, [themeMode, setThemeMode]);

  useEffect(() => {
    setResolvedTheme(applyThemeToDom(themeMode));
  }, [themeMode]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (themeMode === 'system') {
        setResolvedTheme(applyThemeToDom('system'));
      }
    };
    const handleStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = readStoredMode();
        setThemeModeState(next);
        setResolvedTheme(applyThemeToDom(next));
      }
    };
    mq.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mq.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [themeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, resolvedTheme, setThemeMode, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
