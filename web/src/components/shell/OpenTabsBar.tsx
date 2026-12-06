import { IconPin, IconX } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { serializeUrlState } from '@/lib/filters';
import { DEFAULT_VIEW, getNavItem } from '@/lib/navigation';
import type { CloseTabScope } from '@/lib/openTabs';
import type { DashboardFilters, DashboardView } from '@shared/dashboard';
import { TabActions } from './TabActions';

interface OpenTabsBarProps {
  openTabs: readonly DashboardView[];
  pinnedTabs: readonly DashboardView[];
  activeView: DashboardView;
  filters: DashboardFilters;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isMaximized: boolean;
  onSelectView: (view: DashboardView) => void;
  onCloseTabs: (anchor: DashboardView, scope: CloseTabScope) => void;
  onTogglePin: (target: DashboardView) => void;
  onRefresh: () => void;
  onToggleMaximize: () => void;
}

export function OpenTabsBar({
  openTabs,
  pinnedTabs,
  activeView,
  filters,
  isInitialLoading,
  isRefreshing,
  isMaximized,
  onSelectView,
  onCloseTabs,
  onTogglePin,
  onRefresh,
  onToggleMaximize,
}: OpenTabsBarProps) {
  const { t } = useI18n();
  const listRef = useRef<HTMLUListElement>(null);
  const activeIndex = openTabs.indexOf(activeView);

  useEffect(() => {
    const list = listRef.current;
    if (!list || activeIndex < 0) return;

    const reveal = () => {
      list.children.item(activeIndex)?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    };

    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeIndex, openTabs.length]);

  return (
    <nav className="open-tabs-bar shrink-0" aria-label={t('tabs.openTabsLabel')}>
      <div className="open-tabs-scroller">
        <ul ref={listRef} className="open-tabs-list">
          {openTabs.map((viewId) => {
            const meta = getNavItem(viewId);
            const Icon = meta.icon;
            const label = t(meta.labelKey);
            const isActive = viewId === activeView;
            const isPermanentPin = viewId === DEFAULT_VIEW;
            const isPinned = isPermanentPin || pinnedTabs.includes(viewId);
            const href = `${window.location.pathname}${serializeUrlState(viewId, filters)}`;

            return (
              <li
                key={viewId}
                data-view={viewId}
                data-active={isActive ? 'true' : 'false'}
                data-pinned={isPinned ? 'true' : 'false'}
                className="open-tab"
              >
                <a
                  href={href}
                  className="open-tab-link relative z-10 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    if (
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey &&
                      e.button === 0
                    ) {
                      e.preventDefault();
                      onSelectView(viewId);
                    }
                  }}
                >
                  <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                  <span>{label}</span>
                </a>

                {isPermanentPin ? (
                  <span
                    className="open-tab-pin-badge relative z-10 inline-flex items-center text-muted-foreground/75"
                    aria-hidden="true"
                  >
                    <IconPin className="size-3 shrink-0" />
                  </span>
                ) : isPinned ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="open-tab-pin relative z-10 size-5 shrink-0 rounded-full border-0 p-0 text-primary hover:bg-foreground/10 pointer-coarse:size-7"
                    aria-label={t('tabs.unpin', { label })}
                    onClick={() => onTogglePin(viewId)}
                  >
                    <IconPin aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="open-tab-close relative z-10 size-5 shrink-0 rounded-full border-0 p-0 text-muted-foreground hover:bg-foreground/10 hover:text-foreground pointer-coarse:size-7"
                    aria-label={t('tabs.closeTab', { label })}
                    onClick={() => onCloseTabs(viewId, 'current')}
                  >
                    <IconX aria-hidden="true" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <TabActions
        openTabs={openTabs}
        pinnedTabs={pinnedTabs}
        activeView={activeView}
        filters={filters}
        isInitialLoading={isInitialLoading}
        isRefreshing={isRefreshing}
        isMaximized={isMaximized}
        onCloseTabs={onCloseTabs}
        onTogglePin={onTogglePin}
        onRefresh={onRefresh}
        onToggleMaximize={onToggleMaximize}
      />
    </nav>
  );
}
