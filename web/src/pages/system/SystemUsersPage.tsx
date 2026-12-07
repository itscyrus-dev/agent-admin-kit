import {
  IconAlertCircle,
  IconCheck,
  IconDownload,
  IconEdit,
  IconPlus,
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
import type { PageResult } from '@shared/api';
import {
  createUserSchema,
  updateUserSchema,
  type DepartmentNode,
  type EntityStatus,
  type SystemRole,
  type SystemUser,
} from '@shared/rbac';
import { AccessControl, useAccess, useAuth } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import {
  createDataTableColumnHelper,
  CrudModal,
  CrudSearchForm,
  CrudSearchSelect,
  DataTable,
  DateTimeRangePicker,
  Popconfirm,
  StatusBadge,
  type CrudSearchField,
  type DataTableLabels,
  type DataTablePaginationLabels,
  type DateTimeRangeValue,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { departmentsApi, rolesApi, usersApi } from '@/lib/adminApi';
import { getInitials } from '@/lib/format';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

interface FlatDepartmentOption {
  id: string;
  name: string;
  code: string;
  depth: number;
}

interface UserFormState {
  username: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  departmentId: string;
  roleIds: string[];
  status: EntityStatus;
  remark: string;
}

const DEFAULT_PAGE_RESULT: PageResult<SystemUser> = {
  items: [],
  page: 1,
  pageSize: 10,
  total: 0,
  totalPages: 1,
};

const LOAD_ERROR_FALLBACK = '__LOAD_FAILED__';
const userColumnHelper = createDataTableColumnHelper<SystemUser>();

function flattenDepartments(
  nodes: readonly DepartmentNode[],
  depth = 0,
): FlatDepartmentOption[] {
  const result: FlatDepartmentOption[] = [];
  for (const node of nodes) {
    result.push({
      id: node.id,
      name: node.name,
      code: node.code,
      depth,
    });
    if (node.children && node.children.length > 0) {
      result.push(...flattenDepartments(node.children, depth + 1));
    }
  }
  return result;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function escapeCsvCell(value: string): string {
  const safeValue = /^[\t\r\n]|^\s*[=+@-]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safeValue)
    ? `"${safeValue.replaceAll('"', '""')}"`
    : safeValue;
}

function downloadUsersCsv(
  rows: readonly SystemUser[],
  formatTimestamp: (ms: number | null | undefined) => string,
  neverLabel: string,
): void {
  const headers = [
    'Username',
    'Display Name',
    'Email',
    'Phone',
    'Department',
    'Roles',
    'Status',
    'Created At',
    'Last Login',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((user) =>
      [
        user.username,
        user.name,
        user.email,
        user.phone,
        user.departmentName,
        user.roleNames.join(' / '),
        user.status,
        formatTimestamp(user.createdAt),
        user.lastLoginAt ? formatTimestamp(user.lastLoginAt) : neverLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `system-users-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createEmptyUserForm(
  departments: readonly FlatDepartmentOption[],
  roles: readonly SystemRole[],
): UserFormState {
  const defaultRole = roles.find((role) => role.code === 'viewer') ?? roles[0];
  return {
    username: '',
    name: '',
    email: '',
    phone: '',
    password: '',
    departmentId: departments[0]?.id ?? '',
    roleIds: defaultRole ? [defaultRole.id] : [],
    status: 'active',
    remark: '',
  };
}

export function SystemUsersPage() {
  const { locale, formatInt, formatTimestamp, t } = useI18n();
  const { user: authUser, refreshProfile } = useAuth();
  const { hasPermission } = useAccess();
  const { showToast, updateToast } = useToast();
  const formIdPrefix = useId();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EntityStatus>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [createdRange, setCreatedRange] = useState<DateTimeRangeValue | null>(null);
  const [searchOpen, setSearchOpen] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [metaReloadToken, setMetaReloadToken] = useState(0);

  const [usersPage, setUsersPage] =
    useState<PageResult<SystemUser>>(DEFAULT_PAGE_RESULT);
  const [departments, setDepartments] = useState<FlatDepartmentOption[]>([]);
  const [roles, setRoles] = useState<SystemRole[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [formState, setFormState] = useState<UserFormState>(() =>
    createEmptyUserForm([], []),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  const canReadDepts = hasPermission('system:dept:read');
  const canReadRoles = hasPermission('system:role:read');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryKey = useMemo(
    () =>
      JSON.stringify([
        page,
        pageSize,
        debouncedKeyword,
        statusFilter,
        departmentFilter,
        roleFilter,
        createdRange?.from ?? null,
        createdRange?.to ?? null,
        reloadToken,
      ]),
    [
      page,
      pageSize,
      debouncedKeyword,
      statusFilter,
      departmentFilter,
      roleFilter,
      createdRange?.from,
      createdRange?.to,
      reloadToken,
    ],
  );
  const loading = loadedQueryKey !== queryKey;

  useEffect(() => {
    let cancelled = false;

    async function fetchUsers() {
      try {
        const result = await usersApi.list({
          page,
          pageSize,
          keyword: debouncedKeyword || undefined,
          status: statusFilter,
          departmentId: departmentFilter === 'all' ? undefined : departmentFilter,
          roleId: roleFilter === 'all' ? undefined : roleFilter,
          createdFrom: createdRange?.from,
          createdTo: createdRange?.to,
        });
        if (cancelled) return;
        setUsersPage(result);
        setLoadError(null);
      } catch (error) {
        if (cancelled) return;
        setLoadError(
          error instanceof HttpApiError && error.message
            ? error.message
            : LOAD_ERROR_FALLBACK,
        );
      } finally {
        if (!cancelled) {
          setLoadedQueryKey(queryKey);
        }
      }
    }

    void fetchUsers();
    return () => {
      cancelled = true;
    };
  }, [
    page,
    pageSize,
    debouncedKeyword,
    statusFilter,
    departmentFilter,
    roleFilter,
    createdRange?.from,
    createdRange?.to,
    reloadToken,
    queryKey,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function fetchReferenceData() {
      const [deptRes, roleRes] = await Promise.allSettled([
        canReadDepts ? departmentsApi.listTree() : Promise.resolve([]),
        canReadRoles ? rolesApi.list() : Promise.resolve([]),
      ]);

      if (cancelled) return;

      if (deptRes.status === 'fulfilled') {
        setDepartments(flattenDepartments(deptRes.value));
      }
      if (roleRes.status === 'fulfilled') {
        setRoles(roleRes.value);
      }
    }

    void fetchReferenceData();
    return () => {
      cancelled = true;
    };
  }, [canReadDepts, canReadRoles, metaReloadToken]);

  const departmentLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const dept of departments) {
      map.set(dept.id, dept.name);
    }
    return map;
  }, [departments]);

  const triggerReload = useCallback(() => {
    setReloadToken((n) => n + 1);
    setMetaReloadToken((n) => n + 1);
  }, []);

  const openCreateModal = useCallback(() => {
    setEditingUser(null);
    setFormState(createEmptyUserForm(departments, roles));
    setFormError(null);
    setModalOpen(true);
  }, [departments, roles]);

  const openEditModal = useCallback((record: SystemUser) => {
    setEditingUser(record);
    setFormState({
      username: record.username,
      name: record.name,
      email: record.email,
      phone: record.phone,
      password: '',
      departmentId: record.departmentId,
      roleIds: [...record.roleIds],
      status: record.status,
      remark: record.remark,
    });
    setFormError(null);
    setModalOpen(true);
  }, []);

  const handleToggleStatus = useCallback(
    async (record: SystemUser, checked: boolean) => {
      const nextStatus: EntityStatus = checked ? 'active' : 'disabled';
      setStatusUpdatingId(record.id);
      try {
        const updated = await usersApi.updateStatus(record.id, nextStatus);
        setUsersPage((prev) => ({
          ...prev,
          items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
        }));
        if (statusFilter !== 'all') {
          setReloadToken((n) => n + 1);
        }
        setMetaReloadToken((n) => n + 1);
        showToast({
          title: t('sysUsers.statusUpdated', { name: record.name }),
          variant: 'success',
        });
      } catch (error) {
        showToast({
          title: t('crud.actionFailed', {
            message: getApiErrorMessage(error, t('crud.loadFailed')),
          }),
          variant: 'error',
        });
      } finally {
        setStatusUpdatingId(null);
      }
    },
    [showToast, statusFilter, t],
  );

  const handleSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const password = formState.password.trim();
    const minimumPasswordLength = createUserSchema.shape.password.minLength ?? 12;
    if ((!editingUser || password) && password.length < minimumPasswordLength) {
      setFormError(
        t('sysUsers.field.passwordMinimum', { count: minimumPasswordLength }),
      );
      return;
    }

    if (editingUser) {
      const payload = {
        name: formState.name.trim(),
        email: formState.email.trim(),
        phone: formState.phone.trim(),
        departmentId: formState.departmentId,
        roleIds: formState.roleIds,
        status: formState.status,
        remark: formState.remark.trim(),
        ...(password ? { password } : {}),
      };

      const parsed = updateUserSchema.safeParse(payload);
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setSubmitting(true);
      try {
        await usersApi.update(editingUser.id, parsed.data);
        if (authUser?.id === editingUser.id) {
          await refreshProfile();
        }
        setModalOpen(false);
        triggerReload();
        showToast({ title: t('crud.updateSuccess'), variant: 'success' });
      } catch (error) {
        setFormError(getApiErrorMessage(error, t('crud.loadFailed')));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const payload = {
      username: formState.username.trim(),
      name: formState.name.trim(),
      email: formState.email.trim(),
      phone: formState.phone.trim(),
      password,
      departmentId: formState.departmentId,
      roleIds: formState.roleIds,
      status: formState.status,
      remark: formState.remark.trim(),
    };

    const parsed = createUserSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setSubmitting(true);
    try {
      await usersApi.create(parsed.data);
      setModalOpen(false);
      setPage(1);
      triggerReload();
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = useCallback(
    async (target: SystemUser) => {
      const toastId = showToast({
        variant: 'loading',
        placement: 'top-center',
        title: t('crud.deleting', { name: target.name }),
      });
      try {
        await usersApi.remove(target.id);
        const shouldStepBack = usersPage.items.length === 1 && page > 1;
        if (shouldStepBack) {
          setPage((prev) => Math.max(1, prev - 1));
        }
        triggerReload();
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
    [page, showToast, t, triggerReload, updateToast, usersPage.items.length],
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const { items } = await usersApi.exportPage({
        page,
        pageSize,
        keyword: debouncedKeyword || undefined,
        status: statusFilter,
        departmentId: departmentFilter === 'all' ? undefined : departmentFilter,
        roleId: roleFilter === 'all' ? undefined : roleFilter,
        createdFrom: createdRange?.from,
        createdTo: createdRange?.to,
      });
      downloadUsersCsv(items, formatTimestamp, t('sysUsers.neverLoggedIn'));
      showToast({
        title: t('sysUsers.exportSuccess', { count: items.length }),
        variant: 'success',
      });
    } catch (error) {
      showToast({
        title: t('crud.actionFailed', {
          message: getApiErrorMessage(error, t('crud.loadFailed')),
        }),
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleToggleRole = (roleId: string) => {
    setFormError(null);
    setFormState((prev) => {
      const exists = prev.roleIds.includes(roleId);
      return {
        ...prev,
        roleIds: exists
          ? prev.roleIds.filter((id) => id !== roleId)
          : [...prev.roleIds, roleId],
      };
    });
  };

  const columns = useMemo(
    () => [
      userColumnHelper.accessor((row) => `${row.name} ${row.username} ${row.email}`, {
        id: 'user',
        header: t('sysUsers.col.user'),
        meta: { label: t('sysUsers.col.user') },
        cell: ({ row }) => {
          const record = row.original;
          const isCurrentUser = authUser?.id === record.id;
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-8 shrink-0 ring-1 ring-border">
                <AvatarFallback className="bg-secondary text-[11px] font-semibold text-foreground">
                  {getInitials(record.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-semibold text-foreground">
                    {record.name}
                  </span>
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    @{record.username}
                  </code>
                  {isCurrentUser ? (
                    <Badge
                      variant="secondary"
                      className="h-4 border-0 bg-primary px-1.5 text-[10px] font-medium text-primary-foreground"
                    >
                      {locale === 'zh-CN' ? '当前' : 'You'}
                    </Badge>
                  ) : null}
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {record.email}
                </span>
              </div>
            </div>
          );
        },
      }),
      userColumnHelper.accessor('departmentName', {
        id: 'department',
        header: t('sysUsers.col.department'),
        meta: { label: t('sysUsers.col.department') },
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground">
            {row.original.departmentName ||
              departmentLookup.get(row.original.departmentId) ||
              '—'}
          </span>
        ),
      }),
      userColumnHelper.display({
        id: 'roles',
        header: t('sysUsers.col.roles'),
        enableSorting: false,
        meta: { label: t('sysUsers.col.roles') },
        cell: ({ row }) => {
          const names =
            row.original.roleNames.length > 0
              ? row.original.roleNames
              : row.original.roleCodes;
          return (
            <div className="flex flex-wrap items-center gap-1">
              {names.length > 0 ? (
                names.map((roleLabel) => (
                  <Badge
                    key={roleLabel}
                    variant="secondary"
                    className="border-0 bg-secondary px-2 text-[11px] font-medium text-secondary-foreground"
                  >
                    {roleLabel}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>
          );
        },
      }),
      userColumnHelper.accessor('phone', {
        id: 'phone',
        header: t('sysUsers.col.phone'),
        meta: { label: t('sysUsers.col.phone') },
        cell: ({ getValue }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {getValue() || '—'}
          </span>
        ),
      }),
      userColumnHelper.accessor('status', {
        id: 'status',
        header: t('sysUsers.col.status'),
        meta: { label: t('sysUsers.col.status') },
        cell: ({ row }) => {
          const record = row.original;
          return (
            <StatusBadge
              status={record.status}
              label={
                record.status === 'active'
                  ? t('crud.statusActive')
                  : t('crud.statusDisabled')
              }
            />
          );
        },
      }),
      userColumnHelper.accessor('createdAt', {
        id: 'createdAt',
        header: t('sysUsers.col.createdAt'),
        meta: { label: t('sysUsers.col.createdAt') },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatTimestamp(row.original.createdAt)}
          </span>
        ),
      }),
      userColumnHelper.accessor('lastLoginAt', {
        id: 'lastLoginAt',
        header: t('sysUsers.col.lastLogin'),
        meta: { label: t('sysUsers.col.lastLogin') },
        cell: ({ row }) => {
          const ts = row.original.lastLoginAt;
          return (
            <span className="text-xs text-muted-foreground tabular-nums">
              {ts ? formatTimestamp(ts) : t('sysUsers.neverLoggedIn')}
            </span>
          );
        },
      }),
      userColumnHelper.display({
        id: 'actions',
        header: t('crud.actions'),
        enableSorting: false,
        enableHiding: false,
        meta: { align: 'right', label: t('crud.actions') },
        cell: ({ row }) => {
          const record = row.original;
          const isSelf = authUser?.id === record.id;
          const isToggling = statusUpdatingId === record.id;

          return (
            <div className="flex items-center justify-end gap-1">
              <AccessControl code="system:user:update">
                <div className="mr-1.5 inline-flex items-center">
                  <Switch
                    size="sm"
                    checked={record.status === 'active'}
                    disabled={isSelf || isToggling}
                    aria-label={`${t('sysUsers.col.status')}: ${record.name}`}
                    onCheckedChange={(checked) => {
                      void handleToggleStatus(record, checked);
                    }}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${t('crud.edit')} ${record.name}`}
                  onClick={() => openEditModal(record)}
                  className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <IconEdit aria-hidden="true" className="size-4" />
                </Button>
              </AccessControl>

              <AccessControl code="system:user:delete">
                <Popconfirm
                  title={t('crud.confirmDelete')}
                  description={t('crud.deletePrompt', { name: record.name })}
                  confirmLabel={t('crud.confirmAction')}
                  cancelLabel={t('common.cancel')}
                  variant="destructive"
                  disabled={isSelf}
                  onConfirm={() => handleDeleteUser(record)}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isSelf}
                    aria-label={`${t('crud.delete')} ${record.name}`}
                    title={
                      isSelf
                        ? locale === 'zh-CN'
                          ? '不能删除当前登录账号'
                          : 'Cannot delete the current logged-in account'
                        : t('crud.delete')
                    }
                    className="touch-target rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                  >
                    <IconTrash aria-hidden="true" className="size-4" />
                  </Button>
                </Popconfirm>
              </AccessControl>
            </div>
          );
        },
      }),
    ],
    [
      authUser?.id,
      departmentLookup,
      formatTimestamp,
      handleDeleteUser,
      handleToggleStatus,
      locale,
      openEditModal,
      statusUpdatingId,
      t,
    ],
  );

  const tableLabels = useMemo<DataTableLabels>(
    () => ({
      searchAria: t('sysUsers.searchPlaceholder'),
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

  const paginationLabels = useMemo<DataTablePaginationLabels>(
    () => ({
      showing: (from, to, total) =>
        t('pagination.showing', {
          from: formatInt(from),
          to: formatInt(to),
          total: formatInt(total),
        }),
      empty: t('crud.noData'),
      rowsPerPage: t('pagination.rowsPerPage'),
      pageOf: (currentPage, totalPages) =>
        t('pagination.pageOf', { page: currentPage, totalPages }),
      firstPage: t('pagination.first'),
      previousPage: t('pagination.prev'),
      nextPage: t('pagination.next'),
      lastPage: t('pagination.last'),
    }),
    [formatInt, t],
  );

  const resolvedLoadError =
    loadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : loadError;

  const selectableRoles = useMemo(() => {
    if (roles.length > 0) return roles;
    if (!editingUser) return [];
    return editingUser.roleIds.map((id, index) => ({
      id,
      code: editingUser.roleCodes[index] ?? id,
      name: editingUser.roleNames[index] ?? id,
      description: '',
      status: 'active' as EntityStatus,
      builtIn: false,
      userCount: 0,
      permissions: [],
      createdAt: 0,
      updatedAt: 0,
    }));
  }, [editingUser, roles]);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
    departmentFilter !== 'all' ||
    roleFilter !== 'all' ||
    statusFilter !== 'all' ||
    createdRange !== null,
  );

  const handleSearchSubmit = () => {
    setDebouncedKeyword(searchInput.trim());
    setPage(1);
    setReloadToken((n) => n + 1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedKeyword('');
    setDepartmentFilter('all');
    setRoleFilter('all');
    setStatusFilter('all');
    setCreatedRange(null);
    setPage(1);
  };

  const searchFields: CrudSearchField[] = [
    {
      key: 'keyword',
      label: t('searchForm.keyword'),
      htmlFor: `${formIdPrefix}-search-keyword`,
      content: (
        <Input
          id={`${formIdPrefix}-search-keyword`}
          type="search"
          value={searchInput}
          placeholder={t('sysUsers.searchPlaceholder')}
          onChange={(event) => {
            setSearchInput(event.target.value);
            setPage(1);
          }}
          className="h-9 w-full rounded-xl px-3 sm:w-56"
        />
      ),
    },
    {
      key: 'department',
      label: t('sysUsers.field.department'),
      htmlFor: `${formIdPrefix}-search-department`,
      content: (
        <CrudSearchSelect
          id={`${formIdPrefix}-search-department`}
          ariaLabel={t('sysUsers.field.department')}
          value={departmentFilter}
          onValueChange={(value) => {
            setDepartmentFilter(value);
            setPage(1);
          }}
          options={[
            { value: 'all', label: t('sysUsers.allDepartments') },
            ...departments.map((dept) => ({
              value: dept.id,
              label: `${'\u00A0'.repeat(dept.depth * 3)}${dept.name}`,
              displayLabel: dept.name,
            })),
          ]}
        />
      ),
    },
    {
      key: 'role',
      label: t('sysUsers.col.roles'),
      htmlFor: `${formIdPrefix}-search-role`,
      content: (
        <CrudSearchSelect
          id={`${formIdPrefix}-search-role`}
          ariaLabel={t('sysUsers.col.roles')}
          value={roleFilter}
          onValueChange={(value) => {
            setRoleFilter(value);
            setPage(1);
          }}
          options={[
            { value: 'all', label: t('sysUsers.allRoles') },
            ...roles.map((role) => ({
              value: role.id,
              label: role.name,
            })),
          ]}
        />
      ),
    },
    {
      key: 'status',
      label: t('crud.status'),
      htmlFor: `${formIdPrefix}-search-status`,
      content: (
        <CrudSearchSelect
          id={`${formIdPrefix}-search-status`}
          ariaLabel={t('crud.status')}
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as 'all' | EntityStatus);
            setPage(1);
          }}
          options={[
            { value: 'all', label: t('crud.allStatuses') },
            { value: 'active', label: t('crud.statusActive') },
            { value: 'disabled', label: t('crud.statusDisabled') },
          ]}
        />
      ),
    },
    {
      key: 'createdAt',
      label: t('sysUsers.field.createdAt'),
      htmlFor: `${formIdPrefix}-search-created-at`,
      content: (
        <DateTimeRangePicker
          id={`${formIdPrefix}-search-created-at`}
          ariaLabel={t('sysUsers.field.createdAt')}
          value={createdRange}
          onChange={(next) => {
            setCreatedRange(next);
            setPage(1);
          }}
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
        loading={loading}
      />

      <Card className="glass-panel flex min-w-0 flex-col rounded-2xl py-4 ring-0 md:min-h-0 md:flex-1">
        <CardContent className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
          {resolvedLoadError ? (
            <Alert variant="destructive" className="shrink-0 rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>{resolvedLoadError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={triggerReload}
                >
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <DataTable
            fillHeight
            data={usersPage.items}
            columns={columns}
            getRowId={(row) => row.id}
            caption={t('sysUsers.title')}
            headerTitle={t('sysUsers.listTitle')}
            headerBadge={
              <Badge
                variant="secondary"
                className="border-0 bg-secondary text-[11px] font-medium text-secondary-foreground tabular-nums"
              >
                {t('crud.totalCount', { count: formatInt(usersPage.total) })}
              </Badge>
            }
            loading={loading}
            emptyTitle={t('crud.noData')}
            emptyDescription={t('crud.noDataDesc')}
            searchOpen={searchOpen}
            onToggleSearch={() => setSearchOpen((prev) => !prev)}
            onRefresh={triggerReload}
            refreshing={loading}
            labels={tableLabels}
            minWidthClassName="min-w-[940px]"
            toolbarRight={
              <>
                <AccessControl code="system:user:export">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={loading || exporting || usersPage.items.length === 0}
                    aria-busy={exporting}
                    onClick={() => {
                      void handleExportCsv();
                    }}
                    className="touch-target h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
                  >
                    <IconDownload aria-hidden="true" data-icon="inline-start" />
                    <span>{t('crud.export')}</span>
                  </Button>
                </AccessControl>

                <AccessControl code="system:user:create">
                  <Button
                    type="button"
                    size="sm"
                    onClick={openCreateModal}
                    className="touch-target h-8 rounded-full px-3.5 text-xs font-medium"
                  >
                    <IconPlus aria-hidden="true" data-icon="inline-start" />
                    <span>{t('sysUsers.createTitle')}</span>
                  </Button>
                </AccessControl>
              </>
            }
            pagination={{
              page,
              pageSize,
              total: usersPage.total,
              onPageChange: setPage,
              onPageSizeChange: (nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              },
              labels: paginationLabels,
            }}
          />
        </CardContent>
      </Card>

      <CrudModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setFormError(null);
        }}
        title={editingUser ? t('sysUsers.editTitle') : t('sysUsers.createTitle')}
        submitLabel={submitting ? t('crud.saving') : t('crud.save')}
        cancelLabel={t('common.cancel')}
        submitting={submitting}
        onSubmit={handleSubmitForm}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {formError ? (
            <Alert variant="destructive" className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs">{formError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-username`} className="text-xs">
                {t('sysUsers.field.username')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${formIdPrefix}-username`}
                name="username"
                value={formState.username}
                disabled={Boolean(editingUser)}
                required
                minLength={2}
                maxLength={40}
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, username: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-name`} className="text-xs">
                {t('sysUsers.field.name')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${formIdPrefix}-name`}
                name="name"
                value={formState.name}
                required
                maxLength={60}
                autoComplete="name"
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, name: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-email`} className="text-xs">
                {t('sysUsers.field.email')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${formIdPrefix}-email`}
                name="email"
                type="email"
                value={formState.email}
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, email: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-phone`} className="text-xs">
                {t('sysUsers.field.phone')}
              </Label>
              <Input
                id={`${formIdPrefix}-phone`}
                name="phone"
                type="tel"
                value={formState.phone}
                maxLength={30}
                autoComplete="tel"
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, phone: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formIdPrefix}-password`} className="text-xs">
              {t('sysUsers.field.password')}
              {!editingUser ? (
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              ) : null}
            </Label>
            <Input
              id={`${formIdPrefix}-password`}
              name="password"
              type="password"
              value={formState.password}
              required={!editingUser}
              minLength={createUserSchema.shape.password.minLength ?? undefined}
              maxLength={128}
              autoComplete="new-password"
              aria-describedby={
                editingUser ? `${formIdPrefix}-password-hint` : undefined
              }
              placeholder={editingUser ? t('sysUsers.field.passwordHint') : '••••••••'}
              onChange={(event) => {
                setFormError(null);
                setFormState((prev) => ({ ...prev, password: event.target.value }));
              }}
            />
            {editingUser ? (
              <p
                id={`${formIdPrefix}-password-hint`}
                className="m-0 text-[11px] text-muted-foreground"
              >
                {t('sysUsers.field.passwordHint')}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-department`} className="text-xs">
                {t('sysUsers.field.department')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Select
                value={formState.departmentId}
                onValueChange={(value) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, departmentId: value }));
                }}
              >
                <SelectTrigger
                  id={`${formIdPrefix}-department`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3"
                >
                  <SelectValue placeholder={t('sysUsers.field.department')} />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id} className="text-xs">
                        {'\u00A0'.repeat(dept.depth * 3)}
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formIdPrefix}-status`} className="text-xs">
                {t('crud.status')}
              </Label>
              <Select
                value={formState.status}
                onValueChange={(value) => {
                  setFormError(null);
                  setFormState((prev) => ({
                    ...prev,
                    status: value as EntityStatus,
                  }));
                }}
              >
                <SelectTrigger
                  id={`${formIdPrefix}-status`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3"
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
          </div>

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="text-xs font-medium text-foreground">
              {t('sysUsers.field.roles')}
              <span aria-hidden="true" className="ml-0.5 text-destructive">
                *
              </span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {selectableRoles.map((role) => {
                const checked = formState.roleIds.includes(role.id);
                const checkboxId = `${formIdPrefix}-role-${role.id}`;
                return (
                  <label
                    key={role.id}
                    htmlFor={checkboxId}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors select-none has-[:focus-visible]:border-foreground',
                      checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-transparent bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]',
                    )}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      name="roleIds"
                      value={role.id}
                      checked={checked}
                      onChange={() => handleToggleRole(role.id)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-3.5 items-center justify-center rounded-full border',
                        checked
                          ? 'border-primary-foreground/30 bg-primary-foreground/20'
                          : 'border-border bg-background',
                      )}
                    >
                      {checked ? <IconCheck className="size-2.5 stroke-[2.5]" /> : null}
                    </span>
                    <span>{role.name}</span>
                    <code
                      className={cn(
                        'font-mono text-[10px]',
                        checked
                          ? 'text-primary-foreground/75'
                          : 'text-muted-foreground',
                      )}
                    >
                      {role.code}
                    </code>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formIdPrefix}-remark`} className="text-xs">
              {t('crud.remark')}
            </Label>
            <Textarea
              id={`${formIdPrefix}-remark`}
              name="remark"
              rows={2}
              maxLength={240}
              value={formState.remark}
              placeholder={t('crud.remarkPlaceholder')}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, remark: event.target.value }))
              }
            />
          </div>
        </div>
      </CrudModal>
    </div>
  );
}
