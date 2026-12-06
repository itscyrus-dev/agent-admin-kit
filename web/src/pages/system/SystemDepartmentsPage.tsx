import {
  IconAlertCircle,
  IconBuilding,
  IconChevronRight,
  IconChevronsDown,
  IconChevronsUp,
  IconEdit,
  IconInbox,
  IconPlus,
  IconReload,
  IconSearch,
  IconTrash,
  IconUsers,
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
  createDepartmentSchema,
  updateDepartmentSchema,
  type DepartmentNode,
  type EntityStatus,
} from '@shared/rbac';
import { AccessControl } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import {
  CrudModal,
  CrudSearchForm,
  CrudSearchSelect,
  Popconfirm,
  StatusBadge,
  type CrudSearchField,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useI18n } from '@/i18n';
import { departmentsApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

const ROOT_PARENT_VALUE = '__root__';
const LOAD_ERROR_FALLBACK = '__LOAD_FAILED__';

interface VisibleDepartmentRow {
  node: DepartmentNode;
  depth: number;
  hasChildren: boolean;
}

interface ParentDepartmentOption {
  id: string;
  name: string;
  depth: number;
}

interface DepartmentFormState {
  parentId: string;
  name: string;
  code: string;
  leader: string;
  email: string;
  order: string;
  status: EntityStatus;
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

function collectBranchIds(nodes: readonly DepartmentNode[]): string[] {
  const ids: string[] = [];
  const walk = (list: readonly DepartmentNode[]) => {
    for (const node of list) {
      if (node.children && node.children.length > 0) {
        ids.push(node.id);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return ids;
}

function countTreeNodes(nodes: readonly DepartmentNode[]): number {
  let count = 0;
  for (const node of nodes) {
    count += 1;
    if (node.children && node.children.length > 0) {
      count += countTreeNodes(node.children);
    }
  }
  return count;
}

function collectSubtreeIds(
  nodes: readonly DepartmentNode[],
  targetId: string,
): Set<string> {
  const excluded = new Set<string>();

  const collectAll = (node: DepartmentNode) => {
    excluded.add(node.id);
    for (const child of node.children ?? []) {
      collectAll(child);
    }
  };

  const findAndCollect = (list: readonly DepartmentNode[]) => {
    for (const node of list) {
      if (node.id === targetId) {
        collectAll(node);
        return true;
      }
      if (node.children && findAndCollect(node.children)) {
        return true;
      }
    }
    return false;
  };

  findAndCollect(nodes);
  return excluded;
}

function buildParentOptions(
  nodes: readonly DepartmentNode[],
  excludedIds: ReadonlySet<string>,
  depth = 0,
): ParentDepartmentOption[] {
  const options: ParentDepartmentOption[] = [];
  for (const node of nodes) {
    if (excludedIds.has(node.id)) continue;
    options.push({ id: node.id, name: node.name, depth });
    if (node.children && node.children.length > 0) {
      options.push(...buildParentOptions(node.children, excludedIds, depth + 1));
    }
  }
  return options;
}

function flattenVisibleDepartments(
  nodes: readonly DepartmentNode[],
  collapsedIds: ReadonlySet<string>,
  depth = 0,
): VisibleDepartmentRow[] {
  const rows: VisibleDepartmentRow[] = [];
  for (const node of nodes) {
    const children = node.children ?? [];
    const hasChildren = children.length > 0;
    rows.push({ node, depth, hasChildren });
    if (hasChildren && !collapsedIds.has(node.id)) {
      rows.push(...flattenVisibleDepartments(children, collapsedIds, depth + 1));
    }
  }
  return rows;
}

function createEmptyDepartmentForm(
  parentId: string | null = null,
): DepartmentFormState {
  return {
    parentId: parentId ?? ROOT_PARENT_VALUE,
    name: '',
    code: '',
    leader: '',
    email: '',
    order: '1',
    status: 'active',
  };
}

export function SystemDepartmentsPage() {
  const { formatInt, t } = useI18n();
  const { showToast, updateToast } = useToast();
  const idPrefix = useId();
  const captionId = `${idPrefix}-depts-caption`;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EntityStatus>('all');
  const [searchOpen, setSearchOpen] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  const [deptTree, setDeptTree] = useState<DepartmentNode[]>([]);
  const [fullDeptTree, setFullDeptTree] = useState<DepartmentNode[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentNode | null>(null);
  const [formState, setFormState] = useState<DepartmentFormState>(() =>
    createEmptyDepartmentForm(),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryKey = useMemo(
    () => JSON.stringify([debouncedKeyword, statusFilter, reloadToken]),
    [debouncedKeyword, statusFilter, reloadToken],
  );
  const loading = loadedQueryKey !== queryKey;

  useEffect(() => {
    let cancelled = false;

    async function fetchDepartments() {
      const isFiltered = Boolean(debouncedKeyword) || statusFilter !== 'all';
      try {
        const [visibleTree, completeTree] = await Promise.all([
          departmentsApi.listTree({
            keyword: debouncedKeyword || undefined,
            status: statusFilter,
          }),
          isFiltered ? departmentsApi.listTree() : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setDeptTree(visibleTree);
        setFullDeptTree(completeTree ?? visibleTree);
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

    void fetchDepartments();
    return () => {
      cancelled = true;
    };
  }, [debouncedKeyword, statusFilter, reloadToken, queryKey]);

  const allBranchIds = useMemo(() => collectBranchIds(deptTree), [deptTree]);
  const totalCount = useMemo(() => countTreeNodes(deptTree), [deptTree]);
  const collapsedIds = useMemo(() => {
    if (debouncedKeyword) return new Set<string>();
    return new Set(allBranchIds.filter((id) => !expandedIds.has(id)));
  }, [allBranchIds, debouncedKeyword, expandedIds]);
  const isAllExpanded =
    allBranchIds.length > 0 && allBranchIds.every((id) => expandedIds.has(id));
  const visibleRows = useMemo(
    () => flattenVisibleDepartments(deptTree, collapsedIds),
    [deptTree, collapsedIds],
  );

  const parentOptions = useMemo(() => {
    const excluded = editingDept
      ? collectSubtreeIds(fullDeptTree, editingDept.id)
      : new Set<string>();
    return buildParentOptions(fullDeptTree, excluded);
  }, [editingDept, fullDeptTree]);

  const toggleCollapse = useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const handleToggleExpandAll = () => {
    setExpandedIds(isAllExpanded ? new Set() : new Set(allBranchIds));
  };

  const openCreateModal = (parentNode?: DepartmentNode) => {
    setEditingDept(null);
    setFormState(createEmptyDepartmentForm(parentNode?.id ?? null));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (node: DepartmentNode) => {
    setEditingDept(node);
    setFormState({
      parentId: node.parentId ?? ROOT_PARENT_VALUE,
      name: node.name,
      code: node.code,
      leader: node.leader,
      email: node.email,
      order: String(node.order),
      status: node.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const rawPayload = {
      parentId:
        formState.parentId === ROOT_PARENT_VALUE ? null : formState.parentId || null,
      name: formState.name.trim(),
      code: formState.code.trim(),
      leader: formState.leader.trim(),
      email: formState.email.trim(),
      order: Number(formState.order),
      status: formState.status,
    };

    if (editingDept) {
      const parsed = updateDepartmentSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setSubmitting(true);
      try {
        await departmentsApi.update(editingDept.id, parsed.data);
        setModalOpen(false);
        setReloadToken((n) => n + 1);
        showToast({ title: t('crud.updateSuccess'), variant: 'success' });
      } catch (error) {
        setFormError(getApiErrorMessage(error, t('crud.loadFailed')));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = createDepartmentSchema.safeParse(rawPayload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setSubmitting(true);
    try {
      await departmentsApi.create(parsed.data);
      setModalOpen(false);
      setReloadToken((n) => n + 1);
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDepartment = async (target: DepartmentNode) => {
    const toastId = showToast({
      variant: 'loading',
      placement: 'top-center',
      title: t('crud.deleting', { name: target.name }),
    });
    try {
      await departmentsApi.remove(target.id);
      setReloadToken((n) => n + 1);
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
  };

  const resolvedLoadError =
    loadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : loadError;
  const showInitialSkeleton = loading && visibleRows.length === 0;
  const hasActiveFilters = Boolean(searchInput.trim() || statusFilter !== 'all');

  const handleSearchSubmit = () => {
    setDebouncedKeyword(searchInput.trim());
    setReloadToken((n) => n + 1);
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
        loading={loading}
      />

      <Card className="glass-panel flex min-w-0 flex-col rounded-2xl py-4 ring-0 md:min-h-0 md:flex-1">
        <CardContent className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[15px] font-semibold tracking-tight text-foreground sm:text-base">
                {t('sysDepts.listTitle')}
              </h2>
              <Badge
                variant="secondary"
                className="border-0 bg-secondary text-[11px] font-medium text-secondary-foreground tabular-nums"
              >
                {t('crud.totalCount', { count: formatInt(totalCount) })}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-expanded={isAllExpanded}
                disabled={allBranchIds.length === 0}
                onClick={handleToggleExpandAll}
                className="touch-target h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                {isAllExpanded ? (
                  <IconChevronsUp aria-hidden="true" data-icon="inline-start" />
                ) : (
                  <IconChevronsDown aria-hidden="true" data-icon="inline-start" />
                )}
                <span>
                  {isAllExpanded ? t('sysMenus.collapseAll') : t('sysMenus.expandAll')}
                </span>
              </Button>

              <AccessControl code="system:dept:create">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openCreateModal()}
                  className="touch-target h-8 rounded-full px-3.5 text-xs font-medium"
                >
                  <IconPlus aria-hidden="true" data-icon="inline-start" />
                  <span>{t('sysDepts.createTitle')}</span>
                </Button>
              </AccessControl>

              <Button
                type="button"
                variant={searchOpen ? 'default' : 'secondary'}
                size="icon"
                aria-label={t('searchForm.togglePanel')}
                aria-pressed={searchOpen}
                title={t('searchForm.togglePanel')}
                onClick={() => setSearchOpen((prev) => !prev)}
                className={cn(
                  'touch-target size-8 rounded-full border-0',
                  searchOpen
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]',
                )}
              >
                <IconSearch aria-hidden="true" className="size-3.5" />
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="icon"
                disabled={loading}
                aria-label={t('crud.refresh')}
                title={t('crud.refresh')}
                onClick={() => setReloadToken((n) => n + 1)}
                className="touch-target size-8 rounded-full border-0 bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                <IconReload
                  aria-hidden="true"
                  className={cn('size-3.5', loading && 'animate-spin')}
                />
              </Button>
            </div>
          </div>

          {resolvedLoadError ? (
            <Alert variant="destructive" className="shrink-0 rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>{resolvedLoadError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setReloadToken((n) => n + 1)}
                >
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {!loading && visibleRows.length === 0 ? (
            <Empty className="rounded-xl border border-dashed border-border bg-muted/40 py-10 md:min-h-0 md:flex-1 md:justify-center">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconInbox aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('crud.noData')}</EmptyTitle>
                <EmptyDescription>{t('crud.noDataDesc')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={captionId}
              aria-busy={loading || undefined}
              className="overflow-x-auto rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring md:min-h-0 md:flex-1 md:overflow-auto"
            >
              <Table disableContainer className="min-w-[840px]">
                <caption id={captionId} className="visually-hidden">
                  {t('sysDepts.title')}
                </caption>
                <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0">
                  <TableRow className="hover:bg-transparent">
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.name')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.code')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.leader')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.email')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.members')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                    >
                      {t('sysDepts.col.order')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('crud.status')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                    >
                      {t('crud.actions')}
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody
                  className={cn(
                    loading &&
                      visibleRows.length > 0 &&
                      'opacity-55 transition-opacity',
                  )}
                >
                  {showInitialSkeleton
                    ? Array.from({ length: 5 }, (_, index) => (
                        <TableRow key={`skeleton-${index}`}>
                          {Array.from({ length: 8 }, (__, cellIdx) => (
                            <TableCell key={cellIdx} className="px-3 py-3">
                              <Skeleton
                                className={cn('h-4', cellIdx === 0 ? 'w-36' : 'w-20')}
                              />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    : visibleRows.map(({ node, depth, hasChildren }) => {
                        const isExpanded = hasChildren && !collapsedIds.has(node.id);
                        return (
                          <TableRow key={node.id} className="text-[13px]">
                            <th
                              scope="row"
                              className="px-3 py-2.5 text-left font-normal"
                            >
                              <div
                                className="flex items-center gap-2"
                                style={{ paddingInlineStart: `${depth * 22}px` }}
                              >
                                {hasChildren ? (
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    aria-label={
                                      isExpanded
                                        ? `${t('sysMenus.collapseAll')} ${node.name}`
                                        : `${t('sysMenus.expandAll')} ${node.name}`
                                    }
                                    onClick={() => toggleCollapse(node.id)}
                                    className="flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                  >
                                    <IconChevronRight
                                      aria-hidden="true"
                                      className={cn(
                                        'size-3.5 transition-transform duration-150',
                                        isExpanded && 'rotate-90',
                                      )}
                                    />
                                  </button>
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="size-5 shrink-0"
                                  />
                                )}

                                <span
                                  aria-hidden="true"
                                  className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground"
                                >
                                  <IconBuilding className="size-3.5" />
                                </span>

                                <span className="truncate font-semibold text-foreground">
                                  {node.name}
                                </span>
                              </div>
                            </th>

                            <TableCell className="px-3 py-2.5">
                              <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                                {node.code}
                              </code>
                            </TableCell>

                            <TableCell className="px-3 py-2.5 text-xs font-medium text-foreground">
                              {node.leader || '—'}
                            </TableCell>

                            <TableCell className="px-3 py-2.5 text-xs text-muted-foreground">
                              {node.email || '—'}
                            </TableCell>

                            <TableCell className="px-3 py-2.5">
                              <Badge
                                variant="secondary"
                                className="gap-1 border-0 bg-secondary px-2 text-[11px] font-medium text-secondary-foreground tabular-nums"
                              >
                                <IconUsers aria-hidden="true" className="size-3" />
                                <span>
                                  {t('sysDepts.memberCount', {
                                    count: formatInt(node.memberCount),
                                  })}
                                </span>
                              </Badge>
                            </TableCell>

                            <TableCell className="px-3 py-2.5 text-right text-xs text-muted-foreground tabular-nums">
                              {formatInt(node.order)}
                            </TableCell>

                            <TableCell className="px-3 py-2.5">
                              <StatusBadge
                                status={node.status}
                                label={
                                  node.status === 'active'
                                    ? t('crud.statusActive')
                                    : t('crud.statusDisabled')
                                }
                              />
                            </TableCell>

                            <TableCell className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <AccessControl code="system:dept:create">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => openCreateModal(node)}
                                    className="touch-target h-7 rounded-lg px-1.5 text-xs text-muted-foreground hover:text-foreground"
                                  >
                                    <IconPlus
                                      aria-hidden="true"
                                      data-icon="inline-start"
                                    />
                                    <span>{t('sysDepts.addChild')}</span>
                                  </Button>
                                </AccessControl>

                                <AccessControl code="system:dept:update">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`${t('crud.edit')} ${node.name}`}
                                    onClick={() => openEditModal(node)}
                                    className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                                  >
                                    <IconEdit aria-hidden="true" className="size-4" />
                                  </Button>
                                </AccessControl>

                                <AccessControl code="system:dept:delete">
                                  <Popconfirm
                                    title={t('crud.confirmDelete')}
                                    description={t('crud.deletePrompt', {
                                      name: node.name,
                                    })}
                                    confirmLabel={t('crud.confirmAction')}
                                    cancelLabel={t('common.cancel')}
                                    variant="destructive"
                                    onConfirm={() => handleDeleteDepartment(node)}
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t('crud.delete')} ${node.name}`}
                                      className="touch-target rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                                    >
                                      <IconTrash
                                        aria-hidden="true"
                                        className="size-4"
                                      />
                                    </Button>
                                  </Popconfirm>
                                </AccessControl>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <CrudModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setFormError(null);
        }}
        title={editingDept ? t('sysDepts.editTitle') : t('sysDepts.createTitle')}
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-parent`} className="text-xs">
              {t('sysDepts.field.parent')}
            </Label>
            <Select
              value={formState.parentId}
              onValueChange={(value) => {
                setFormError(null);
                setFormState((prev) => ({ ...prev, parentId: value }));
              }}
            >
              <SelectTrigger
                id={`${idPrefix}-parent`}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectGroup>
                  <SelectItem value={ROOT_PARENT_VALUE} className="text-xs">
                    {t('sysDepts.field.rootOption')}
                  </SelectItem>
                  {parentOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id} className="text-xs">
                      {'\u00A0'.repeat(opt.depth * 3)}
                      {opt.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-name`} className="text-xs">
                {t('sysDepts.field.name')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-name`}
                name="name"
                value={formState.name}
                required
                maxLength={60}
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, name: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-code`} className="text-xs">
                {t('sysDepts.field.code')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-code`}
                name="code"
                value={formState.code}
                required
                minLength={2}
                maxLength={40}
                placeholder="ENG-CORE"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, code: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-leader`} className="text-xs">
                {t('sysDepts.field.leader')}
              </Label>
              <Input
                id={`${idPrefix}-leader`}
                name="leader"
                value={formState.leader}
                maxLength={60}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, leader: event.target.value }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-email`} className="text-xs">
                {t('sysDepts.field.email')}
              </Label>
              <Input
                id={`${idPrefix}-email`}
                name="email"
                type="email"
                value={formState.email}
                maxLength={120}
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, email: event.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-order`} className="text-xs">
                {t('sysDepts.field.order')}
              </Label>
              <Input
                id={`${idPrefix}-order`}
                name="order"
                type="number"
                inputMode="numeric"
                min={0}
                max={999}
                value={formState.order}
                className="tabular-nums"
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, order: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-status`} className="text-xs">
                {t('crud.status')}
              </Label>
              <Select
                value={formState.status}
                onValueChange={(value) =>
                  setFormState((prev) => ({ ...prev, status: value as EntityStatus }))
                }
              >
                <SelectTrigger
                  id={`${idPrefix}-status`}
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
          </div>
        </div>
      </CrudModal>
    </div>
  );
}
