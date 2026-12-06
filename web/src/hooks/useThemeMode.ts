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

export const THEME_RADIUS_OPTIONS = ['0', '0.25', '0.5', '0.75', '1'] as const;
export type ThemeRadius = (typeof THEME_RADIUS_OPTIONS)[number];

export const DEFAULT_THEME_RADIUS: ThemeRadius = '0.75';
export const DEFAULT_FONT_SIZE = 16;
export const MIN_FONT_SIZE = 12;
export const MAX_FONT_SIZE = 20;

const THEME_STORAGE_KEY = 'react-admin-theme';
const PALETTE_STORAGE_KEY = 'react-admin-palette';
const RADIUS_STORAGE_KEY = 'react-admin-radius';
const FONT_SIZE_STORAGE_KEY = 'react-admin-font-size';
const DARK_SIDEBAR_STORAGE_KEY = 'react-admin-dark-sidebar';
const DARK_HEADER_STORAGE_KEY = 'react-admin-dark-header';
const COLOR_WEAK_STORAGE_KEY = 'react-admin-color-weak';
const GRAY_MODE_STORAGE_KEY = 'react-admin-gray-mode';

const COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const THEME_CYCLE_ORDER: readonly ThemePreference[] = ['light', 'dark', 'system'];

function isThemeRadius(value: string | null): value is ThemeRadius {
  return (
    value === '0' ||
    value === '0.25' ||
    value === '0.5' ||
    value === '0.75' ||
    value === '1'
  );
}

function clampFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FONT_SIZE;
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(value)));
}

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

