import {
  IconCopy,
  IconDeviceDesktop,
  IconHelpCircle,
  IconMinus,
  IconMoonStars,
  IconPlus,
  IconRotate,
  IconSun,
  IconX,
} from '@tabler/icons-react';
import { useToast } from '@/components/common/toastContext';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useFullscreen } from '@/hooks/useFullscreen';
import {
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  THEME_RADIUS_OPTIONS,
  type ThemeMode,
  type ThemePaletteId,
  type ThemePreference,
  type ThemeRadius,
} from '@/hooks/useThemeMode';
import { useI18n, type Locale } from '@/i18n';
import { formatAppPreferencesSnippet } from '@/lib/appPreferences';
import { THEME_PALETTES } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';

interface PreferencesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: ThemeMode;
  themePreference: ThemePreference;
  palette: ThemePaletteId;
  radius: ThemeRadius;
  fontSize: number;
  darkSidebar: boolean;
  darkHeader: boolean;
  colorWeak: boolean;
  grayMode: boolean;
  hasCustomPreferences: boolean;
  onChangeThemePreference: (next: ThemePreference) => void;
  onChangePalette: (next: ThemePaletteId) => void;
  onChangeRadius: (next: ThemeRadius) => void;
  onChangeFontSize: (next: number) => void;
  onChangeDarkSidebar: (next: boolean) => void;
  onChangeDarkHeader: (next: boolean) => void;
  onChangeColorWeak: (next: boolean) => void;
  onChangeGrayMode: (next: boolean) => void;
  onResetPreferences: () => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
}

const APPEARANCE_OPTIONS: ReadonlyArray<{
  id: ThemePreference;
  labelKey: 'theme.mode.light' | 'theme.mode.dark' | 'theme.mode.system';
  icon: typeof IconSun;
}> = [
  { id: 'light', labelKey: 'theme.mode.light', icon: IconSun },
  { id: 'dark', labelKey: 'theme.mode.dark', icon: IconMoonStars },
  { id: 'system', labelKey: 'theme.mode.system', icon: IconDeviceDesktop },
];

