export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type ThemePaletteId =
  | 'default'
  | 'cobalt'
  | 'sky'
  | 'lavender'
  | 'mint'
  | 'crimson'
  | 'indigo'
  | 'emerald'
  | 'ocean'
  | 'rose'
  | 'amber'
  | 'slate';

export interface ThemePaletteDefinition {
  id: ThemePaletteId;
  labelKey: `theme.palette.${ThemePaletteId}`;
  swatchFrom: string;
  swatchTo: string;
  ringColor: string;
}

export const DEFAULT_THEME_PALETTE: ThemePaletteId = 'default';

/** 12 built-in curated palettes (default monochrome + 11 color schemes, 4x3 grid). */
export const THEME_PALETTES: readonly ThemePaletteDefinition[] = [
  {
    id: 'default',
    labelKey: 'theme.palette.default',
    swatchFrom: '#6b7280',
    swatchTo: '#18181b',
    ringColor: '#18181b',
  },
  {
    id: 'cobalt',
    labelKey: 'theme.palette.cobalt',
    swatchFrom: '#60a5fa',
    swatchTo: '#1d4ed8',
    ringColor: '#2563eb',
  },
  {
    id: 'sky',
    labelKey: 'theme.palette.sky',
    swatchFrom: '#67e8f9',
    swatchTo: '#0284c7',
    ringColor: '#0284c7',
  },
  {
    id: 'lavender',
    labelKey: 'theme.palette.lavender',
    swatchFrom: '#e879f9',
    swatchTo: '#7c3aed',
    ringColor: '#7c3aed',
  },
  {
    id: 'mint',
    labelKey: 'theme.palette.mint',
    swatchFrom: '#5eead4',
    swatchTo: '#0f766e',
    ringColor: '#0d9488',
  },
  {
    id: 'crimson',
    labelKey: 'theme.palette.crimson',
    swatchFrom: '#fb7185',
    swatchTo: '#dc2626',
    ringColor: '#dc2626',
  },
  {
    id: 'indigo',
    labelKey: 'theme.palette.indigo',
    swatchFrom: '#818cf8',
    swatchTo: '#4338ca',
    ringColor: '#4f46e5',
  },
  {
    id: 'emerald',
    labelKey: 'theme.palette.emerald',
    swatchFrom: '#6ee7b7',
    swatchTo: '#047857',
    ringColor: '#059669',
  },
  {
    id: 'ocean',
    labelKey: 'theme.palette.ocean',
    swatchFrom: '#60a5fa',
    swatchTo: '#1e3a8a',
    ringColor: '#1d4ed8',
  },
  {
    id: 'rose',
    labelKey: 'theme.palette.rose',
    swatchFrom: '#fda4af',
    swatchTo: '#be123c',
    ringColor: '#e11d48',
  },
  {
    id: 'amber',
    labelKey: 'theme.palette.amber',
    swatchFrom: '#fcd34d',
    swatchTo: '#ea580c',
    ringColor: '#d97706',
  },
  {
    id: 'slate',
    labelKey: 'theme.palette.slate',
    swatchFrom: '#94a3b8',
    swatchTo: '#334155',
    ringColor: '#334155',
  },
] as const;

const PALETTE_ID_SET = new Set<string>(THEME_PALETTES.map((item) => item.id));

export function isThemePaletteId(
  value: string | null | undefined,
): value is ThemePaletteId {
  return typeof value === 'string' && PALETTE_ID_SET.has(value);
}

export function getThemePalette(id: ThemePaletteId): ThemePaletteDefinition {
  return THEME_PALETTES.find((item) => item.id === id) ?? THEME_PALETTES[0]!;
}
