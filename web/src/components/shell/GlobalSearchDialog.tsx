import {
  IconArrowDown,
  IconArrowUp,
  IconCornerDownLeft,
  IconHistory,
  IconTrash,
} from '@tabler/icons-react';
import { useCallback, useMemo, useState } from 'react';
import type { DashboardFilters, DashboardView } from '@shared/dashboard';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { useSearchHistory } from '@/hooks/useSearchHistory';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { NAV_ITEMS } from '@/lib/navigation';
import { SearchQuickGroups } from './SearchQuickGroups';

export interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeView: DashboardView;
  allowedViews?: ReadonlySet<DashboardView>;
  filters: DashboardFilters;
  themePreference: ThemePreference;
  isMaximized: boolean;
  onSelectView: (view: DashboardView) => void;
  onChangeFilters: (patch: Partial<DashboardFilters>) => void;
  onResetFilters: () => void;
  onRefresh: () => void;
  onCycleTheme?: () => void;
  onOpenLock: () => void;
  onToggleMaximize: () => void;
  onCopyLink: () => void;
}

const NAV_BY_ID = new Map(NAV_ITEMS.map((item) => [item.id, item]));

const VIEW_KEYWORDS: Record<DashboardView, string[]> = {
  overview: ['overview', 'dashboard', 'home', 'kpi', 'mrr', '概览', '首页', '总览'],
  analytics: [
    'analytics',
    'traffic',
    'retention',
    'cohort',
    'channels',
    '分析',
    '留存',
    '渠道',
    '统计',
  ],
  profile: [
    'profile',
    'account',
    'personal',
    'password',
    'bio',
    'phone',
    'email',
    '个人中心',
    '基本信息',
    '修改密码',
    '个人介绍',
    '手机号',
  ],
  'system-users': [
    'users',
    'accounts',
    'operators',
    'members',
    'staff',
    'user management',
    '用户',
    '用户管理',
    '账号',
    '成员',
  ],
  'system-roles': [
    'roles',
    'rbac',
    'casbin',
    'permissions',
    'policies',
    'role management',
    '角色',
    '角色管理',
    '权限',
    '策略',
  ],
  'system-menus': [
    'menus',
    'routes',
    'navigation',
    'sidebar',
    'tree',
    'menu management',
    '菜单',
    '菜单管理',
    '路由',
    '导航',
  ],
  'system-departments': [
    'departments',
    'orgs',
    'organization',
    'teams',
    'structure',
    'dept',
    '部门',
    '部门管理',
    '组织',
    '架构',
  ],
  // <demos-only>
  components: ['components', 'kit', 'ui', 'hub', 'demo', '组件', '组件总览', '组件库'],
  'kit-forms': [
    'form',
    'schema',
    'schemaform',
    'checkbox',
    'radio',
    'switch',
    '表单',
    '声明式表单',
  ],
  'kit-inputs': [
    'input',
    'combobox',
    'tag',
    'otp',
    'slider',
    'keyvalue',
    'icon',
    'iconpicker',
    '高级输入',
    '下拉搜索',
    '验证码',
    '滑块',
    '图标',
  ],
  'kit-charts': [
    'charts',
    'recharts',
    'area',
    'bar',
    'line',
    'pie',
    'donut',
    'radar',
    'radial',
    '图表',
    '图表组件',
    '面积图',
    '柱状图',
    '折线图',
    '饼图',
    '雷达图',
  ],
  'kit-table': [
    'table',
    'datatable',
    'pagination',
    'actions',
    'actiongroup',
    '表格',
    '数据表格',
    '分页',
  ],
  'kit-display': [
    'display',
    'statcard',
    'countto',
    'description',
    'ellipsis',
    'timeline',
    'stepper',
    'json',
    'accordion',
    '详情',
    '统计',
    '时间轴',
    '步骤条',
  ],
  'kit-overlays': [
    'drawer',
    'modal',
    'dialog',
    'confirm',
    'popconfirm',
    'popover',
    'hovercard',
    'contextmenu',
    'toast',
    'badge',
    '弹窗',
    '抽屉',
    '右键菜单',
    '反馈',
  ],
  'kit-upload': ['upload', 'file', 'multipart', '上传', '文件上传'],
  'access-demo': [
    'access',
    'casbin',
    'rbac',
    'permission',
    'guard',
    'enforce',
    'auth',
    '权限演示',
    '访问控制',
    '角色切换',
    '鉴权',
  ],
  // </demos-only>
};

