import {
  IconLock,
  IconMaximize,
  IconMinimize,
  IconReload,
  IconSearch,
  IconSettings,
} from '@tabler/icons-react';
import type { DashboardFilters, DashboardView } from '@shared/dashboard';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useFullscreen } from '@/hooks/useFullscreen';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { getEnvironmentOption } from '@/lib/filters';
import { getNavGroup, getNavItem, getNavSubGroup } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeSwitcher } from './ThemeSwitcher';
import { UserAvatarMenu } from './UserAvatarMenu';

interface TopBarProps {
  activeView: DashboardView;
  filters: DashboardFilters;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  themePreference: ThemePreference;
  userName: string;
  userEmail: string;
  roleBadge: string;
  onSelectView: (view: DashboardView) => void;
  onOpenProfile?: () => void;
  onRefresh: () => void;
  onCycleTheme?: () => void;
  onOpenPreferences?: () => void;
  onOpenSearch: () => void;
  onOpenLock: () => void;
  onSignOut: () => void;
}

const ICON_BTN_CLASS =
  'touch-target size-8 rounded-full border-0 text-foreground/85 hover:bg-foreground/6 hover:text-foreground';

export function TopBar({
  activeView,
  filters,
  isInitialLoading,
  isRefreshing,
  themePreference,
  userName,
  userEmail,
  roleBadge,
  onSelectView,
  onOpenProfile,
  onRefresh,
  onCycleTheme,
  onOpenPreferences,
  onOpenSearch,
  onOpenLock,
  onSignOut,
}: TopBarProps) {
  const { t } = useI18n();
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const navItem = getNavItem(activeView);
  const navGroup = getNavGroup(navItem.group);
  const navSubGroup = getNavSubGroup(navItem.subGroup);
  const SectionIcon = navGroup.icon;
  const PageIcon = navItem.icon;
  const envMeta = getEnvironmentOption(filters.environment);
  const showEnvBadge = filters.environment !== 'production';

  const groupLabel = t(navGroup.labelKey);
  const subGroupLabel = navSubGroup ? t(navSubGroup.labelKey) : null;
  const pageLabel = t(navItem.labelKey);
  const envShortLabel = t(`filters.env.${envMeta.id}.short`);
  // <demos-only:replace with="  const fallbackProfileView: DashboardView = 'overview';">
  const fallbackProfileView: DashboardView = 'access-demo';
  // </demos-only:replace>

  return (
    <header className="topbar-row z-20 w-full shrink-0">
      <div className="flex h-[50px] w-full min-w-0 items-center justify-between gap-2 px-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SidebarTrigger
            aria-label={t('sidebar.open')}
            className="touch-target size-8 shrink-0 rounded-full text-foreground/85 hover:bg-foreground/6 hover:text-foreground md:hidden"
          />

          <Breadcrumb aria-label={t('topbar.breadcrumb')} className="min-w-0">
            <BreadcrumbList className="flex-nowrap gap-1.5 text-sm">
              <BreadcrumbItem className="hidden shrink-0 items-center gap-1.5 text-muted-foreground sm:inline-flex">
                <SectionIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{groupLabel}</span>
              </BreadcrumbItem>

              <BreadcrumbSeparator className="hidden text-muted-foreground/65 sm:inline-flex" />

              {subGroupLabel ? (
                <>
                  <BreadcrumbItem className="hidden shrink-0 items-center gap-1.5 text-muted-foreground md:inline-flex">
                    <span>{subGroupLabel}</span>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden text-muted-foreground/65 md:inline-flex" />
                </>
              ) : null}

              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="min-w-0">
                  <h1 className="m-0 inline-flex min-w-0 items-center gap-1.5 text-sm font-medium tracking-tight text-foreground">
                    <PageIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-foreground/80"
                    />
                    <span className="truncate">{pageLabel}</span>
                  </h1>
                </BreadcrumbPage>
              </BreadcrumbItem>

              {showEnvBadge ? (
                <BreadcrumbItem className="ml-1 hidden shrink-0 sm:inline-flex">
                  <Badge
                    variant="secondary"
                    className={cn(
                      'text-[11px] font-medium',
                      envMeta.isSynthetic
                        ? 'bg-[var(--warning-soft)] text-[var(--warning-soft-foreground)]'
                        : 'bg-accent text-accent-foreground',
                    )}
                  >
                    {envShortLabel}
                  </Badge>
                </BreadcrumbItem>
              ) : null}
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={t('topbar.openSearch')}
            onClick={onOpenSearch}
            className="hidden h-8 items-center gap-2 rounded-full border-0 bg-[var(--control-bg)] pr-1.5 pl-3 text-xs font-normal text-muted-foreground shadow-none hover:bg-[var(--control-bg-hover)] hover:text-foreground sm:mr-2 sm:inline-flex"
          >
            <IconSearch aria-hidden="true" data-icon="inline-start" />
            <span>{t('topbar.search')}</span>
            <Kbd className="rounded-full bg-card px-1.5 text-xs font-normal text-muted-foreground">
              ⌘K
            </Kbd>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('topbar.openSearch')}
                onClick={onOpenSearch}
                className={cn(ICON_BTN_CLASS, 'sm:hidden')}
              >
                <IconSearch aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t('topbar.searchTooltip')}
            </TooltipContent>
          </Tooltip>

          {onOpenPreferences ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  data-slot="topbar-preferences-trigger"
                  aria-label={t('topbar.preferences')}
                  onClick={onOpenPreferences}
                  className={ICON_BTN_CLASS}
                >
                  <IconSettings aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {t('topbar.preferences')}
              </TooltipContent>
            </Tooltip>
          ) : null}

          {onCycleTheme ? (
            <ThemeSwitcher
              themePreference={themePreference}
              onCycleTheme={onCycleTheme}
            />
          ) : null}

          <LanguageSwitcher variant="topbar" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={
                  isFullscreen
                    ? t('topbar.exitFullscreen')
                    : t('topbar.enterFullscreen')
                }
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
                className={ICON_BTN_CLASS}
              >
                {isFullscreen ? (
                  <IconMinimize aria-hidden="true" />
                ) : (
                  <IconMaximize aria-hidden="true" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {isFullscreen ? t('topbar.exitFullscreen') : t('topbar.fullscreen')}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('topbar.refreshData')}
                disabled={isInitialLoading}
                onClick={onRefresh}
                className={ICON_BTN_CLASS}
              >
                {isRefreshing || isInitialLoading ? (
                  <Spinner aria-label={t('topbar.refreshingData')} />
                ) : (
                  <IconReload aria-hidden="true" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t('topbar.refreshData')}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('topbar.lockScreen')}
                onClick={onOpenLock}
                className={ICON_BTN_CLASS}
              >
                <IconLock aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t('topbar.lockScreenTooltip')}
            </TooltipContent>
          </Tooltip>

          <UserAvatarMenu
            userName={userName}
            userEmail={userEmail}
            roleBadge={roleBadge}
            onOpenProfile={onOpenProfile ?? (() => onSelectView(fallbackProfileView))}
            onSignOut={onSignOut}
          />
        </div>
      </div>
    </header>
  );
}
