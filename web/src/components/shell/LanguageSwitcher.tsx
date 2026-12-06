import { IconLanguage } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePointerDismissGuard } from '@/hooks/usePointerDismissGuard';
import { useI18n, type Locale } from '@/i18n';
import { cn } from '@/lib/utils';

interface LanguageSwitcherProps {
  variant?: 'topbar' | 'floating';
  className?: string;
}

export function LanguageSwitcher({
  variant = 'topbar',
  className,
}: LanguageSwitcherProps) {
  const { locale, locales, setLocale, t } = useI18n();
  const dismissGuard = usePointerDismissGuard();

  const isFloating = variant === 'floating';

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant={isFloating ? 'secondary' : 'ghost'}
              size={isFloating ? 'icon' : 'icon-sm'}
              aria-label={t('topbar.switchLanguage')}
              {...dismissGuard.triggerProps}
              className={cn(
                isFloating
                  ? 'touch-target size-9 rounded-full border-0 bg-[var(--control-bg)] text-foreground/85 shadow-none hover:bg-[var(--control-bg-hover)] hover:text-foreground'
                  : 'touch-target size-8 rounded-full border-0 text-foreground/85 hover:bg-foreground/6 hover:text-foreground',
                className,
              )}
            >
              <IconLanguage aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" sideOffset={6}>
          {t('topbar.switchLanguage')}
        </TooltipContent>
      </Tooltip>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        collisionPadding={8}
        {...dismissGuard.contentProps}
        className="w-40"
      >
        <DropdownMenuRadioGroup
          value={locale}
          aria-label={t('topbar.languageLabel')}
          onValueChange={(next) => {
            if (next === 'en' || next === 'zh-CN') {
              setLocale(next as Locale);
            }
          }}
        >
          {locales.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id}>
              <span
                lang={option.id}
                className="flex flex-1 items-center justify-between gap-2"
              >
                <span>{option.nativeLabel}</span>
                <span className="text-[11px] text-muted-foreground">
                  {option.shortLabel}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
