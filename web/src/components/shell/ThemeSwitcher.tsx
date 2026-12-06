import {
  IconChevronDown,
  IconDeviceDesktop,
  IconMoonFilled,
  IconSun,
} from '@tabler/icons-react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useState, type CSSProperties } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ThemeMode, ThemePaletteId, ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { getThemePalette, THEME_PALETTES } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';

interface ThemeSwitcherProps {
  theme: ThemeMode;
  themePreference: ThemePreference;
  palette: ThemePaletteId;
  onCycleTheme: () => void;
  onChangeThemePreference: (next: ThemePreference) => void;
  onChangePalette: (next: ThemePaletteId) => void;
  className?: string;
}

const APPEARANCE_OPTIONS: ReadonlyArray<{
  id: ThemePreference;
  labelKey: 'theme.mode.light' | 'theme.mode.dark' | 'theme.mode.system';
  icon: typeof IconSun;
}> = [
  { id: 'light', labelKey: 'theme.mode.light', icon: IconSun },
  { id: 'dark', labelKey: 'theme.mode.dark', icon: IconMoonFilled },
  { id: 'system', labelKey: 'theme.mode.system', icon: IconDeviceDesktop },
];

export function ThemeSwitcher({
  theme,
  themePreference,
  palette,
  onCycleTheme,
  onChangeThemePreference,
  onChangePalette,
  className,
}: ThemeSwitcherProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const activePalette = getThemePalette(palette);
  const currentModeLabel =
    themePreference === 'light'
      ? t('theme.mode.light')
      : themePreference === 'dark'
        ? t('theme.mode.dark')
        : t('theme.mode.system');

  const ModeIcon =
    themePreference === 'light'
      ? IconSun
      : themePreference === 'dark'
        ? IconMoonFilled
        : IconDeviceDesktop;

  return (
    <div
      data-slot="theme-switcher"
      className={cn(
        'inline-flex h-8 shrink-0 items-center rounded-full bg-[var(--control-bg)] p-0.5',
        className,
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            data-slot="theme-mode-cycle"
            aria-label={t('theme.mode.cycleTooltip', { mode: currentModeLabel })}
            onClick={onCycleTheme}
            className="touch-target flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground/85 transition-colors outline-none hover:bg-[var(--control-bg-hover)] hover:text-foreground focus-visible:ring-1 focus-visible:ring-foreground"
          >
            <ModeIcon aria-hidden="true" className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {t('theme.mode.cycleTooltip', { mode: currentModeLabel })}
        </TooltipContent>
      </Tooltip>

      <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border" />

      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            data-slot="theme-palette-trigger"
            aria-label={t('theme.paletteLabel')}
            aria-expanded={open}
            className="touch-target inline-flex h-7 cursor-pointer items-center gap-1 rounded-full pr-1.5 pl-1 transition-colors outline-none hover:bg-[var(--control-bg-hover)] focus-visible:ring-1 focus-visible:ring-foreground"
          >
            <span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full shadow-xs"
              style={{
                background: `linear-gradient(135deg, ${activePalette.swatchFrom}, ${activePalette.swatchTo})`,
              }}
            />
            <IconChevronDown
              aria-hidden="true"
              className={cn(
                'size-3 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
                open && 'rotate-180',
              )}
            />
          </button>
        </PopoverPrimitive.Trigger>

        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="end"
            sideOffset={8}
            collisionPadding={12}
            data-slot="theme-palette-popover"
            className="z-50 w-[296px] rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-[var(--overlay-shadow)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            <div
              role="radiogroup"
              aria-label={t('theme.mode.label')}
              className="grid grid-cols-3 gap-0.5 rounded-full bg-[var(--control-bg)] p-0.5"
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
                    className={cn(
                      'inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-xs transition-colors outline-none focus-visible:ring-1 focus-visible:ring-foreground',
                      isSelected
                        ? 'bg-card font-semibold text-[var(--selected-foreground)] shadow-xs'
                        : 'font-medium text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="truncate">{t(option.labelKey)}</span>
                  </button>
                );
              })}
            </div>

            <div aria-hidden="true" className="my-3.5 h-px bg-border" />

            <div
              role="radiogroup"
              aria-label={t('theme.paletteLabel')}
              className="grid grid-cols-4 gap-x-1.5 gap-y-3"
            >
              {THEME_PALETTES.map((item) => {
                const isSelected = palette === item.id;
                const ringColor =
                  item.id === 'default' && theme === 'dark'
                    ? '#fafafa'
                    : item.ringColor;

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-theme-palette-option={item.id}
                    onClick={() => onChangePalette(item.id)}
                    className="group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl py-1 outline-none transition-colors hover:bg-muted/70 focus-visible:ring-1 focus-visible:ring-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'size-9 rounded-full transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100',
                        isSelected && 'ring-2 ring-offset-2 ring-offset-popover',
                      )}
                      style={
                        {
                          background: `linear-gradient(135deg, ${item.swatchFrom}, ${item.swatchTo})`,
                          '--tw-ring-color': ringColor,
                        } as CSSProperties
                      }
                    />
                    <span
                      className={cn(
                        'w-full truncate text-center text-[11px] leading-none',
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
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
