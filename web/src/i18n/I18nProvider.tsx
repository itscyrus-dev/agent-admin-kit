import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nContext } from './context';
import { en } from './locales/en';
import { zhCN } from './locales/zh-CN';
import {
  DEFAULT_LOCALE,
  LOCALE_OPTIONS,
  LOCALE_STORAGE_KEY,
  type I18nContextValue,
  type Locale,
  type MessageDictionary,
  type MessageKey,
  type TranslationParams,
} from './types';

const DICTIONARIES: Record<Locale, MessageDictionary> = {
  en,
  'zh-CN': zhCN,
};

function isSupportedLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'zh-CN';
}

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(stored)) return stored;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return DEFAULT_LOCALE;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}

function createLocaleFormatters(
  locale: Locale,
  t: (key: MessageKey, params?: TranslationParams) => string,
) {
  const intFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const currencyFmt = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  });
  const compactCurrencyFmt = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const percentFmt = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percentWholeFmt = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  const decimalFmt = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const dateTimeFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const shortDateFmt = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
  });

  return {
    formatInt: (value: number | null | undefined) => {
      if (value === null || value === undefined || !Number.isFinite(value)) {
        return '—';
      }
      return intFmt.format(Math.round(value));
    },
    formatCurrency: (value: number | null | undefined) => {
      if (value === null || value === undefined || !Number.isFinite(value)) {
        return '—';
      }
      return currencyFmt.format(Math.round(value));
    },
    formatCompactCurrency: (value: number | null | undefined) => {
      if (value === null || value === undefined || !Number.isFinite(value)) {
        return '—';
      }
      return compactCurrencyFmt.format(value);
    },
    formatPercent: (
      ratio: number | null | undefined,
      options?: { compactWhole?: boolean },
    ) => {
      if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) {
        return '—';
      }
      return options?.compactWhole
        ? percentWholeFmt.format(ratio)
        : percentFmt.format(ratio);
    },
    formatSignedPercent: (value: number | null | undefined) => {
      if (value === null || value === undefined || !Number.isFinite(value)) {
        return '—';
      }
      const sign = value > 0 ? '+' : '';
      return `${sign}${decimalFmt.format(value)}%`;
    },
    formatTimestamp: (ms: number | null | undefined) => {
      if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
        return '—';
      }
      return dateTimeFmt.format(new Date(ms));
    },
    formatShortDate: (ms: number | null | undefined) => {
      if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
        return '—';
      }
      return shortDateFmt.format(new Date(ms));
    },
    formatRelativeTime: (ms: number, nowMs = Date.now()) => {
      const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
      if (diffSec < 60) return t('common.justNow');
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return t('common.minutesAgo', { count: diffMin });
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return t('common.hoursAgo', { count: diffHours });
      return t('common.daysAgo', { count: Math.floor(diffHours / 24) });
    },
  };
}

interface I18nProviderProps {
  children: ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCALE_STORAGE_KEY && isSupportedLocale(event.newValue)) {
        setLocaleState(event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: TranslationParams) => {
      const dictionary = DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
      const template = dictionary[key] ?? DICTIONARIES[DEFAULT_LOCALE][key];
      return interpolate(template, params);
    },
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      locales: LOCALE_OPTIONS,
      setLocale,
      t,
      ...createLocaleFormatters(locale, t),
    }),
    [locale, setLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
