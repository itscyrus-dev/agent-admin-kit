import {
  IconAlertCircle,
  IconEdit,
  IconPlus,
  IconReload,
  IconShieldCheck,
  IconTrash,
} from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  createRoleSchema,
  updateRoleSchema,
  type CasbinPoliciesSnapshot,
  type EntityStatus,
  type MenuNode,
  type SystemRole,
} from '@shared/rbac';
import { AccessControl, useAccess, useAuth } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import {
  createDataTableColumnHelper,
  CrudModal,
  CrudSearchForm,
  CrudSearchSelect,
  DataTable,
  PermissionTree,
  Popconfirm,
  StatusBadge,
  type CrudSearchField,
  type DataTableLabels,
  type PermissionTreeLabels,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { menusApi, rbacApi, rolesApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

interface RoleFormState {
  code: string;
  name: string;
  description: string;
  status: EntityStatus;
}

const LOAD_ERROR_FALLBACK = '__LOAD_FAILED__';
const roleColumnHelper = createDataTableColumnHelper<SystemRole>();

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function createEmptyRoleForm(): RoleFormState {
  return {
    code: '',
    name: '',
    description: '',
    status: 'active',
  };
}

export function SystemRolesPage() {
  const { locale, formatInt, t } = useI18n();
  const { refreshProfile } = useAuth();
  const { hasPermission } = useAccess();
  const { showToast, updateToast } = useToast();
  const idPrefix = useId();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EntityStatus>('all');
  const [searchOpen, setSearchOpen] = useState(true);
  const [casbinDrawerOpen, setCasbinDrawerOpen] = useState(false);
  const [rolesReloadToken, setRolesReloadToken] = useState(0);
  const [casbinReloadToken, setCasbinReloadToken] = useState(0);

  const [roles, setRoles] = useState<SystemRole[]>([]);
  const [rolesLoadError, setRolesLoadError] = useState<string | null>(null);
  const [loadedRolesKey, setLoadedRolesKey] = useState('');

  const [menuTree, setMenuTree] = useState<MenuNode[]>([]);
  const [casbinSnapshot, setCasbinSnapshot] = useState<CasbinPoliciesSnapshot | null>(
    null,
  );
  const [casbinLoadError, setCasbinLoadError] = useState<string | null>(null);
  const [loadedCasbinKey, setLoadedCasbinKey] = useState('');

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SystemRole | null>(null);
  const [roleForm, setRoleForm] = useState<RoleFormState>(createEmptyRoleForm);
  const [roleFormError, setRoleFormError] = useState<string | null>(null);
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  const [permRole, setPermRole] = useState<SystemRole | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [permError, setPermError] = useState<string | null>(null);
  const [permSubmitting, setPermSubmitting] = useState(false);

  const canReadMenus = hasPermission('system:menu:read');
  const canInspectRbac = hasPermission('system:rbac:inspect');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const rolesQueryKey = useMemo(
    () => JSON.stringify([debouncedKeyword, statusFilter, rolesReloadToken]),
    [debouncedKeyword, statusFilter, rolesReloadToken],
  );
  const rolesLoading = loadedRolesKey !== rolesQueryKey;

  const casbinQueryKey = String(casbinReloadToken);
  const casbinLoading = loadedCasbinKey !== casbinQueryKey;

  useEffect(() => {
    let cancelled = false;

    async function fetchRoles() {
      try {
        const result = await rolesApi.list({
          keyword: debouncedKeyword || undefined,
          status: statusFilter,
        });
        if (cancelled) return;
        setRoles(result);
        setRolesLoadError(null);
      } catch (error) {
        if (cancelled) return;
        setRolesLoadError(
          error instanceof HttpApiError && error.message
            ? error.message
            : LOAD_ERROR_FALLBACK,
        );
      } finally {
        if (!cancelled) {
          setLoadedRolesKey(rolesQueryKey);
        }
      }
    }

    void fetchRoles();
    return () => {
      cancelled = true;
    };
  }, [debouncedKeyword, statusFilter, rolesReloadToken, rolesQueryKey]);

  useEffect(() => {
    let cancelled = false;

    async function fetchMenusAndCasbin() {
      const [menuRes, casbinRes] = await Promise.allSettled([
        canReadMenus ? menusApi.listTree() : Promise.resolve([]),
        canInspectRbac ? rbacApi.getPolicies() : Promise.resolve(null),
      ]);

      if (cancelled) return;

      if (menuRes.status === 'fulfilled') {
        setMenuTree(menuRes.value);
      }
      if (casbinRes.status === 'fulfilled') {
        setCasbinSnapshot(casbinRes.value);
        setCasbinLoadError(null);
      } else {
        const reason = casbinRes.reason;
        setCasbinLoadError(
          reason instanceof HttpApiError && reason.message
            ? reason.message
            : LOAD_ERROR_FALLBACK,
        );
      }

      setLoadedCasbinKey(casbinQueryKey);
    }

    void fetchMenusAndCasbin();
    return () => {
      cancelled = true;
    };
  }, [canReadMenus, canInspectRbac, casbinQueryKey]);

  const reloadAll = useCallback(() => {
    setRolesReloadToken((n) => n + 1);
    setCasbinReloadToken((n) => n + 1);
  }, []);

  const openCreateRoleModal = useCallback(() => {
    setEditingRole(null);
    setRoleForm(createEmptyRoleForm());
    setRoleFormError(null);
    setRoleModalOpen(true);
  }, []);

  const openEditRoleModal = useCallback((role: SystemRole) => {
    setEditingRole(role);
    setRoleForm({
      code: role.code,
      name: role.name,
      description: role.description,
      status: role.status,
    });
    setRoleFormError(null);
    setRoleModalOpen(true);
  }, []);

  const openPermissionModal = useCallback((role: SystemRole) => {
    setPermRole(role);
    setSelectedPerms([...role.permissions]);
    setPermError(null);
  }, []);

  const handleSubmitRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRoleFormError(null);

    if (editingRole) {
      const parsed = updateRoleSchema.safeParse({
        name: roleForm.name.trim(),
        description: roleForm.description.trim(),
        status: roleForm.status,
      });
      if (!parsed.success) {
        setRoleFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setRoleSubmitting(true);
      try {
        await rolesApi.update(editingRole.id, parsed.data);
        setRoleModalOpen(false);
        reloadAll();
        showToast({ title: t('crud.updateSuccess'), variant: 'success' });
      } catch (error) {
        setRoleFormError(getApiErrorMessage(error, t('crud.loadFailed')));
      } finally {
        setRoleSubmitting(false);
      }
      return;
    }

    const parsed = createRoleSchema.safeParse({
      code: roleForm.code.trim(),
      name: roleForm.name.trim(),
      description: roleForm.description.trim(),
      status: roleForm.status,
      permissions: [],
    });
    if (!parsed.success) {
      setRoleFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setRoleSubmitting(true);
    try {
      await rolesApi.create(parsed.data);
      setRoleModalOpen(false);
      reloadAll();
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setRoleFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setRoleSubmitting(false);
    }
  };

  const handleSubmitPermissions = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!permRole) return;
    setPermError(null);
    setPermSubmitting(true);

    try {
      await rolesApi.updatePolicies(permRole.id, selectedPerms);
      await refreshProfile();
      const savedName = permRole.name;
      setPermRole(null);
      reloadAll();
      showToast({
        title: t('sysRoles.permissionsSaved', { name: savedName }),
        variant: 'success',
      });
    } catch (error) {
      setPermError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setPermSubmitting(false);
    }
  };

  const handleDeleteRole = useCallback(
    async (target: SystemRole) => {
      const toastId = showToast({
        variant: 'loading',
        placement: 'top-center',
        title: t('crud.deleting', { name: target.name }),
      });
      try {
        await rolesApi.remove(target.id);
        reloadAll();
        updateToast(toastId, {
          variant: 'success',
          title: t('crud.deleteSuccess'),
        });
      } catch (error) {
        updateToast(toastId, {
          variant: 'error',
          title: t('crud.actionFailed', {
            message: getApiErrorMessage(error, t('crud.loadFailed')),
          }),
        });
      }
    },
    [reloadAll, showToast, t, updateToast],
  );

  const columns = useMemo(
    () => [
      roleColumnHelper.accessor('name', {
        id: 'role',
        header: t('sysRoles.col.role'),
        meta: { label: t('sysRoles.col.role') },
        cell: ({ row }) => {
          const role = row.original;
          return (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">{role.name}</span>
              <Badge
                variant="secondary"
                className={cn(
                  'h-4.5 border-0 px-1.5 text-[10px] font-medium',
                  role.builtIn
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-secondary-foreground',
                )}
              >
                {role.builtIn ? t('sysRoles.builtIn') : t('sysRoles.custom')}
              </Badge>
            </div>
          );
        },
      }),
      roleColumnHelper.accessor('code', {
        id: 'code',
        header: t('sysRoles.col.code'),
        meta: { label: t('sysRoles.col.code') },
        cell: ({ getValue }) => (
          <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
            {getValue()}
          </code>
        ),
      }),
      roleColumnHelper.accessor('description', {
        id: 'description',
        header: t('sysRoles.col.description'),
        meta: { label: t('sysRoles.col.description') },
        cell: ({ getValue }) => (
          <span className="line-clamp-2 max-w-xs text-xs whitespace-normal text-muted-foreground">
            {getValue() || '—'}
          </span>
        ),
      }),
      roleColumnHelper.accessor('userCount', {
        id: 'userCount',
        header: t('sysRoles.col.users'),
        meta: { label: t('sysRoles.col.users') },
        cell: ({ getValue }) => (
          <span className="text-xs font-medium text-foreground tabular-nums">
            {t('sysRoles.userCount', { count: formatInt(getValue()) })}
          </span>
        ),
      }),
      roleColumnHelper.accessor((row) => row.permissions.length, {
        id: 'permissions',
        header: t('sysRoles.col.permissions'),
        meta: { label: t('sysRoles.col.permissions') },
        cell: ({ row }) => (
          <Badge
            variant="secondary"
            className="border-0 bg-muted px-2 text-[11px] font-medium text-foreground tabular-nums"
          >
            {t('sysRoles.permissionCount', {
              count: formatInt(row.original.permissions.length),
            })}
          </Badge>
        ),
      }),
      roleColumnHelper.accessor('status', {
        id: 'status',
        header: t('crud.status'),
        meta: { label: t('crud.status') },
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.status}
            label={
              row.original.status === 'active'
                ? t('crud.statusActive')
                : t('crud.statusDisabled')
            }
          />
        ),
      }),
      roleColumnHelper.display({
        id: 'actions',
        header: t('crud.actions'),
        enableSorting: false,
        enableHiding: false,
        meta: { align: 'right', label: t('crud.actions') },
        cell: ({ row }) => {
          const role = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <AccessControl code="system:role:assign">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => openPermissionModal(role)}
                  className="touch-target mr-1.5 h-7 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
                >
                  <IconShieldCheck aria-hidden="true" data-icon="inline-start" />
                  <span>{t('sysRoles.assignPermissions')}</span>
                </Button>
              </AccessControl>

              <AccessControl code="system:role:update">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${t('crud.edit')} ${role.name}`}
                  onClick={() => openEditRoleModal(role)}
                  className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <IconEdit aria-hidden="true" className="size-4" />
                </Button>
              </AccessControl>

              <AccessControl code="system:role:delete">
                <span
                  title={role.builtIn ? t('sysRoles.builtInDeleteHint') : undefined}
                  className="inline-flex"
                >
                  <Popconfirm
                    title={t('crud.confirmDelete')}
                    description={t('crud.deletePrompt', { name: role.name })}
                    confirmLabel={t('crud.confirmAction')}
                    cancelLabel={t('common.cancel')}
                    variant="destructive"
                    disabled={role.builtIn}
                    onConfirm={() => handleDeleteRole(role)}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={role.builtIn}
                      aria-label={`${t('crud.delete')} ${role.name}`}
                      title={
                        role.builtIn
                          ? t('sysRoles.builtInDeleteHint')
                          : t('crud.delete')
                      }
                      className="touch-target rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                    >
                      <IconTrash aria-hidden="true" className="size-4" />
                    </Button>
                  </Popconfirm>
                </span>
              </AccessControl>
            </div>
          );
        },
      }),
    ],
    [formatInt, handleDeleteRole, openEditRoleModal, openPermissionModal, t],
  );

  const tableLabels = useMemo<DataTableLabels>(
    () => ({
      searchAria: t('crud.search'),
      clearSearch: t('users.clearSearch'),
      columnsButton: locale === 'zh-CN' ? '列显示' : 'Columns',
      columnsMenuLabel: locale === 'zh-CN' ? '切换可见列' : 'Toggle columns',
      sortableDescription: t('users.sortableDesc'),
      sortAnnouncement: (label, direction, count) =>
        t('users.sortAnnounce', {
          label,
          direction:
            direction === 'ascending' ? t('sort.ascending') : t('sort.descending'),
          count,
        }),
    }),
    [locale, t],
  );

  const permissionTreeLabels = useMemo<PermissionTreeLabels>(
    () => ({
      selectAll: t('sysRoles.selectAll'),
      clear: t('sysRoles.clearAll'),
      expandAll: t('sysMenus.expandAll'),
      collapseAll: t('sysMenus.collapseAll'),
      selectedCount: (selected, total) =>
        locale === 'zh-CN'
          ? `已选 ${selected} / ${total} 项权限`
          : `${selected} / ${total} permissions selected`,
      empty: t('crud.noData'),
      typeDirectory: t('sysMenus.type.directory'),
      typeMenu: t('sysMenus.type.menu'),
      typeButton: t('sysMenus.type.button'),
    }),
    [locale, t],
  );

  const resolvedRolesError =
    rolesLoadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : rolesLoadError;
  const resolvedCasbinError =
    casbinLoadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : casbinLoadError;

  const hasActiveFilters = Boolean(searchInput.trim() || statusFilter !== 'all');

  const handleSearchSubmit = () => {
    setDebouncedKeyword(searchInput.trim());
    setRolesReloadToken((n) => n + 1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedKeyword('');
    setStatusFilter('all');
  };

  const searchFields: CrudSearchField[] = [
    {
      key: 'keyword',
      label: t('searchForm.keyword'),
      htmlFor: `${idPrefix}-search-keyword`,
      content: (
        <Input
          id={`${idPrefix}-search-keyword`}
          type="search"
          value={searchInput}
          placeholder={t('crud.search')}
          onChange={(event) => setSearchInput(event.target.value)}
          className="h-9 w-full rounded-xl px-3 text-[13px] sm:w-52"
        />
      ),
    },
    {
      key: 'status',
      label: t('crud.status'),
      htmlFor: `${idPrefix}-search-status`,
      content: (
        <CrudSearchSelect
          id={`${idPrefix}-search-status`}
          ariaLabel={t('crud.status')}
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as 'all' | EntityStatus)}
          options={[
            { value: 'all', label: t('crud.allStatuses') },
            { value: 'active', label: t('crud.statusActive') },
            { value: 'disabled', label: t('crud.statusDisabled') },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
      <CrudSearchForm
        fields={searchFields}
        defaultVisibleCount={2}
        open={searchOpen}
        onSearch={handleSearchSubmit}
        onReset={handleResetFilters}
        canReset={hasActiveFilters}
        loading={rolesLoading}
      />

      <Card className="glass-panel flex min-w-0 flex-col rounded-2xl py-4 ring-0 md:min-h-0 md:flex-1">
        <CardContent className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
          {resolvedRolesError ? (
            <Alert variant="destructive" className="shrink-0 rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>{resolvedRolesError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setRolesReloadToken((n) => n + 1)}
                >
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <DataTable
            fillHeight
            data={roles}
            columns={columns}
            getRowId={(row) => row.id}
            caption={t('sysRoles.title')}
            headerTitle={t('sysRoles.listTitle')}
            headerBadge={
              <Badge
                variant="secondary"
                className="border-0 bg-secondary text-[11px] font-medium text-secondary-foreground tabular-nums"
              >
                {t('crud.totalCount', { count: formatInt(roles.length) })}
              </Badge>
            }
            loading={rolesLoading}
            emptyTitle={t('crud.noData')}
            emptyDescription={t('crud.noDataDesc')}
            searchOpen={searchOpen}
            onToggleSearch={() => setSearchOpen((prev) => !prev)}
            onRefresh={reloadAll}
            refreshing={rolesLoading}
            labels={tableLabels}
            minWidthClassName="min-w-[820px]"
            toolbarRight={
              <>
                {canInspectRbac ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setCasbinDrawerOpen(true)}
                    className="touch-target h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
                  >
                    <IconShieldCheck aria-hidden="true" data-icon="inline-start" />
                    <span>{t('sysRoles.viewCasbin')}</span>
                    {casbinSnapshot ? (
                      <Badge
                        variant="secondary"
                        className="h-4 border-0 bg-background/80 px-1.5 text-[10px] text-foreground tabular-nums"
                      >
                        {formatInt(casbinSnapshot.policies.length)}
                      </Badge>
                    ) : null}
                  </Button>
                ) : null}

                <AccessControl code="system:role:create">
                  <Button
                    type="button"
                    size="sm"
                    onClick={openCreateRoleModal}
                    className="touch-target h-8 rounded-full px-3.5 text-xs font-medium"
                  >
                    <IconPlus aria-hidden="true" data-icon="inline-start" />
                    <span>{t('sysRoles.createTitle')}</span>
                  </Button>
                </AccessControl>
              </>
            }
          />
        </CardContent>
      </Card>

      <Sheet
        open={canInspectRbac && casbinDrawerOpen}
        onOpenChange={setCasbinDrawerOpen}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 border-l border-border/80 bg-card p-0 shadow-2xl sm:max-w-[740px]"
        >
          <SheetHeader className="shrink-0 border-b border-border/70 px-6 py-4 pr-14">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <SheetTitle className="text-base font-semibold tracking-tight">
                  {t('sysRoles.casbinTitle')}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {t('sysRoles.casbinDesc')}
                </SheetDescription>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={casbinLoading}
                onClick={() => setCasbinReloadToken((n) => n + 1)}
                className="touch-target h-8 shrink-0 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                <IconReload
                  aria-hidden="true"
                  data-icon="inline-start"
                  className={cn(casbinLoading && 'animate-spin')}
                />
                <span>{t('crud.refresh')}</span>
              </Button>
            </div>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-6 py-4">
            {resolvedCasbinError ? (
              <Alert variant="destructive" className="shrink-0 rounded-xl">
                <IconAlertCircle aria-hidden="true" />
                <AlertDescription className="text-xs">
                  {resolvedCasbinError}
                </AlertDescription>
              </Alert>
            ) : null}

            <Tabs
              defaultValue="policies"
              className="flex min-h-0 min-w-0 flex-1 flex-col gap-3"
            >
              <TabsList className="shrink-0 rounded-full bg-[var(--control-bg)] p-1">
                <TabsTrigger value="policies" className="rounded-full px-3 text-xs">
                  <span>{t('sysRoles.casbinPoliciesTab')}</span>
                  <Badge
                    variant="secondary"
                    className="h-4 border-0 bg-muted px-1.5 text-[10px] text-foreground tabular-nums"
                  >
                    {formatInt(casbinSnapshot?.policies.length ?? 0)}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="groupings" className="rounded-full px-3 text-xs">
                  <span>{t('sysRoles.casbinGroupingsTab')}</span>
                  <Badge
                    variant="secondary"
                    className="h-4 border-0 bg-muted px-1.5 text-[10px] text-foreground tabular-nums"
                  >
                    {formatInt(casbinSnapshot?.groupingPolicies.length ?? 0)}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="model" className="rounded-full px-3 text-xs">
                  {t('sysRoles.casbinModelTab')}
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="policies"
                className="flex min-h-0 min-w-0 flex-1 flex-col"
              >
                {casbinLoading && !casbinSnapshot ? (
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-9 w-full rounded-lg" />
                    <Skeleton className="h-9 w-full rounded-lg" />
                    <Skeleton className="h-9 w-full rounded-lg" />
                  </div>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby={`${idPrefix}-casbin-p-caption`}
                    className="min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Table disableContainer className="min-w-[520px]">
                      <caption
                        id={`${idPrefix}-casbin-p-caption`}
                        className="visually-hidden"
                      >
                        {t('sysRoles.casbinPoliciesTab')}
                      </caption>
                      <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0">
                        <TableRow className="hover:bg-transparent">
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysRoles.casbin.sub')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysRoles.casbin.obj')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysRoles.casbin.act')}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(casbinSnapshot?.policies ?? []).length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={3}
                              className="py-8 text-center text-xs text-muted-foreground"
                            >
                              {t('crud.noData')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          (casbinSnapshot?.policies ?? []).map((rule, index) => (
                            <TableRow
                              key={`${rule.sub}-${rule.obj}-${rule.act}-${index}`}
                              className="text-xs"
                            >
                              <TableCell className="px-3 py-2">
                                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                                  {rule.sub}
                                </code>
                              </TableCell>
                              <TableCell className="px-3 py-2">
                                <code className="font-mono text-[11px] text-foreground">
                                  {rule.obj}
                                </code>
                              </TableCell>
                              <TableCell className="px-3 py-2">
                                <Badge
                                  variant="secondary"
                                  className="border-0 bg-muted font-mono text-[11px] font-medium text-muted-foreground"
                                >
                                  {rule.act}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>

              <TabsContent
                value="groupings"
                className="flex min-h-0 min-w-0 flex-1 flex-col"
              >
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={`${idPrefix}-casbin-g-caption`}
                  className="min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Table disableContainer className="min-w-[440px]">
                    <caption
                      id={`${idPrefix}-casbin-g-caption`}
                      className="visually-hidden"
                    >
                      {t('sysRoles.casbinGroupingsTab')}
                    </caption>
                    <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0">
                      <TableRow className="hover:bg-transparent">
                        <TableHead
                          scope="col"
                          className="h-9 px-3 text-xs font-medium text-muted-foreground"
                        >
                          {t('sysRoles.casbin.user')}
                        </TableHead>
                        <TableHead
                          scope="col"
                          className="h-9 px-3 text-xs font-medium text-muted-foreground"
                        >
                          {t('sysRoles.casbin.role')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(casbinSnapshot?.groupingPolicies ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="py-8 text-center text-xs text-muted-foreground"
                          >
                            {t('crud.noData')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        (casbinSnapshot?.groupingPolicies ?? []).map((rule, index) => (
                          <TableRow
                            key={`${rule.user}-${rule.role}-${index}`}
                            className="text-xs"
                          >
                            <TableCell className="px-3 py-2">
                              <code className="font-mono text-[11px] text-foreground">
                                {rule.user}
                              </code>
                            </TableCell>
                            <TableCell className="px-3 py-2">
                              <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                                {rule.role}
                              </code>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent
                value="model"
                className="flex min-h-0 min-w-0 flex-1 flex-col"
              >
                <pre className="m-0 min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-muted/45 p-4 font-mono text-xs leading-relaxed text-foreground">
                  {casbinSnapshot?.model ?? ''}
                </pre>
              </TabsContent>
            </Tabs>
          </div>
        </SheetContent>
      </Sheet>

      <CrudModal
        open={roleModalOpen}
        onOpenChange={(open) => {
          setRoleModalOpen(open);
          if (!open) setRoleFormError(null);
        }}
        title={editingRole ? t('sysRoles.editTitle') : t('sysRoles.createTitle')}
        submitLabel={roleSubmitting ? t('crud.saving') : t('crud.save')}
        cancelLabel={t('common.cancel')}
        submitting={roleSubmitting}
        onSubmit={handleSubmitRole}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {roleFormError ? (
            <Alert variant="destructive" className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs">{roleFormError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-role-code`} className="text-xs">
                {t('sysRoles.field.code')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-role-code`}
                name="code"
                value={roleForm.code}
                disabled={Boolean(editingRole) || Boolean(editingRole?.builtIn)}
                required
                minLength={2}
                maxLength={40}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="auditor"
                className="font-mono"
                onChange={(event) => {
                  setRoleFormError(null);
                  setRoleForm((prev) => ({ ...prev, code: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-role-name`} className="text-xs">
                {t('sysRoles.field.name')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-role-name`}
                name="name"
                value={roleForm.name}
                required
                maxLength={60}
                onChange={(event) => {
                  setRoleFormError(null);
                  setRoleForm((prev) => ({ ...prev, name: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-role-status`} className="text-xs">
              {t('crud.status')}
            </Label>
            <Select
              value={roleForm.status}
              disabled={editingRole?.code === 'super'}
              onValueChange={(value) => {
                setRoleFormError(null);
                setRoleForm((prev) => ({ ...prev, status: value as EntityStatus }));
              }}
            >
              <SelectTrigger
                id={`${idPrefix}-role-status`}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectGroup>
                  <SelectItem value="active" className="text-xs">
                    {t('crud.statusActive')}
                  </SelectItem>
                  <SelectItem value="disabled" className="text-xs">
                    {t('crud.statusDisabled')}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-role-description`} className="text-xs">
              {t('sysRoles.field.description')}
            </Label>
            <Textarea
              id={`${idPrefix}-role-description`}
              name="description"
              rows={3}
              maxLength={240}
              value={roleForm.description}
              placeholder={t('crud.remarkPlaceholder')}
              onChange={(event) => {
                setRoleFormError(null);
                setRoleForm((prev) => ({ ...prev, description: event.target.value }));
              }}
            />
          </div>
        </div>
      </CrudModal>

      <CrudModal
        open={Boolean(permRole)}
        onOpenChange={(open) => {
          if (!open) {
            setPermRole(null);
            setPermError(null);
          }
        }}
        title={t('sysRoles.assignPermissionsTitle', { name: permRole?.name ?? '' })}
        description={t('sysRoles.assignPermissionsDesc')}
        submitLabel={permSubmitting ? t('crud.saving') : t('crud.save')}
        cancelLabel={t('common.cancel')}
        submitting={permSubmitting}
        onSubmit={handleSubmitPermissions}
        size="lg"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {permError ? (
            <Alert variant="destructive" className="shrink-0 rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs">{permError}</AlertDescription>
            </Alert>
          ) : null}

          <PermissionTree
            fillHeight
            nodes={menuTree}
            value={selectedPerms}
            onChange={setSelectedPerms}
            locale={locale}
            disabled={permSubmitting}
            labels={permissionTreeLabels}
          />
        </div>
      </CrudModal>
    </div>
  );
}
