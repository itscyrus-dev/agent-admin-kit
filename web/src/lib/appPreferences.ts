import type { ThemePaletteId, ThemePreference } from './themePalettes';

export const THEME_RADIUS_OPTIONS = ['0', '0.25', '0.5', '0.75', '1'] as const;
export type ThemeRadius = (typeof THEME_RADIUS_OPTIONS)[number];

export const DEFAULT_THEME_RADIUS: ThemeRadius = '0.75';
export const DEFAULT_FONT_SIZE = 16;
export const MIN_FONT_SIZE = 12;
export const MAX_FONT_SIZE = 20;

export interface AppPreferencesConfig {
  /**
   * Show the Preferences drawer button in TopBar & LoginPage and allow runtime overrides.
   * Set to `false` once theme, palette, radius, and font size are finalized so end users
   * get the locked appearance directly without a runtime settings drawer.
   */
  enablePreferencesDrawer: boolean;
  /**
   * Show the Light / Dark / System quick switcher in TopBar, LoginPage, and Command Search.
   * Set to `false` to also lock the color mode strictly to `theme`.
   */
  allowThemeToggle: boolean;
  theme: ThemePreference;
  palette: ThemePaletteId;
  radius: ThemeRadius;
  fontSize: number;
  darkSidebar: boolean;
  darkHeader: boolean;
  colorWeak: boolean;
  grayMode: boolean;
}

/**
 * Single Source of Truth for the application's appearance defaults & locking behavior.
 * AI agents and developers should pick the target values once per project and set
 * `enablePreferencesDrawer: false` so normal users do not need to tweak appearance settings.
 */
export const APP_PREFERENCES: AppPreferencesConfig = {
  enablePreferencesDrawer: true,
  allowThemeToggle: true,
  theme: 'system',
  palette: 'default',
  radius: '0.75',
  fontSize: 16,
  darkSidebar: false,
  darkHeader: false,
  colorWeak: false,
  grayMode: false,
};

export function formatAppPreferencesSnippet(config: AppPreferencesConfig): string {
  return [
    'export const APP_PREFERENCES: AppPreferencesConfig = {',
    `  enablePreferencesDrawer: ${config.enablePreferencesDrawer},`,
    `  allowThemeToggle: ${config.allowThemeToggle},`,
    `  theme: '${config.theme}',`,
    `  palette: '${config.palette}',`,
    `  radius: '${config.radius}',`,
    `  fontSize: ${config.fontSize},`,
    `  darkSidebar: ${config.darkSidebar},`,
    `  darkHeader: ${config.darkHeader},`,
    `  colorWeak: ${config.colorWeak},`,
    `  grayMode: ${config.grayMode},`,
    '};',
  ].join('\n');
}
