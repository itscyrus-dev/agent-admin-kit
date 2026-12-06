import {
  IconBook2,
  IconBuildingCommunity,
  IconChartBar,
  IconComponents,
  IconHome,
  IconKey,
  IconLayoutDashboard,
  IconListTree,
  IconPuzzle,
  IconSettings,
  IconShieldLock,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import type { PermissionCode } from '@shared/auth';
import type { DashboardView } from '@shared/dashboard';

export type NavGroup = 'dashboard' | 'system' | 'demos';
export type NavGroupLabelKey = `nav.group.${NavGroup}`;
export type NavLabelKey = `nav.${DashboardView}.label`;
export type NavTitleKey = `nav.${DashboardView}.title`;

export interface NavGroupConfig {
  id: NavGroup;
  labelKey: NavGroupLabelKey;
  icon: Icon;
}

export interface NavItemConfig {
  id: DashboardView;
  labelKey: NavLabelKey;
  titleKey: NavTitleKey;
  label: string;
  title: string;
  group: NavGroup;
  groupLabelKey: NavGroupLabelKey;
  groupIcon: Icon;
  icon: Icon;
  permission: PermissionCode;
}

export const NAV_GROUPS: readonly NavGroupConfig[] = [
  {
    id: 'dashboard',
    labelKey: 'nav.group.dashboard',
    icon: IconLayoutDashboard,
  },
  {
    id: 'system',
    labelKey: 'nav.group.system',
    icon: IconSettings,
  },
  {
    id: 'demos',
    labelKey: 'nav.group.demos',
    icon: IconComponents,
  },
] as const;

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'overview',
    labelKey: 'nav.overview.label',
    titleKey: 'nav.overview.title',
    label: 'Overview',
    title: 'Executive Overview',
    group: 'dashboard',
    groupLabelKey: 'nav.group.dashboard',
    groupIcon: IconLayoutDashboard,
    icon: IconHome,
    permission: 'dashboard:overview:view',
  },
  {
    id: 'analytics',
    labelKey: 'nav.analytics.label',
    titleKey: 'nav.analytics.title',
    label: 'Analytics',
    title: 'Traffic & Cohort Analytics',
    group: 'dashboard',
    groupLabelKey: 'nav.group.dashboard',
    groupIcon: IconLayoutDashboard,
    icon: IconChartBar,
    permission: 'dashboard:analytics:view',
  },
  {
    id: 'system-users',
    labelKey: 'nav.system-users.label',
    titleKey: 'nav.system-users.title',
    label: 'Users',
    title: 'User Management',
    group: 'system',
    groupLabelKey: 'nav.group.system',
    groupIcon: IconSettings,
    icon: IconUsers,
    permission: 'system:user:read',
  },
  {
    id: 'system-roles',
    labelKey: 'nav.system-roles.label',
    titleKey: 'nav.system-roles.title',
    label: 'Roles & RBAC',
    title: 'Roles & Casbin Policies',
    group: 'system',
    groupLabelKey: 'nav.group.system',
    groupIcon: IconSettings,
    icon: IconShieldLock,
    permission: 'system:role:read',
  },
  {
    id: 'system-menus',
    labelKey: 'nav.system-menus.label',
    titleKey: 'nav.system-menus.title',
    label: 'Menus',
    title: 'Menu & Route Permissions',
    group: 'system',
    groupLabelKey: 'nav.group.system',
    groupIcon: IconSettings,
    icon: IconListTree,
    permission: 'system:menu:read',
  },
  {
    id: 'system-departments',
    labelKey: 'nav.system-departments.label',
    titleKey: 'nav.system-departments.title',
    label: 'Departments',
    title: 'Organization & Departments',
    group: 'system',
    groupLabelKey: 'nav.group.system',
    groupIcon: IconSettings,
    icon: IconBuildingCommunity,
    permission: 'system:dept:read',
  },
  {
    id: 'system-dicts',
    labelKey: 'nav.system-dicts.label',
    titleKey: 'nav.system-dicts.title',
    label: 'Dictionaries',
    title: 'System Dictionaries',
    group: 'system',
    groupLabelKey: 'nav.group.system',
    groupIcon: IconSettings,
    icon: IconBook2,
    permission: 'system:dict:read',
  },
  {
    id: 'components',
    labelKey: 'nav.components.label',
    titleKey: 'nav.components.title',
    label: 'Components Kit',
    title: 'UI Components & Upload Kit',
    group: 'demos',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconPuzzle,
    permission: 'demo:components:view',
  },
  {
    id: 'access-demo',
    labelKey: 'nav.access-demo.label',
    titleKey: 'nav.access-demo.title',
    label: 'Access Control',
    title: 'RBAC & Casbin Playground',
    group: 'demos',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconKey,
    permission: 'demo:access:view',
  },
] as const;

const VALID_VIEWS = new Set<string>(NAV_ITEMS.map((item) => item.id));

export const DEFAULT_VIEW: DashboardView = 'overview';

export function isDashboardView(
  value: string | null | undefined,
): value is DashboardView {
  return typeof value === 'string' && VALID_VIEWS.has(value);
}

export function getNavItem(view: DashboardView): NavItemConfig {
  return NAV_ITEMS.find((item) => item.id === view) ?? NAV_ITEMS[0]!;
}

export function getNavGroup(group: NavGroup): NavGroupConfig {
  return NAV_GROUPS.find((item) => item.id === group) ?? NAV_GROUPS[0]!;
}

export function getRequiredPermission(view: DashboardView): PermissionCode {
  return getNavItem(view).permission;
}

export function getNavLabelKey(view: DashboardView): NavLabelKey {
  return `nav.${view}.label`;
}

export function getNavTitleKey(view: DashboardView): NavTitleKey {
  return `nav.${view}.title`;
}