export function PreferencesDrawer({
  open,
  onOpenChange,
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
  onChangeThemePreference,
  onChangePalette,
  onChangeRadius,
  onChangeFontSize,
  onChangeDarkSidebar,
  onChangeDarkHeader,
  onChangeColorWeak,
  onChangeGrayMode,
  onResetPreferences,
  isMaximized = false,
  onToggleMaximize,
}: PreferencesDrawerProps) {
  const { t, locale, locales, setLocale } = useI18n();
  const { showToast } = useToast();
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const isDark = theme === 'dark';

  const handleReset = () => {
    onResetPreferences();
    showToast({
      variant: 'success',
      placement: 'top-right',
      title: t('preferences.resetToast'),
      duration: 2400,
    });
  };

  const handleCopyConfig = async () => {
    const snippet = formatAppPreferencesSnippet({
      enablePreferencesDrawer: false,
      allowThemeToggle: true,
      theme: themePreference,
      palette,
      radius,
      fontSize,
      darkSidebar,
      darkHeader,
      colorWeak,
      grayMode,
    });
    try {
      await navigator.clipboard.writeText(snippet);
      showToast({
        variant: 'success',
        placement: 'top-right',
        title: t('preferences.copyConfigToast'),
        duration: 3200,
      });
    } catch {
      showToast({
        variant: 'error',
        placement: 'top-right',
        title: t('preferences.copyConfigFailed'),
        duration: 2600,
      });
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        data-slot="preferences-drawer"
        className="w-full gap-0 border-l border-border bg-popover p-0 sm:max-w-[388px]"
      >
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <SheetTitle className="text-base font-semibold tracking-tight text-foreground">
              {t('preferences.title')}
            </SheetTitle>
            <SheetDescription className="truncate text-xs text-muted-foreground">
              {t('preferences.subtitle')}
            </SheetDescription>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  data-slot="preferences-reset-icon"
                  disabled={!hasCustomPreferences}
                  aria-label={t('preferences.reset')}
                  onClick={handleReset}
                  className="relative size-8 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                >
                  <IconRotate aria-hidden="true" className="size-4" />
                  {hasCustomPreferences ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                    />
                  ) : null}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {t('preferences.reset')}
              </TooltipContent>
            </Tooltip>

            <SheetClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('common.close')}
                className="size-8 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <IconX aria-hidden="true" className="size-4" />
              </Button>
            </SheetClose>
          </div>
        </SheetHeader>

        <Tabs
          defaultValue="appearance"
          className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden"
        >
          <div className="shrink-0 px-5 pt-3.5 pb-1">
            <TabsList className="grid h-10 w-full grid-cols-3 rounded-xl bg-[var(--control-bg)] p-1">
              <TabsTrigger
                value="appearance"
                className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:text-[var(--selected-foreground)] data-[state=active]:shadow-xs"
              >
                {t('preferences.tab.appearance')}
              </TabsTrigger>
              <TabsTrigger
                value="general"
                className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:text-[var(--selected-foreground)] data-[state=active]:shadow-xs"
              >
                {t('preferences.tab.general')}
              </TabsTrigger>
              <TabsTrigger
                value="shortcuts"
                className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:text-[var(--selected-foreground)] data-[state=active]:shadow-xs"
              >
                {t('preferences.tab.shortcuts')}
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <TabsContent value="appearance" className="mt-0">
              <div className="flex flex-col gap-6">
                <section
                  aria-labelledby="pref-theme-mode-heading"
                  className="space-y-3"
                >
                  <h3
                    id="pref-theme-mode-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.theme')}
                  </h3>
                  <div
                    role="radiogroup"
                    aria-labelledby="pref-theme-mode-heading"
                    className="grid grid-cols-3 gap-3"
                  >
                    {APPEARANCE_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      const isSelected = themePreference === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          data-theme-mode-option={option.id}
                          onClick={() => onChangeThemePreference(option.id)}
                          className="group flex cursor-pointer flex-col items-center gap-2 outline-none"
                        >
                          <span
                            className={cn(
                              'flex h-16 w-full items-center justify-center rounded-xl transition-colors group-focus-visible:border-primary',
                              isSelected
                                ? 'border-2 border-primary bg-[var(--selected-bg)] text-[var(--selected-foreground)]'
                                : 'border border-border bg-card text-foreground/80 hover:bg-muted/70',
                            )}
                          >
                            <Icon aria-hidden="true" className="size-5" />
                          </span>
                          <span
                            className={cn(
                              'text-xs leading-none transition-colors',
                              isSelected
                                ? 'font-semibold text-foreground'
                                : 'font-normal text-muted-foreground',
                            )}
                          >
                            {t(option.labelKey)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1 pt-2">
                    <div
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg px-1 py-2',
                        isDark && 'opacity-50',
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                        <span>{t('preferences.theme.darkSidebar')}</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              className="inline-flex cursor-help items-center text-muted-foreground outline-none"
                              aria-label={t('preferences.theme.darkSidebarHint')}
                            >
                              <IconHelpCircle aria-hidden="true" className="size-3.5" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" sideOffset={6}>
                            {t('preferences.theme.darkSidebarHint')}
                          </TooltipContent>
                        </Tooltip>
                      </span>
                      <Switch
                        data-slot="pref-dark-sidebar"
                        checked={darkSidebar}
                        disabled={isDark}
                        aria-label={t('preferences.theme.darkSidebar')}
                        onCheckedChange={onChangeDarkSidebar}
                      />
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg px-1 py-2',
                        isDark && 'opacity-50',
                      )}
                    >
                      <span className="text-sm text-foreground">
                        {t('preferences.theme.darkHeader')}
                      </span>
                      <Switch
                        data-slot="pref-dark-header"
                        checked={darkHeader}
                        disabled={isDark}
                        aria-label={t('preferences.theme.darkHeader')}
                        onCheckedChange={onChangeDarkHeader}
                      />
                    </div>
                  </div>
                </section>

                <section
                  aria-labelledby="pref-builtin-themes-heading"
                  className="space-y-3"
                >
                  <h3
                    id="pref-builtin-themes-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.builtinThemes')}
                  </h3>
                  <div
                    role="radiogroup"
                    aria-labelledby="pref-builtin-themes-heading"
                    className="grid grid-cols-3 gap-x-3 gap-y-3.5"
                  >
                    {THEME_PALETTES.map((item) => {
                      const isSelected = palette === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          data-theme-palette-option={item.id}
                          onClick={() => onChangePalette(item.id)}
                          className="group flex cursor-pointer flex-col items-center gap-1.5 outline-none"
                        >
                          <span
                            className={cn(
                              'flex h-12 w-full items-center justify-center rounded-xl transition-colors group-focus-visible:border-primary',
                              isSelected
                                ? 'border-2 border-primary bg-[var(--selected-bg)]/50'
                                : 'border border-border bg-card hover:bg-muted/70',
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="size-6 rounded-full shadow-xs transition-transform duration-150 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                              style={{
                                background: `linear-gradient(135deg, ${item.swatchFrom}, ${item.swatchTo})`,
                              }}
                            />
                          </span>
                          <span
                            className={cn(
                              'w-full truncate text-center text-xs leading-none transition-colors',
                              isSelected
                                ? 'font-semibold text-foreground'
                                : 'font-normal text-muted-foreground',
                            )}
                          >
                            {t(item.labelKey)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section aria-labelledby="pref-radius-heading" className="space-y-3">
                  <h3
                    id="pref-radius-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.radius')}
                  </h3>
                  <div
                    role="radiogroup"
                    aria-labelledby="pref-radius-heading"
                    className="grid grid-cols-5 gap-2"
                  >
                    {THEME_RADIUS_OPTIONS.map((option) => {
                      const isSelected = radius === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          data-theme-radius-option={option}
                          onClick={() => onChangeRadius(option)}
                          className={cn(
                            'flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-medium tabular-nums transition-colors outline-none focus-visible:border-primary',
                            isSelected
                              ? 'border-primary bg-primary font-semibold text-primary-foreground'
                              : 'border-border bg-card text-foreground hover:bg-muted/70',
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section
                  aria-labelledby="pref-font-size-heading"
                  className="space-y-2.5"
                >
                  <h3
                    id="pref-font-size-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.fontSize')}
                  </h3>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 flex-1 items-center justify-between rounded-xl border border-border bg-card px-1.5 shadow-2xs">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        data-slot="pref-font-size-decrease"
                        disabled={fontSize <= MIN_FONT_SIZE}
                        aria-label={t('preferences.fontSize.decrease')}
                        onClick={() => onChangeFontSize(fontSize - 1)}
                        className="size-8 rounded-lg text-foreground/80 hover:bg-muted hover:text-foreground disabled:opacity-35"
                      >
                        <IconMinus aria-hidden="true" className="size-4" />
                      </Button>
                      <span
                        data-slot="pref-font-size-value"
                        className="text-sm font-medium text-foreground tabular-nums select-none"
                      >
                        {fontSize}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        data-slot="pref-font-size-increase"
                        disabled={fontSize >= MAX_FONT_SIZE}
                        aria-label={t('preferences.fontSize.increase')}
                        onClick={() => onChangeFontSize(fontSize + 1)}
                        className="size-8 rounded-lg text-foreground/80 hover:bg-muted hover:text-foreground disabled:opacity-35"
                      >
                        <IconPlus aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      px
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t('preferences.section.fontSizeHint')}
                  </p>
                </section>

                <section aria-labelledby="pref-other-heading" className="space-y-2">
                  <h3
                    id="pref-other-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.other')}
                  </h3>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-3 rounded-lg px-1 py-2">
                      <span className="text-sm text-foreground">
                        {t('preferences.theme.colorWeak')}
                      </span>
                      <Switch
                        data-slot="pref-color-weak"
                        checked={colorWeak}
                        aria-label={t('preferences.theme.colorWeak')}
                        onCheckedChange={onChangeColorWeak}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-lg px-1 py-2">
                      <span className="text-sm text-foreground">
                        {t('preferences.theme.grayMode')}
                      </span>
                      <Switch
                        data-slot="pref-gray-mode"
                        checked={grayMode}
                        aria-label={t('preferences.theme.grayMode')}
                        onCheckedChange={onChangeGrayMode}
                      />
                    </div>
                  </div>
                </section>
              </div>
            </TabsContent>

            <TabsContent value="general" className="mt-0">
              <div className="flex flex-col gap-6">
                <section aria-labelledby="pref-language-heading" className="space-y-3">
                  <h3
                    id="pref-language-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.language')}
                  </h3>
                  <div
                    role="radiogroup"
                    aria-labelledby="pref-language-heading"
                    className="grid grid-cols-2 gap-3"
                  >
                    {locales.map((option) => {
                      const isSelected = locale === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setLocale(option.id as Locale)}
                          className={cn(
                            'flex h-12 cursor-pointer items-center justify-between rounded-xl px-3.5 text-sm transition-colors outline-none focus-visible:border-primary',
                            isSelected
                              ? 'border-2 border-primary bg-[var(--selected-bg)] font-semibold text-[var(--selected-foreground)]'
                              : 'border border-border bg-card font-medium text-foreground hover:bg-muted/70',
                          )}
                        >
                          <span lang={option.id}>{option.nativeLabel}</span>
                          <span className="text-xs text-muted-foreground">
                            {option.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section aria-labelledby="pref-workspace-heading" className="space-y-3">
                  <h3
                    id="pref-workspace-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    {t('preferences.section.workspace')}
                  </h3>
                  <div className="divide-y divide-border rounded-xl border border-border bg-card">
                    {onToggleMaximize ? (
                      <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-medium text-foreground">
                            {t('preferences.workspace.maximize')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t('preferences.workspace.maximizeHint')}
                          </p>
                        </div>
                        <Switch
                          checked={isMaximized}
                          aria-label={t('preferences.workspace.maximize')}
                          onCheckedChange={() => onToggleMaximize()}
                        />
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-foreground">
                          {t('preferences.workspace.fullscreen')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t('preferences.workspace.fullscreenHint')}
                        </p>
                      </div>
                      <Switch
                        checked={isFullscreen}
                        aria-label={t('preferences.workspace.fullscreen')}
                        onCheckedChange={() => toggleFullscreen()}
                      />
                    </div>
                  </div>
                </section>
              </div>
            </TabsContent>

            <TabsContent value="shortcuts" className="mt-0 flex flex-col gap-4">
              <section aria-labelledby="pref-shortcuts-heading" className="space-y-3">
                <h3
                  id="pref-shortcuts-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  {t('preferences.section.shortcuts')}
                </h3>
                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <span className="text-sm text-foreground">
                      {t('preferences.shortcuts.search')}
                    </span>
                    <Kbd className="rounded-md bg-muted px-2 py-0.5 text-xs">⌘K</Kbd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <span className="text-sm text-foreground">
                      {t('preferences.shortcuts.lock')}
                    </span>
                    <Kbd className="rounded-md bg-muted px-2 py-0.5 text-xs">⌥L</Kbd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <span className="text-sm text-foreground">
                      {t('preferences.shortcuts.escape')}
                    </span>
                    <Kbd className="rounded-md bg-muted px-2 py-0.5 text-xs">Esc</Kbd>
                  </div>
                </div>
              </section>
            </TabsContent>
          </div>
        </Tabs>

        <SheetFooter className="grid grid-cols-2 gap-2.5 border-t border-border px-5 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={!hasCustomPreferences}
            onClick={handleReset}
            className="w-full rounded-xl"
          >
            <IconRotate aria-hidden="true" data-icon="inline-start" />
            {t('preferences.reset')}
          </Button>
          <Button
            type="button"
            onClick={() => {
              void handleCopyConfig();
            }}
            className="w-full rounded-xl"
          >
            <IconCopy aria-hidden="true" data-icon="inline-start" />
            {t('preferences.copyConfig')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
