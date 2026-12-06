import {
  IconAlertCircle,
  IconChevronRight,
  IconChevronsDown,
  IconChevronsUp,
  IconClick,
  IconEdit,
  IconFileText,
  IconFolder,
  IconInbox,
  IconPlus,
  IconReload,
  IconSearch,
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
  createMenuSchema,
  updateMenuSchema,
  type EntityStatus,
  type MenuNode,
  type MenuType,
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
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useI18n } from '@/i18n';
import { menusApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

const ROOT_PARENT_VALUE = '__root__';
const LOAD_ERROR_FALLBACK = '__LOAD_FAILED__';

interface VisibleMenuRow {
  node: MenuNode;
  depth: number;
  hasChildren: boolean;
}

interface ParentMenuOption {
  id: string;
  label: string;
  depth: number;
}

interface MenuFormState {
  parentId: string;
  type: MenuType;
  title: string;
  titleZh: string;
  path: string;
  viewId: string;
  permission: string;
  icon: string;
  order: string;
  visible: boolean;
  status: EntityStatus;
}

const TYPE_BADGE_CLASSES: Record<MenuType, string> = {
  directory: 'bg-primary text-primary-foreground',
  menu: 'bg-secondary text-secondary-foreground',
  button: 'bg-muted text-muted-foreground',
};

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function collectBranchIds(nodes: readonly MenuNode[]): string[] {
  const ids: string[] = [];
  const walk = (list: readonly MenuNode[]) => {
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

function countTreeNodes(nodes: readonly MenuNode[]): number {
  let count = 0;
  for (const node of nodes) {
    count += 1;
    if (node.children && node.children.length > 0) {
      count += countTreeNodes(node.children);
    }
  }
  return count;
}

function collectSubtreeIds(nodes: readonly MenuNode[], targetId: string): Set<string> {
  const excluded = new Set<string>();

  const collectAll = (node: MenuNode) => {
    excluded.add(node.id);
    for (const child of node.children ?? []) {
      collectAll(child);
    }
  };

  const findAndCollect = (list: readonly MenuNode[]) => {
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
  nodes: readonly MenuNode[],
  locale: 'en' | 'zh-CN',
  excludedIds: ReadonlySet<string>,
  depth = 0,
): ParentMenuOption[] {
  const options: ParentMenuOption[] = [];
  for (const node of nodes) {
    if (excludedIds.has(node.id) || node.type === 'button') continue;
    options.push({
      id: node.id,
      label: locale === 'zh-CN' ? node.titleZh || node.title : node.title,
      depth,
    });
    if (node.children && node.children.length > 0) {
      options.push(
        ...buildParentOptions(node.children, locale, excludedIds, depth + 1),
      );
    }
  }
  return options;
}

function flattenVisibleMenus(
  nodes: readonly MenuNode[],
  collapsedIds: ReadonlySet<string>,
  depth = 0,
): VisibleMenuRow[] {
  const rows: VisibleMenuRow[] = [];
  for (const node of nodes) {
    const children = node.children ?? [];
    const hasChildren = children.length > 0;
    rows.push({ node, depth, hasChildren });
    if (hasChildren && !collapsedIds.has(node.id)) {
      rows.push(...flattenVisibleMenus(children, collapsedIds, depth + 1));
    }
  }
  return rows;
}

function createEmptyMenuForm(
  parentId: string | null = null,
  defaultType: MenuType = 'menu',
): MenuFormState {
  return {
    parentId: parentId ?? ROOT_PARENT_VALUE,
    type: defaultType,
    title: '',
    titleZh: '',
    path: '',
    viewId: '',
    permission: '',
    icon: '',
    order: '1',
    visible: defaultType !== 'button',
    status: 'active',
  };
}

function MenuTypeIcon({ type }: { type: MenuType }) {
  if (type === 'directory') {
    return (
      <IconFolder aria-hidden="true" className="size-4 shrink-0 text-foreground" />
    );
  }
  if (type === 'menu') {
    return (
      <IconFileText
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
    );
  }
  return (
    <IconClick aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
  );
}

export function SystemMenusPage() {
  const { locale, formatInt, t } = useI18n();
  const { showToast, updateToast } = useToast();
  const idPrefix = useId();
  const captionId = `${idPrefix}-menus-caption`;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EntityStatus>('all');
  const [searchOpen, setSearchOpen] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  const [menuTree, setMenuTree] = useState<MenuNode[]>([]);
  const [fullMenuTree, setFullMenuTree] = useState<MenuNode[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuNode | null>(null);
  const [formState, setFormState] = useState<MenuFormState>(() =>
    createEmptyMenuForm(),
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

    async function fetchMenus() {
      const isFiltered = Boolean(debouncedKeyword) || statusFilter !== 'all';
      try {
        const [visibleTree, completeTree] = await Promise.all([
          menusApi.listTree({
            keyword: debouncedKeyword || undefined,
            status: statusFilter,
          }),
          isFiltered ? menusApi.listTree() : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setMenuTree(visibleTree);
        setFullMenuTree(completeTree ?? visibleTree);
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

    void fetchMenus();
    return () => {
      cancelled = true;
    };
  }, [debouncedKeyword, statusFilter, reloadToken, queryKey]);

  const allBranchIds = useMemo(() => collectBranchIds(menuTree), [menuTree]);
  const totalCount = useMemo(() => countTreeNodes(menuTree), [menuTree]);
  const collapsedIds = useMemo(() => {
    if (debouncedKeyword) return new Set<string>();
    return new Set(allBranchIds.filter((id) => !expandedIds.has(id)));
  }, [allBranchIds, debouncedKeyword, expandedIds]);
  const isAllExpanded =
    allBranchIds.length > 0 && allBranchIds.every((id) => expandedIds.has(id));
  const visibleRows = useMemo(
    () => flattenVisibleMenus(menuTree, collapsedIds),
    [menuTree, collapsedIds],
  );

  const parentOptions = useMemo(() => {
    const excluded = editingMenu
      ? collectSubtreeIds(fullMenuTree, editingMenu.id)
      : new Set<string>();
    return buildParentOptions(fullMenuTree, locale, excluded);
  }, [editingMenu, fullMenuTree, locale]);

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

  const openCreateModal = (parentNode?: MenuNode) => {
    setEditingMenu(null);
    const defaultType: MenuType = parentNode
      ? parentNode.type === 'directory'
        ? 'menu'
        : 'button'
      : 'directory';
    setFormState(createEmptyMenuForm(parentNode?.id ?? null, defaultType));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (node: MenuNode) => {
    setEditingMenu(node);
    setFormState({
      parentId: node.parentId ?? ROOT_PARENT_VALUE,
      type: node.type,
      title: node.title,
      titleZh: node.titleZh,
      path: node.path,
      viewId: node.viewId ?? '',
      permission: node.permission ?? '',
      icon: node.icon ?? '',
      order: String(node.order),
      visible: node.visible,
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
      type: formState.type,
      title: formState.title.trim(),
      titleZh: formState.titleZh.trim(),
      path: formState.path.trim(),
      viewId: formState.viewId.trim() || undefined,
      permission: formState.permission.trim() || undefined,
      icon: formState.icon.trim() || undefined,
      order: Number(formState.order),
      visible: formState.visible,
      status: formState.status,
    };

    if (editingMenu) {
      const parsed = updateMenuSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setSubmitting(true);
      try {
        await menusApi.update(editingMenu.id, parsed.data);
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

    const parsed = createMenuSchema.safeParse(rawPayload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setSubmitting(true);
    try {
      await menusApi.create(parsed.data);
      setModalOpen(false);
      setReloadToken((n) => n + 1);
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMenu = async (target: MenuNode) => {
    const label = locale === 'zh-CN' ? target.titleZh || target.title : target.title;
    const toastId = showToast({
      variant: 'loading',
      placement: 'top-center',
      title: t('crud.deleting', { name: label }),
    });
    try {
      await menusApi.remove(target.id);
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
                {t('sysMenus.listTitle')}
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

              <AccessControl code="system:menu:create">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openCreateModal()}
                  className="touch-target h-8 rounded-full px-3.5 text-xs font-medium"
                >
                  <IconPlus aria-hidden="true" data-icon="inline-start" />
                  <span>{t('sysMenus.createTitle')}</span>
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
              <Table disableContainer className="min-w-[900px]">
                <caption id={captionId} className="visually-hidden">
                  {t('sysMenus.title')}
                </caption>
                <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0">
                  <TableRow className="hover:bg-transparent">
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.title')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.type')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.path')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.permission')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.order')}
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-9 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {t('sysMenus.col.visible')}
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
                    ? Array.from({ length: 6 }, (_, index) => (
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
                        const primaryTitle =
                          locale === 'zh-CN' ? node.titleZh || node.title : node.title;
                        const secondaryTitle =
                          locale === 'zh-CN' ? node.title : node.titleZh;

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
                                        ? `${t('sysMenus.collapseAll')} ${primaryTitle}`
                                        : `${t('sysMenus.expandAll')} ${primaryTitle}`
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

                                <MenuTypeIcon type={node.type} />

                                <div className="flex min-w-0 flex-col">
                                  <span className="truncate font-medium text-foreground">
                                    {primaryTitle}
                                  </span>
                                  {secondaryTitle && secondaryTitle !== primaryTitle ? (
                                    <span className="truncate text-[11px] text-muted-foreground">
                                      {secondaryTitle}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </th>

                            <TableCell className="px-3 py-2.5">
                              <Badge
                                variant="secondary"
                                className={cn(
                                  'border-0 px-2 text-[11px] font-medium',
                                  TYPE_BADGE_CLASSES[node.type],
                                )}
                              >
                                {t(`sysMenus.type.${node.type}`)}
                              </Badge>
                            </TableCell>

                            <TableCell className="px-3 py-2.5">
                              {node.path ? (
                                <code className="font-mono text-xs text-foreground">
                                  {node.path}
                                </code>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            <TableCell className="px-3 py-2.5">
                              {node.permission ? (
                                <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                                  {node.permission}
                                </code>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            <TableCell className="px-3 py-2.5 text-right text-xs text-muted-foreground tabular-nums">
                              {formatInt(node.order)}
                            </TableCell>

                            <TableCell className="px-3 py-2.5">
                              <Badge
                                variant="secondary"
                                className={cn(
                                  'border-0 px-2 text-[11px] font-medium',
                                  node.visible
                                    ? 'bg-secondary text-foreground'
                                    : 'bg-muted text-muted-foreground',
                                )}
                              >
                                {node.visible
                                  ? t('sysMenus.visibleYes')
                                  : t('sysMenus.visibleNo')}
                              </Badge>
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
                                {node.type !== 'button' ? (
                                  <AccessControl code="system:menu:create">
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
                                      <span>{t('sysMenus.addChild')}</span>
                                    </Button>
                                  </AccessControl>
                                ) : null}

                                <AccessControl code="system:menu:update">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`${t('crud.edit')} ${primaryTitle}`}
                                    onClick={() => openEditModal(node)}
                                    className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                                  >
                                    <IconEdit aria-hidden="true" className="size-4" />
                                  </Button>
                                </AccessControl>

                                <AccessControl code="system:menu:delete">
                                  <Popconfirm
                                    title={t('crud.confirmDelete')}
                                    description={t('crud.deletePrompt', {
                                      name: primaryTitle,
                                    })}
                                    confirmLabel={t('crud.confirmAction')}
                                    cancelLabel={t('common.cancel')}
                                    variant="destructive"
                                    onConfirm={() => handleDeleteMenu(node)}
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t('crud.delete')} ${primaryTitle}`}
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
        title={editingMenu ? t('sysMenus.editTitle') : t('sysMenus.createTitle')}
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
              <Label htmlFor={`${idPrefix}-parent`} className="text-xs">
                {t('sysMenus.field.parent')}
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
                      {t('sysMenus.field.rootOption')}
                    </SelectItem>
                    {parentOptions.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id} className="text-xs">
                        {'\u00A0'.repeat(opt.depth * 3)}
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-type`} className="text-xs">
                {t('sysMenus.field.type')}
              </Label>
              <Select
                value={formState.type}
                onValueChange={(value) => {
                  const nextType = value as MenuType;
                  setFormError(null);
                  setFormState((prev) => ({
                    ...prev,
                    type: nextType,
                    visible: nextType === 'button' ? false : prev.visible,
                  }));
                }}
              >
                <SelectTrigger
                  id={`${idPrefix}-type`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    <SelectItem value="directory" className="text-xs">
                      {t('sysMenus.type.directory')}
                    </SelectItem>
                    <SelectItem value="menu" className="text-xs">
                      {t('sysMenus.type.menu')}
                    </SelectItem>
                    <SelectItem value="button" className="text-xs">
                      {t('sysMenus.type.button')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-title`} className="text-xs">
                {t('sysMenus.field.title')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-title`}
                name="title"
                value={formState.title}
                required
                maxLength={60}
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, title: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-titleZh`} className="text-xs">
                {t('sysMenus.field.titleZh')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-titleZh`}
                name="titleZh"
                value={formState.titleZh}
                required
                maxLength={60}
                onChange={(event) => {
                  setFormError(null);
                  setFormState((prev) => ({ ...prev, titleZh: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-path`} className="text-xs">
                {t('sysMenus.field.path')}
              </Label>
              <Input
                id={`${idPrefix}-path`}
                name="path"
                value={formState.path}
                maxLength={120}
                placeholder="/system/users"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, path: event.target.value }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-viewId`} className="text-xs">
                {t('sysMenus.field.viewId')}
              </Label>
              <Input
                id={`${idPrefix}-viewId`}
                name="viewId"
                value={formState.viewId}
                maxLength={60}
                placeholder="system-users"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, viewId: event.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-permission`} className="text-xs">
                {t('sysMenus.field.permission')}
              </Label>
              <Input
                id={`${idPrefix}-permission`}
                name="permission"
                value={formState.permission}
                maxLength={80}
                placeholder="system:user:read"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, permission: event.target.value }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-icon`} className="text-xs">
                {t('sysMenus.field.icon')}
              </Label>
              <Input
                id={`${idPrefix}-icon`}
                name="icon"
                value={formState.icon}
                maxLength={40}
                placeholder="users"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, icon: event.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-order`} className="text-xs">
                {t('sysMenus.field.order')}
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

          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5">
            <Label htmlFor={`${idPrefix}-visible`} className="cursor-pointer text-xs">
              {t('sysMenus.field.visible')}
            </Label>
            <Switch
              id={`${idPrefix}-visible`}
              checked={formState.visible}
              onCheckedChange={(checked) =>
                setFormState((prev) => ({ ...prev, visible: checked }))
              }
            />
          </div>
        </div>
      </CrudModal>
    </div>
  );
}
