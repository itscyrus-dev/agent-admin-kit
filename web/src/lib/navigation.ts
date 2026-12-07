import {
  IconBuildingCommunity,
  IconChartBar,
  IconHome,
  IconLayoutDashboard,
  IconLayoutList,
  IconListTree,
  IconSettings,
  IconShieldLock,
  IconUserCircle,
  IconUsers,
  // <demos-only>
  IconAdjustments,
  IconBellRinging,
  IconChartArea,
  IconComponents,
  IconForms,
  IconKey,
  IconLayoutGrid,
  IconListDetails,
  IconPuzzle,
  IconTable,
  IconUpload,
  // </demos-only>
  type Icon,
} from '@tabler/icons-react';
import type { PermissionCode } from '@shared/auth';
import type { DashboardView } from '@shared/dashboard';

// <demos-only:replace with="export type NavGroup = 'dashboard' | 'system' | 'account';">
export type NavGroup = 'dashboard' | 'system' | 'account' | 'demos';
// </demos-only:replace>
// <demos-only:replace with="export type NavSubGroup = never;">
export type NavSubGroup = 'forms' | 'data' | 'feedback';
// </demos-only:replace>
export type NavGroupLabelKey = `nav.group.${NavGroup}`;
export type NavSubGroupLabelKey = `nav.subGroup.${NavSubGroup}`;
export type NavLabelKey = `nav.${DashboardView}.label`;
export type NavTitleKey = `nav.${DashboardView}.title`;

export interface NavGroupConfig {
  id: NavGroup;
  labelKey: NavGroupLabelKey;
  icon: Icon;
}

export interface NavSubGroupConfig {
  id: NavSubGroup;
  group: NavGroup;
  labelKey: NavSubGroupLabelKey;
  icon: Icon;
}

export interface NavItemConfig {
  id: DashboardView;
  labelKey: NavLabelKey;
  titleKey: NavTitleKey;
  label: string;
  title: string;
  group: NavGroup;
  subGroup?: NavSubGroup;
  groupLabelKey: NavGroupLabelKey;
  groupIcon: Icon;
  icon: Icon;
  permission?: PermissionCode;
  hiddenInSidebar?: boolean;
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
    id: 'account',
    labelKey: 'nav.group.account',
    icon: IconUserCircle,
  },
  // <demos-only>
  {
    id: 'demos',
    labelKey: 'nav.group.demos',
    icon: IconComponents,
  },
  // </demos-only>
] as const;

export const NAV_SUB_GROUPS: readonly NavSubGroupConfig[] = [
  // <demos-only>
  {
    id: 'forms',
    group: 'demos',
    labelKey: 'nav.subGroup.forms',
    icon: IconForms,
  },
  {
    id: 'data',
    group: 'demos',
    labelKey: 'nav.subGroup.data',
    icon: IconChartArea,
  },
  {
    id: 'feedback',
    group: 'demos',
    labelKey: 'nav.subGroup.feedback',
    icon: IconBellRinging,
  },
  // </demos-only>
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
    id: 'profile',
    labelKey: 'nav.profile.label',
    titleKey: 'nav.profile.title',
    label: 'Profile',
    title: 'Personal Center',
    group: 'account',
    groupLabelKey: 'nav.group.account',
    groupIcon: IconUserCircle,
    icon: IconUserCircle,
    hiddenInSidebar: true,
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
  // <demos-only>
  {
    id: 'components',
    labelKey: 'nav.components.label',
    titleKey: 'nav.components.title',
    label: 'Kit Overview',
    title: 'Components & Pattern Hub',
    group: 'demos',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconLayoutGrid,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-forms',
    labelKey: 'nav.kit-forms.label',
    titleKey: 'nav.kit-forms.title',
    label: 'Schema Form',
    title: 'Declarative SchemaForm & Controls',
    group: 'demos',
    subGroup: 'forms',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconForms,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-inputs',
    labelKey: 'nav.kit-inputs.label',
    titleKey: 'nav.kit-inputs.title',
    label: 'Advanced Inputs',
    title: 'Combobox, TagInput, OTP, Slider & IconPicker',
    group: 'demos',
    subGroup: 'forms',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconAdjustments,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-charts',
    labelKey: 'nav.kit-charts.label',
    titleKey: 'nav.kit-charts.title',
    label: 'Charts',
    title: 'Theme-Aware Recharts & shadcn Charts',
    group: 'demos',
    subGroup: 'data',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconChartArea,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-table',
    labelKey: 'nav.kit-table.label',
    titleKey: 'nav.kit-table.title',
    label: 'Data Table',
    title: 'DataTable, Pagination & Row Actions',
    group: 'demos',
    subGroup: 'data',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconTable,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-display',
    labelKey: 'nav.kit-display.label',
    titleKey: 'nav.kit-display.title',
    label: 'Display & Details',
    title: 'StatCard, DescriptionList, Timeline & Stepper',
    group: 'demos',
    subGroup: 'data',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconListDetails,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-overlays',
    labelKey: 'nav.kit-overlays.label',
    titleKey: 'nav.kit-overlays.title',
    label: 'Overlays & Feedback',
    title: 'Drawers, Dialogs, ContextMenu & Badges',
    group: 'demos',
    subGroup: 'feedback',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconPuzzle,
    permission: 'demo:components:view',
  },
  {
    id: 'kit-upload',
    labelKey: 'nav.kit-upload.label',
    titleKey: 'nav.kit-upload.title',
    label: 'File Upload',
    title: 'Multipart File Uploader & Preview',
    group: 'demos',
    subGroup: 'feedback',
    groupLabelKey: 'nav.group.demos',
    groupIcon: IconComponents,
    icon: IconUpload,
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
    permission: 'system:rbac:inspect',
  },
  // </demos-only>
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

export function getNavSubGroup(
  subGroup: NavSubGroup | undefined,
): NavSubGroupConfig | undefined {
  if (!subGroup) return undefined;
  return NAV_SUB_GROUPS.find((item) => item.id === subGroup);
}

export function getRequiredPermission(view: DashboardView): PermissionCode | undefined {
  return getNavItem(view).permission;
}

export function getNavLabelKey(view: DashboardView): NavLabelKey {
  return `nav.${view}.label`;
}

export function getNavTitleKey(view: DashboardView): NavTitleKey {
  return `nav.${view}.title`;
}

export const KIT_ICON_MAP = {
  layoutList: IconLayoutList,
} as const;
