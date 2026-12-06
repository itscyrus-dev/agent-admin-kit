import { IconDeviceDesktop, IconMoonFilled, IconSun } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

interface ThemeSwitcherProps {
  themePreference: ThemePreference;
  onCycleTheme: () => void;
  variant?: 'topbar' | 'floating';
  className?: string;
}

export function ThemeSwitcher({
  themePreference,
  onCycleTheme,
  variant = 'topbar',
  className,
}: ThemeSwitcherProps) {
  const { t } = useI18n();
  const isFloating = variant === 'floating';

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

  const label = t('theme.mode.cycleTooltip', { mode: currentModeLabel });

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={isFloating ? 'secondary' : 'ghost'}
          size={isFloating ? 'icon' : 'icon-sm'}
          data-slot="theme-mode-cycle"
          aria-label={label}
          onClick={onCycleTheme}
          className={cn(
            isFloating
              ? 'touch-target size-9 rounded-full border-0 bg-[var(--control-bg)] text-foreground/85 shadow-none hover:bg-[var(--control-bg-hover)] hover:text-foreground'
              : 'touch-target size-8 rounded-full border-0 text-foreground/85 hover:bg-foreground/6 hover:text-foreground',
            className,
          )}
        >
          <ModeIcon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {currentModeLabel}
      </TooltipContent>
    </Tooltip>
  );
}
