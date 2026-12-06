import {
  IconArrowBarToLeft,
  IconArrowBarToRight,
  IconArrowsHorizontal,
  IconClearAll,
  IconExternalLink,
  IconFocusCentered,
  IconLayoutGrid,
  IconMinimize,
  IconPin,
  IconPinnedOff,
  IconReload,
  IconX,
} from '@tabler/icons-react';
import { useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePointerDismissGuard } from '@/hooks/usePointerDismissGuard';
import { useI18n } from '@/i18n';
import { serializeUrlState } from '@/lib/filters';
import { DEFAULT_VIEW } from '@/lib/navigation';
import { getClosableTabs, type CloseTabScope } from '@/lib/openTabs';
import type { DashboardFilters, DashboardView } from '@/types/dashboard';

interface TabActionsProps {
  openTabs: readonly DashboardView[];
  pinnedTabs: readonly DashboardView[];
  activeView: DashboardView;
  filters: DashboardFilters;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isMaximized: boolean;
  onCloseTabs: (anchor: DashboardView, scope: CloseTabScope) => void;
  onTogglePin: (target: DashboardView) => void;
  onRefresh: () => void;
  onToggleMaximize: () => void;
}

const ACTION_BTN_CLASS =
  'h-full w-9 rounded-none border-0 border-l border-border text-muted-foreground hover:bg-muted/70 hover:text-foreground pointer-coarse:w-10';

export function TabActions({
  openTabs,
  pinnedTabs,
  activeView,
  filters,
  isInitialLoading,
  isRefreshing,
  isMaximized,
  onCloseTabs,
  onTogglePin,
  onRefresh,
  onToggleMaximize,
}: TabActionsProps) {
  const { t } = useI18n();
  const dismissGuard = usePointerDismissGuard();
  const isPermanentPin = activeView === DEFAULT_VIEW;
  const isActivePinned = isPermanentPin || pinnedTabs.includes(activeView);

  const canCloseCurrent =
    getClosableTabs(openTabs, pinnedTabs, activeView, 'current').length > 0;
  const canCloseLeft =
    getClosableTabs(openTabs, pinnedTabs, activeView, 'left').length > 0;
  const canCloseRight =
    getClosableTabs(openTabs, pinnedTabs, activeView, 'right').length > 0;
  const canCloseOthers =
    getClosableTabs(openTabs, pinnedTabs, activeView, 'others').length > 0;
  const canCloseAll =
    getClosableTabs(openTabs, pinnedTabs, activeView, 'all').length > 0;

  const handleOpenInNewWindow = useCallback(() => {
    const href = `${window.location.pathname}${serializeUrlState(activeView, filters)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  }, [activeView, filters]);

  return (
    <div className="open-tabs-actions">
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={ACTION_BTN_CLASS}
                aria-label={t('tabs.actions')}
                {...dismissGuard.triggerProps}
              >
                <IconLayoutGrid aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" sideOffset={6}>
            {t('tabs.actions')}
          </TooltipContent>
        </Tooltip>

        <DropdownMenuContent
          align="center"
          sideOffset={6}
          collisionPadding={8}
          {...dismissGuard.contentProps}
          className="w-48"
        >
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!canCloseCurrent}
              onSelect={() => onCloseTabs(activeView, 'current')}
            >
              <IconX aria-hidden="true" />
              <span>{t('tabs.action.close')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={isPermanentPin}
              onSelect={() => onTogglePin(activeView)}
            >
              {isActivePinned && !isPermanentPin ? (
                <IconPinnedOff aria-hidden="true" />
              ) : (
                <IconPin aria-hidden="true" />
              )}
              <span>
                {isActivePinned && !isPermanentPin
                  ? t('tabs.action.unpin')
                  : t('tabs.action.pin')}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onToggleMaximize}>
              {isMaximized ? (
                <IconMinimize aria-hidden="true" />
              ) : (
                <IconFocusCentered aria-hidden="true" />
              )}
              <span>
                {isMaximized ? t('tabs.action.restore') : t('tabs.action.maximize')}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isInitialLoading} onSelect={onRefresh}>
              <IconReload aria-hidden="true" />
              <span>{t('tabs.action.reload')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleOpenInNewWindow}>
              <IconExternalLink aria-hidden="true" />
              <span>{t('tabs.action.openInNewTab')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!canCloseLeft}
              onSelect={() => onCloseTabs(activeView, 'left')}
            >
              <IconArrowBarToLeft aria-hidden="true" />
              <span>{t('tabs.action.closeLeft')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!canCloseRight}
              onSelect={() => onCloseTabs(activeView, 'right')}
            >
              <IconArrowBarToRight aria-hidden="true" />
              <span>{t('tabs.action.closeRight')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!canCloseOthers}
              onSelect={() => onCloseTabs(activeView, 'others')}
            >
              <IconArrowsHorizontal aria-hidden="true" />
              <span>{t('tabs.action.closeOthers')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!canCloseAll}
              onSelect={() => onCloseTabs(activeView, 'all')}
            >
              <IconClearAll aria-hidden="true" />
              <span>{t('tabs.action.closeAll')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={ACTION_BTN_CLASS}
            aria-label={t('topbar.refreshData')}
            disabled={isInitialLoading}
            onClick={onRefresh}
          >
            {isRefreshing || isInitialLoading ? (
              <Spinner aria-label={t('topbar.refreshingData')} />
            ) : (
              <IconReload aria-hidden="true" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" sideOffset={6}>
          {t('topbar.refreshData')}
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={ACTION_BTN_CLASS}
            aria-label={
              isMaximized ? t('tabs.action.restore') : t('tabs.action.maximize')
            }
            aria-pressed={isMaximized}
            onClick={onToggleMaximize}
          >
            {isMaximized ? (
              <IconMinimize aria-hidden="true" />
            ) : (
              <IconFocusCentered aria-hidden="true" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" sideOffset={6}>
          {isMaximized
            ? t('tabs.action.restoreTooltip')
            : t('tabs.action.maximizeTooltip')}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
