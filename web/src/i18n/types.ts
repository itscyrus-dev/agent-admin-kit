import type { MessageDictionary, MessageKey } from './locales/en';

export type Locale = 'en' | 'zh-CN';

export interface LocaleOption {
  id: Locale;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_STORAGE_KEY = 'react-admin-locale';

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  {
    id: 'en',
    label: 'English',
    nativeLabel: 'English',
    shortLabel: 'EN',
  },
  {
    id: 'zh-CN',
    label: 'Simplified Chinese',
    nativeLabel: '简体中文',
    shortLabel: '中文',
  },
] as const;

export type TranslationParams = Record<string, string | number>;

export interface LocaleFormatters {
  formatInt: (value: number | null | undefined) => string;
  formatCurrency: (value: number | null | undefined) => string;
  formatCompactCurrency: (value: number | null | undefined) => string;
  formatPercent: (
    ratio: number | null | undefined,
    options?: { compactWhole?: boolean },
  ) => string;
  formatSignedPercent: (value: number | null | undefined) => string;
  formatTimestamp: (ms: number | null | undefined) => string;
  formatShortDate: (ms: number | null | undefined) => string;
  formatRelativeTime: (ms: number, nowMs?: number) => string;
}

export interface I18nContextValue extends LocaleFormatters {
  locale: Locale;
  locales: readonly LocaleOption[];
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, params?: TranslationParams) => string;
}

export type { MessageDictionary, MessageKey };
