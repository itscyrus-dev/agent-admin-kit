import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_THEME_PALETTE,
  isThemePaletteId,
  type ResolvedTheme,
  type ThemePaletteId,
  type ThemePreference,
} from '@/lib/themePalettes';

export type ThemeMode = ResolvedTheme;
export type { ThemePaletteId, ThemePreference };

const THEME_STORAGE_KEY = 'react-admin-theme';
const PALETTE_STORAGE_KEY = 'react-admin-palette';
const COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const THEME_CYCLE_ORDER: readonly ThemePreference[] = ['light', 'dark', 'system'];

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia(COLOR_SCHEME_QUERY).matches ? 'dark' : 'light';
}

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
  return 'system';
}

function readStoredPalette(): ThemePaletteId {
  if (typeof window === 'undefined') return DEFAULT_THEME_PALETTE;
  try {
    const saved = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (isThemePaletteId(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
  return DEFAULT_THEME_PALETTE;
}

function applyThemeToDocument(
  preference: ThemePreference,
  resolved: ResolvedTheme,
  palette: ThemePaletteId,
): void {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');

  if (palette === DEFAULT_THEME_PALETTE) {
    root.removeAttribute('data-theme-palette');
  } else {
    root.setAttribute('data-theme-palette', palette);
  }

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = preference === 'system' ? 'light dark' : preference;
  }
}

export function useThemeMode() {
  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);
  const [palette, setPaletteState] = useState<ThemePaletteId>(readStoredPalette);

  const theme: ResolvedTheme =
    themePreference === 'system' ? systemTheme : themePreference;

  useEffect(() => {
    applyThemeToDocument(themePreference, theme, palette);
  }, [themePreference, theme, palette]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia(COLOR_SCHEME_QUERY);

    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        const next = event.newValue;
        setThemePreferenceState(
          next === 'light' || next === 'dark' || next === 'system' ? next : 'system',
        );
      } else if (event.key === PALETTE_STORAGE_KEY) {
        setPaletteState(
          isThemePaletteId(event.newValue) ? event.newValue : DEFAULT_THEME_PALETTE,
        );
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setThemePreference = useCallback((next: ThemePreference) => {
    setThemePreferenceState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const cycleThemePreference = useCallback(() => {
    setThemePreferenceState((prev) => {
      const idx = THEME_CYCLE_ORDER.indexOf(prev);
      const next = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length] ?? 'system';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const setPalette = useCallback((next: ThemePaletteId) => {
    setPaletteState(next);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  }, []);

  return {
    theme,
    themePreference,
    palette,
    isSystemDefault: themePreference === 'system',
    setThemePreference,
    cycleThemePreference,
    setPalette,
  };
}