function readStoredRadius(): ThemeRadius {
  if (typeof window === 'undefined') return DEFAULT_THEME_RADIUS;
  try {
    const saved = window.localStorage.getItem(RADIUS_STORAGE_KEY);
    if (isThemeRadius(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_THEME_RADIUS;
}

function readStoredFontSize(): number {
  if (typeof window === 'undefined') return DEFAULT_FONT_SIZE;
  try {
    const raw = window.localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    if (raw !== null) {
      return clampFontSize(Number(raw));
    }
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_FONT_SIZE;
}

function readStoredBoolean(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures
  }
}

function toggleRootFlag(root: HTMLElement, attr: string, enabled: boolean): void {
  if (enabled) {
    root.setAttribute(attr, 'true');
  } else {
    root.removeAttribute(attr);
  }
}

interface DocumentThemeState {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  palette: ThemePaletteId;
  radius: ThemeRadius;
  fontSize: number;
  darkSidebar: boolean;
  darkHeader: boolean;
  colorWeak: boolean;
  grayMode: boolean;
}

function applyThemeToDocument(state: DocumentThemeState): void {
  const root = document.documentElement;
  root.classList.toggle('dark', state.resolved === 'dark');

  if (state.palette === DEFAULT_THEME_PALETTE) {
    root.removeAttribute('data-theme-palette');
  } else {
    root.setAttribute('data-theme-palette', state.palette);
  }

  root.style.setProperty('--radius', `${state.radius}rem`);
  root.style.fontSize = `${state.fontSize}px`;

  toggleRootFlag(root, 'data-dark-sidebar', state.darkSidebar);
  toggleRootFlag(root, 'data-dark-header', state.darkHeader);
  toggleRootFlag(root, 'data-color-weak', state.colorWeak);
  toggleRootFlag(root, 'data-gray-mode', state.grayMode);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = state.preference === 'system' ? 'light dark' : state.preference;
  }
}

export function useThemeMode() {
  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);
  const [palette, setPaletteState] = useState<ThemePaletteId>(readStoredPalette);
  const [radius, setRadiusState] = useState<ThemeRadius>(readStoredRadius);
  const [fontSize, setFontSizeState] = useState<number>(readStoredFontSize);
  const [darkSidebar, setDarkSidebarState] = useState<boolean>(() =>
    readStoredBoolean(DARK_SIDEBAR_STORAGE_KEY),
  );
  const [darkHeader, setDarkHeaderState] = useState<boolean>(() =>
    readStoredBoolean(DARK_HEADER_STORAGE_KEY),
  );
  const [colorWeak, setColorWeakState] = useState<boolean>(() =>
    readStoredBoolean(COLOR_WEAK_STORAGE_KEY),
  );
  const [grayMode, setGrayModeState] = useState<boolean>(() =>
    readStoredBoolean(GRAY_MODE_STORAGE_KEY),
  );

  const theme: ResolvedTheme =
    themePreference === 'system' ? systemTheme : themePreference;

  useEffect(() => {
    applyThemeToDocument({
      preference: themePreference,
      resolved: theme,
      palette,
      radius,
      fontSize,
      darkSidebar,
      darkHeader,
      colorWeak,
      grayMode,
    });
  }, [
    themePreference,
    theme,
    palette,
    radius,
    fontSize,
    darkSidebar,
    darkHeader,
    colorWeak,
    grayMode,
  ]);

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
      } else if (event.key === RADIUS_STORAGE_KEY) {
        setRadiusState(
          isThemeRadius(event.newValue) ? event.newValue : DEFAULT_THEME_RADIUS,
        );
      } else if (event.key === FONT_SIZE_STORAGE_KEY) {
        setFontSizeState(
          event.newValue !== null
            ? clampFontSize(Number(event.newValue))
            : DEFAULT_FONT_SIZE,
        );
      } else if (event.key === DARK_SIDEBAR_STORAGE_KEY) {
        setDarkSidebarState(event.newValue === 'true');
      } else if (event.key === DARK_HEADER_STORAGE_KEY) {
        setDarkHeaderState(event.newValue === 'true');
      } else if (event.key === COLOR_WEAK_STORAGE_KEY) {
        setColorWeakState(event.newValue === 'true');
      } else if (event.key === GRAY_MODE_STORAGE_KEY) {
        setGrayModeState(event.newValue === 'true');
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
    writeStorage(THEME_STORAGE_KEY, next);
  }, []);

  const cycleThemePreference = useCallback(() => {
    setThemePreferenceState((prev) => {
      const idx = THEME_CYCLE_ORDER.indexOf(prev);
      const next = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length] ?? 'system';
      writeStorage(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const setPalette = useCallback((next: ThemePaletteId) => {
    setPaletteState(next);
    writeStorage(PALETTE_STORAGE_KEY, next);
  }, []);

  const setRadius = useCallback((next: ThemeRadius) => {
    setRadiusState(next);
    writeStorage(RADIUS_STORAGE_KEY, next);
  }, []);

  const setFontSize = useCallback((next: number) => {
    const clamped = clampFontSize(next);
    setFontSizeState(clamped);
    writeStorage(FONT_SIZE_STORAGE_KEY, String(clamped));
  }, []);

  const setDarkSidebar = useCallback((next: boolean) => {
    setDarkSidebarState(next);
    writeStorage(DARK_SIDEBAR_STORAGE_KEY, String(next));
  }, []);

  const setDarkHeader = useCallback((next: boolean) => {
    setDarkHeaderState(next);
    writeStorage(DARK_HEADER_STORAGE_KEY, String(next));
  }, []);

  const setColorWeak = useCallback((next: boolean) => {
    setColorWeakState(next);
    writeStorage(COLOR_WEAK_STORAGE_KEY, String(next));
  }, []);

  const setGrayMode = useCallback((next: boolean) => {
    setGrayModeState(next);
    writeStorage(GRAY_MODE_STORAGE_KEY, String(next));
  }, []);

  const resetPreferences = useCallback(() => {
    setThemePreference('system');
    setPalette(DEFAULT_THEME_PALETTE);
    setRadius(DEFAULT_THEME_RADIUS);
    setFontSize(DEFAULT_FONT_SIZE);
    setDarkSidebar(false);
    setDarkHeader(false);
    setColorWeak(false);
    setGrayMode(false);
  }, [
    setColorWeak,
    setDarkHeader,
    setDarkSidebar,
    setFontSize,
    setGrayMode,
    setPalette,
    setRadius,
    setThemePreference,
  ]);

  const hasCustomPreferences =
    themePreference !== 'system' ||
    palette !== DEFAULT_THEME_PALETTE ||
    radius !== DEFAULT_THEME_RADIUS ||
    fontSize !== DEFAULT_FONT_SIZE ||
    darkSidebar ||
    darkHeader ||
    colorWeak ||
    grayMode;

  return {
    theme,
    themePreference,
    palette,
    radius,
    fontSize,
    darkSidebar,
    darkHeader,
    colorWeak,
    grayMode,
    hasCustomPreferences,
    isSystemDefault: themePreference === 'system',
    setThemePreference,
    cycleThemePreference,
    setPalette,
    setRadius,
    setFontSize,
    setDarkSidebar,
    setDarkHeader,
    setColorWeak,
    setGrayMode,
    resetPreferences,
  };
}