export function GlobalSearchDialog({
  open,
  onOpenChange,
  activeView,
  allowedViews,
  filters,
  themePreference,
  isMaximized,
  onSelectView,
  onChangeFilters,
  onResetFilters,
  onRefresh,
  onCycleTheme,
  onOpenLock,
  onToggleMaximize,
  onCopyLink,
}: GlobalSearchDialogProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const { history, pushHistory, clearHistory } = useSearchHistory();

  const visibleNavItems = useMemo(
    () =>
      allowedViews ? NAV_ITEMS.filter((item) => allowedViews.has(item.id)) : NAV_ITEMS,
    [allowedViews],
  );

  const visibleHistory = useMemo(
    () =>
      allowedViews ? history.filter((viewId) => allowedViews.has(viewId)) : history,
    [allowedViews, history],
  );

  const runAndClose = useCallback(
    (action: () => void) => {
      onOpenChange(false);
      setQuery('');
      action();
    },
    [onOpenChange],
  );

  const handleOpenChange = useCallback(
    (next: boolean) => {
      onOpenChange(next);
      if (!next) setQuery('');
    },
    [onOpenChange],
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t('search.title')}
      description={t('search.description')}
      className="sm:max-w-lg"
    >
      <Command>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder={t('search.placeholder')}
        />
        <CommandList className="max-h-80">
          <CommandEmpty className="py-8 text-xs text-muted-foreground">
            {t('search.empty')}
          </CommandEmpty>

          {!query.trim() && visibleHistory.length > 0 ? (
            <>
              <CommandGroup heading={t('search.recentViews')}>
                {visibleHistory.map((viewId) => {
                  const item = NAV_BY_ID.get(viewId);
                  if (!item) return null;
                  const label = t(item.labelKey);
                  const groupLabel = t(item.groupLabelKey);
                  return (
                    <CommandItem
                      key={`history-${item.id}`}
                      value={`history ${label} ${item.id}`}
                      onSelect={() =>
                        runAndClose(() => {
                          pushHistory(item.id);
                          onSelectView(item.id);
                        })
                      }
                    >
                      <IconHistory aria-hidden="true" />
                      <span>{label}</span>
                      <CommandShortcut>{groupLabel}</CommandShortcut>
                    </CommandItem>
                  );
                })}
                <CommandItem
                  value="clear recent history 清空历史"
                  onSelect={clearHistory}
                >
                  <IconTrash aria-hidden="true" />
                  <span className="text-muted-foreground">
                    {t('search.clearHistory')}
                  </span>
                </CommandItem>
              </CommandGroup>
              <CommandSeparator />
            </>
          ) : null}

          {visibleNavItems.length > 0 ? (
            <>
              <CommandGroup heading={t('search.pages')}>
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const label = t(item.labelKey);
                  const groupLabel = t(item.groupLabelKey);
                  return (
                    <CommandItem
                      key={item.id}
                      value={`${label} ${groupLabel} ${item.id}`}
                      keywords={VIEW_KEYWORDS[item.id]}
                      onSelect={() =>
                        runAndClose(() => {
                          pushHistory(item.id);
                          onSelectView(item.id);
                        })
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                      <CommandShortcut>
                        {item.id === activeView ? t('common.active') : groupLabel}
                      </CommandShortcut>
                    </CommandItem>
                  );
                })}
              </CommandGroup>

              <CommandSeparator />
            </>
          ) : null}

          <SearchQuickGroups
            filters={filters}
            themePreference={themePreference}
            isMaximized={isMaximized}
            onRun={runAndClose}
            onChangeFilters={onChangeFilters}
            onResetFilters={onResetFilters}
            onRefresh={onRefresh}
            onCycleTheme={onCycleTheme}
            onOpenLock={onOpenLock}
            onToggleMaximize={onToggleMaximize}
            onCopyLink={onCopyLink}
          />
        </CommandList>

        <div className="-mx-2.5 mt-2 -mb-2.5 flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs leading-none text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <Kbd>
                <IconCornerDownLeft aria-hidden="true" />
              </Kbd>
              <span>{t('search.footer.select')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <KbdGroup>
                <Kbd>
                  <IconArrowUp aria-hidden="true" />
                </Kbd>
                <Kbd>
                  <IconArrowDown aria-hidden="true" />
                </Kbd>
              </KbdGroup>
              <span>{t('search.footer.navigate')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Kbd>ESC</Kbd>
              <span>{t('search.footer.close')}</span>
            </span>
          </div>
          <span className="hidden text-[11px] sm:inline">
            {t('search.footer.brand')}
          </span>
        </div>
      </Command>
    </CommandDialog>
  );
}
