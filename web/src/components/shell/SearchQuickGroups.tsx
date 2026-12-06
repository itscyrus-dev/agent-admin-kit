import {
  IconAdjustments,
  IconDeviceDesktop,
  IconFocusCentered,
  IconLanguage,
  IconLink,
  IconLock,
  IconMinimize,
  IconMoonFilled,
  IconReload,
  IconRotate,
  IconSun,
} from '@tabler/icons-react';
import {
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { DAYS_OPTIONS, ENVIRONMENT_OPTIONS, REGION_OPTIONS } from '@/lib/filters';
import type { DashboardFilters } from '@/types/dashboard';

interface SearchQuickGroupsProps {
  filters: DashboardFilters;
  themePreference: ThemePreference;
  isMaximized: boolean;
  onRun: (action: () => void) => void;
  onChangeFilters: (patch: Partial<DashboardFilters>) => void;
  onResetFilters: () => void;
  onRefresh: () => void;
  onCycleTheme?: () => void;
  onOpenLock: () => void;
  onToggleMaximize: () => void;
  onCopyLink: () => void;
}

export function SearchQuickGroups({
  filters,
  themePreference,
  isMaximized,
  onRun,
  onChangeFilters,
  onResetFilters,
  onRefresh,
  onCycleTheme,
  onOpenLock,
  onToggleMaximize,
  onCopyLink,
}: SearchQuickGroupsProps) {
  const { locale, locales, setLocale, t } = useI18n();
  const nextLocaleOption = locales.find((item) => item.id !== locale) ?? locales[0]!;
  const nextThemeLabel =
    themePreference === 'light'
      ? t('topbar.switchToDark')
      : themePreference === 'dark'
        ? t('topbar.switchToSystem')
        : t('topbar.switchToLight');
  const NextThemeIcon =
    themePreference === 'light'
      ? IconMoonFilled
      : themePreference === 'dark'
        ? IconDeviceDesktop
        : IconSun;

  return (
    <>
      <CommandGroup heading={t('search.quickActions')}>
        <CommandItem value="refresh reload data 刷新" onSelect={() => onRun(onRefresh)}>
          <IconReload aria-hidden="true" />
          <span>{t('topbar.refreshData')}</span>
        </CommandItem>
        {onCycleTheme ? (
          <CommandItem
            value="toggle theme light dark system 浅色 深色 跟随系统 appearance 主题"
            onSelect={() => onRun(onCycleTheme)}
          >
            <NextThemeIcon aria-hidden="true" />
            <span>{nextThemeLabel}</span>
            <CommandShortcut>{t(`theme.mode.${themePreference}`)}</CommandShortcut>
          </CommandItem>
        ) : null}
        <CommandItem
          value={`language locale switch ${nextLocaleOption.nativeLabel} ${nextLocaleOption.id} 语言 中文 english`}
          onSelect={() => onRun(() => setLocale(nextLocaleOption.id))}
        >
          <IconLanguage aria-hidden="true" />
          <span>
            {t('search.switchLanguageTo', {
              language: nextLocaleOption.nativeLabel,
            })}
          </span>
          <CommandShortcut>{nextLocaleOption.shortLabel}</CommandShortcut>
        </CommandItem>
        <CommandItem
          value="lock screen passcode 锁屏"
          onSelect={() => onRun(onOpenLock)}
        >
          <IconLock aria-hidden="true" />
          <span>{t('topbar.lockScreen')}</span>
          <CommandShortcut>⌥L</CommandShortcut>
        </CommandItem>
        <CommandItem
          value={`${isMaximized ? 'restore layout 还原' : 'maximize canvas 最大化'} fullscreen`}
          onSelect={() => onRun(onToggleMaximize)}
        >
          {isMaximized ? (
            <IconMinimize aria-hidden="true" />
          ) : (
            <IconFocusCentered aria-hidden="true" />
          )}
          <span>
            {isMaximized ? t('tabs.action.restore') : t('tabs.action.maximize')}
          </span>
        </CommandItem>
        <CommandItem
          value="copy filter link share url 复制链接"
          onSelect={() => onRun(onCopyLink)}
        >
          <IconLink aria-hidden="true" />
          <span>{t('search.copyUrl')}</span>
        </CommandItem>
        <CommandItem
          value="reset filters defaults 重置筛选"
          onSelect={() => onRun(onResetFilters)}
        >
          <IconRotate aria-hidden="true" />
          <span>{t('search.resetFilters')}</span>
        </CommandItem>
      </CommandGroup>

      <CommandSeparator />

      <CommandGroup heading={t('search.quickFilters')}>
        {ENVIRONMENT_OPTIONS.map((env) => {
          const label = t(`filters.env.${env.id}.label`);
          return (
            <CommandItem
              key={`env-${env.id}`}
              value={`environment ${label} ${env.id} 环境`}
              onSelect={() => onRun(() => onChangeFilters({ environment: env.id }))}
            >
              <IconAdjustments aria-hidden="true" />
              <span>{t('search.filterEnv', { label })}</span>
              {filters.environment === env.id ? (
                <CommandShortcut>{t('common.selected')}</CommandShortcut>
              ) : null}
            </CommandItem>
          );
        })}
        {REGION_OPTIONS.map((region) => {
          const label = t(`filters.region.${region.id}.label`);
          return (
            <CommandItem
              key={`region-${region.id}`}
              value={`region ${label} ${region.id} 区域`}
              onSelect={() => onRun(() => onChangeFilters({ region: region.id }))}
            >
              <IconAdjustments aria-hidden="true" />
              <span>{t('search.filterRegion', { label })}</span>
              {filters.region === region.id ? (
                <CommandShortcut>{t('common.selected')}</CommandShortcut>
              ) : null}
            </CommandItem>
          );
        })}
        {DAYS_OPTIONS.map((day) => {
          const label = t('filters.days.label', { days: day.value });
          return (
            <CommandItem
              key={`days-${day.value}`}
              value={`range ${label} ${day.value}d 时间`}
              onSelect={() => onRun(() => onChangeFilters({ days: day.value }))}
            >
              <IconAdjustments aria-hidden="true" />
              <span>{t('search.filterDays', { label })}</span>
              {filters.days === day.value ? (
                <CommandShortcut>{t('common.selected')}</CommandShortcut>
              ) : null}
            </CommandItem>
          );
        })}
      </CommandGroup>
    </>
  );
}
