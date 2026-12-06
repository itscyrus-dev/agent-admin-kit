import {
  IconChartBar,
  IconChevronDown,
  IconLayoutSidebar,
  IconShieldCheck,
  IconX,
} from '@tabler/icons-react';
import { Fragment, useId, useMemo, useState } from 'react';
import type { DashboardView } from '@shared/dashboard';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/i18n';
import {
  NAV_GROUPS,
  NAV_ITEMS,
  NAV_SUB_GROUPS,
  type NavGroup,
  type NavItemConfig,
  type NavSubGroup,
  type NavSubGroupConfig,
} from '@/lib/navigation';
import { cn } from '@/lib/utils';

interface SidebarNavProps {
  activeView: DashboardView;
  allowedViews?: ReadonlySet<DashboardView>;
  onSelectView: (view: DashboardView) => void;
}

export function SidebarNav({
  activeView,
  allowedViews,
  onSelectView,
}: SidebarNavProps) {
  const { t } = useI18n();
  const { isMobile, state, toggleSidebar, setOpenMobile } = useSidebar();
  const navId = useId();
  const collapsed = !isMobile && state === 'collapsed';

  // Default expanded: ['dashboard', 'system', 'demos']; track user-collapsed groups & sub-groups.
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<NavGroup>>(
    () => new Set(),
  );
  const [collapsedSubGroups, setCollapsedSubGroups] = useState<
    ReadonlySet<NavSubGroup>
  >(() => new Set());

  type GroupEntry =
    | { kind: 'item'; item: NavItemConfig }
    | { kind: 'subGroup'; subGroup: NavSubGroupConfig; items: NavItemConfig[] };

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => {
        const items = NAV_ITEMS.filter(
          (item) =>
            item.group === group.id && (!allowedViews || allowedViews.has(item.id)),
        );
        const entries: GroupEntry[] = [];
        const seenSubGroups = new Set<NavSubGroup>();
        for (const item of items) {
          if (!item.subGroup) {
            entries.push({ kind: 'item', item });
            continue;
          }
          if (seenSubGroups.has(item.subGroup)) continue;
          seenSubGroups.add(item.subGroup);
          const subGroupMeta = NAV_SUB_GROUPS.find((sg) => sg.id === item.subGroup);
          if (!subGroupMeta) continue;
          entries.push({
            kind: 'subGroup',
            subGroup: subGroupMeta,
            items: items.filter((candidate) => candidate.subGroup === item.subGroup),
          });
        }
        return {
          ...group,
          items,
          entries,
        };
      }).filter((group) => group.items.length > 0),
    [allowedViews],
  );

  const handleNavigate = (view: DashboardView) => {
    onSelectView(view);
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const toggleGroup = (groupId: NavGroup) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const toggleSubGroup = (subGroupId: NavSubGroup) => {
    setCollapsedSubGroups((prev) => {
      const next = new Set(prev);
      if (next.has(subGroupId)) {
        next.delete(subGroupId);
      } else {
        next.add(subGroupId);
      }
      return next;
    });
  };

  return (
    <Sidebar side="left" variant="sidebar" collapsible="icon">
      <SidebarHeader className="h-[50px] flex-row items-center justify-between border-b border-sidebar-border px-2.5 py-0">
        <div className="flex min-w-0 items-center gap-2.5 overflow-hidden">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <IconChartBar className="size-4" />
          </span>
          <span className="truncate text-base font-semibold tracking-tight whitespace-nowrap text-sidebar-foreground transition-opacity duration-150 group-data-[collapsible=icon]:opacity-0">
            {t('brand.name')}
          </span>
          <span className="visually-hidden group-data-[state=expanded]:hidden">
            {t('brand.name')}
          </span>
        </div>

        {isMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('sidebar.close')}
            onClick={() => setOpenMobile(false)}
            className="touch-target rounded-full text-muted-foreground hover:text-foreground"
          >
            <IconX aria-hidden="true" />
          </Button>
        ) : null}
      </SidebarHeader>

      <SidebarContent
        aria-label={isMobile ? t('sidebar.mobileLabel') : t('sidebar.primaryLabel')}
        className="py-2"
      >
        {collapsed ? (
          <div className="flex flex-col gap-1 py-1">
            {visibleGroups.map((group, groupIndex) => (
              <Fragment key={group.id}>
                {groupIndex > 0 ? <SidebarSeparator className="mx-2.5 my-1" /> : null}
                <SidebarGroup className="px-2.5 py-0.5">
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeView === item.id;
                        const label = t(item.labelKey);

                        return (
                          <SidebarMenuItem key={item.id}>
                            <SidebarMenuButton
                              type="button"
                              isActive={isActive}
                              tooltip={label}
                              aria-label={label}
                              aria-current={isActive ? 'page' : undefined}
                              onClick={() => handleNavigate(item.id)}
                              className={cn(
                                'group/nav-item touch-target size-9! cursor-pointer rounded-lg border-0 px-2.5! py-0! transition-[background-color,color] duration-150',
                                isActive
                                  ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)] hover:bg-[var(--selected-bg)] hover:text-[var(--selected-foreground)]'
                                  : 'font-normal text-sidebar-foreground hover:bg-muted hover:text-sidebar-foreground',
                              )}
                            >
                              <Icon
                                aria-hidden="true"
                                className={cn(
                                  'size-4 shrink-0 transition-transform duration-250 ease-out group-hover/nav-item:scale-120 motion-reduce:transition-none motion-reduce:group-hover/nav-item:scale-100',
                                  isActive
                                    ? 'text-[var(--selected-foreground)]'
                                    : 'text-sidebar-foreground',
                                )}
                              />
                              <span className="sr-only">{label}</span>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </Fragment>
            ))}
          </div>
        ) : (
          <SidebarGroup className="px-2.5 py-1.5">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {visibleGroups.map((group) => {
                  const GroupIcon = group.icon;
                  const groupLabel = t(group.labelKey);
                  const isExpanded = !collapsedGroups.has(group.id);
                  const hasActiveChild = group.items.some(
                    (item) => item.id === activeView,
                  );
                  const panelId = `${navId}-group-${group.id}`;

                  return (
                    <SidebarMenuItem key={group.id}>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={panelId}
                        onClick={() => toggleGroup(group.id)}
                        className={cn(
                          'group/nav-item touch-target flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-3 text-sm transition-[background-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
                          hasActiveChild && !isExpanded
                            ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)]'
                            : hasActiveChild
                              ? 'font-medium text-sidebar-foreground hover:bg-muted'
                              : 'font-normal text-sidebar-foreground hover:bg-muted',
                        )}
                      >
                        <GroupIcon
                          aria-hidden="true"
                          className={cn(
                            'size-4 shrink-0 transition-transform duration-250 ease-out group-hover/nav-item:scale-120 motion-reduce:transition-none motion-reduce:group-hover/nav-item:scale-100',
                            hasActiveChild && !isExpanded
                              ? 'text-[var(--selected-foreground)]'
                              : 'text-sidebar-foreground',
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">
                          {groupLabel}
                        </span>
                        <IconChevronDown
                          aria-hidden="true"
                          className={cn(
                            'size-3.5 shrink-0 text-sidebar-foreground/70 transition-transform duration-200 motion-reduce:transition-none',
                            isExpanded ? 'rotate-180' : 'rotate-0',
                          )}
                        />
                      </button>

                      <div
                        id={panelId}
                        inert={!isExpanded || undefined}
                        aria-hidden={!isExpanded || undefined}
                        className={cn(
                          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                          isExpanded
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'grid-rows-[0fr] opacity-0',
                        )}
                      >
                        <div className="overflow-hidden">
                          <ul className="mt-0.5 flex flex-col gap-0.5">
                            {group.entries.map((entry) => {
                              if (entry.kind === 'item') {
                                const { item } = entry;
                                const Icon = item.icon;
                                const isActive = activeView === item.id;
                                const label = t(item.labelKey);

                                return (
                                  <li key={item.id} className="min-w-0">
                                    <SidebarMenuButton
                                      type="button"
                                      isActive={isActive}
                                      aria-label={label}
                                      aria-current={isActive ? 'page' : undefined}
                                      onClick={() => handleNavigate(item.id)}
                                      className={cn(
                                        'group/nav-item touch-target h-9 w-full cursor-pointer gap-2.5 rounded-lg border-0 py-0 pr-3 pl-8 text-sm transition-[background-color,color] duration-150',
                                        isActive
                                          ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)] hover:bg-[var(--selected-bg)] hover:text-[var(--selected-foreground)]'
                                          : 'font-normal text-sidebar-foreground hover:bg-muted hover:text-sidebar-foreground',
                                      )}
                                    >
                                      <Icon
                                        aria-hidden="true"
                                        className={cn(
                                          'size-4 shrink-0 transition-transform duration-250 ease-out group-hover/nav-item:scale-120 motion-reduce:transition-none motion-reduce:group-hover/nav-item:scale-100',
                                          isActive
                                            ? 'text-[var(--selected-foreground)]'
                                            : 'text-sidebar-foreground',
                                        )}
                                      />
                                      <span className="truncate whitespace-nowrap">
                                        {label}
                                      </span>
                                    </SidebarMenuButton>
                                  </li>
                                );
                              }

                              const SubIcon = entry.subGroup.icon;
                              const subLabel = t(entry.subGroup.labelKey);
                              const isSubExpanded = !collapsedSubGroups.has(
                                entry.subGroup.id,
                              );
                              const hasSubActive = entry.items.some(
                                (item) => item.id === activeView,
                              );
                              const subPanelId = `${navId}-subgroup-${entry.subGroup.id}`;

                              return (
                                <li key={entry.subGroup.id} className="min-w-0">
                                  <button
                                    type="button"
                                    aria-expanded={isSubExpanded}
                                    aria-controls={subPanelId}
                                    onClick={() => toggleSubGroup(entry.subGroup.id)}
                                    className={cn(
                                      'group/nav-item touch-target flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 pr-3 pl-8 text-sm transition-[background-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
                                      hasSubActive && !isSubExpanded
                                        ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)]'
                                        : hasSubActive
                                          ? 'font-medium text-sidebar-foreground hover:bg-muted'
                                          : 'font-normal text-sidebar-foreground/90 hover:bg-muted',
                                    )}
                                  >
                                    <SubIcon
                                      aria-hidden="true"
                                      className={cn(
                                        'size-4 shrink-0 transition-transform duration-250 ease-out group-hover/nav-item:scale-120 motion-reduce:transition-none motion-reduce:group-hover/nav-item:scale-100',
                                        hasSubActive && !isSubExpanded
                                          ? 'text-[var(--selected-foreground)]'
                                          : 'text-sidebar-foreground/80',
                                      )}
                                    />
                                    <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">
                                      {subLabel}
                                    </span>
                                    <IconChevronDown
                                      aria-hidden="true"
                                      className={cn(
                                        'size-3.5 shrink-0 text-sidebar-foreground/60 transition-transform duration-200 motion-reduce:transition-none',
                                        isSubExpanded ? 'rotate-180' : 'rotate-0',
                                      )}
                                    />
                                  </button>

                                  <div
                                    id={subPanelId}
                                    inert={!isSubExpanded || undefined}
                                    aria-hidden={!isSubExpanded || undefined}
                                    className={cn(
                                      'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                                      isSubExpanded
                                        ? 'grid-rows-[1fr] opacity-100'
                                        : 'grid-rows-[0fr] opacity-0',
                                    )}
                                  >
                                    <div className="overflow-hidden">
                                      <ul className="mt-0.5 flex flex-col gap-0.5">
                                        {entry.items.map((item) => {
                                          const Icon = item.icon;
                                          const isActive = activeView === item.id;
                                          const label = t(item.labelKey);

                                          return (
                                            <li key={item.id} className="min-w-0">
                                              <SidebarMenuButton
                                                type="button"
                                                isActive={isActive}
                                                aria-label={label}
                                                aria-current={
                                                  isActive ? 'page' : undefined
                                                }
                                                onClick={() => handleNavigate(item.id)}
                                                className={cn(
                                                  'group/nav-item touch-target h-9 w-full cursor-pointer gap-2.5 rounded-lg border-0 py-0 pr-3 pl-12 text-[13px] transition-[background-color,color] duration-150',
                                                  isActive
                                                    ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)] hover:bg-[var(--selected-bg)] hover:text-[var(--selected-foreground)]'
                                                    : 'font-normal text-sidebar-foreground/90 hover:bg-muted hover:text-sidebar-foreground',
                                                )}
                                              >
                                                <Icon
                                                  aria-hidden="true"
                                                  className={cn(
                                                    'size-3.5 shrink-0 transition-transform duration-250 ease-out group-hover/nav-item:scale-120 motion-reduce:transition-none motion-reduce:group-hover/nav-item:scale-100',
                                                    isActive
                                                      ? 'text-[var(--selected-foreground)]'
                                                      : 'text-sidebar-foreground/80',
                                                  )}
                                                />
                                                <span className="truncate whitespace-nowrap">
                                                  {label}
                                                </span>
                                              </SidebarMenuButton>
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-2.5 py-2.5">
        {isMobile ? (
          <div className="flex items-center gap-2 px-1.5 py-1 text-xs text-muted-foreground">
            <IconShieldCheck
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <span className="truncate">{t('sidebar.footerBadge')}</span>
          </div>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={collapsed ? t('sidebar.expand') : t('sidebar.collapse')}
                aria-expanded={!collapsed}
                onClick={toggleSidebar}
                className="touch-target ml-auto size-9 rounded-full border-0 bg-[var(--sidebar-control-bg)] text-muted-foreground shadow-none hover:bg-[var(--sidebar-control-hover)] hover:text-foreground"
              >
                <IconLayoutSidebar aria-hidden="true" className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" sideOffset={8}>
              {collapsed ? t('sidebar.expand') : t('sidebar.collapse')}
            </TooltipContent>
          </Tooltip>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
