import {
  IconAlertCircle,
  IconBellRinging,
  IconCheck,
  IconComponents,
  IconLayoutList,
  IconLock,
  IconPencil,
  IconReload,
  IconTag,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import type { EntityStatus } from '@shared/rbac';
import type { UploadedFileRecord } from '@shared/upload';
import { useAccess } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import {
  ConfirmDialog,
  CrudModal,
  DataTable,
  FileUploader,
  StatusBadge,
  createDataTableColumnHelper,
  type StatusBadgeTone,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { uploadsApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

type KitCategory =
  | 'Data Display'
  | 'Overlay'
  | 'Form & Input'
  | 'Access Control'
  | 'Navigation'
  | 'Feedback';

interface KitCatalogItem {
  id: string;
  name: string;
  category: KitCategory;
  version: string;
  owner: string;
  usageCount: number;
  status: EntityStatus;
  updatedAt: string;
}

interface DemoFormState {
  name: string;
  category: KitCategory;
  status: EntityStatus;
  remark: string;
}

const KIT_CATEGORIES: readonly KitCategory[] = [
  'Data Display',
  'Overlay',
  'Form & Input',
  'Access Control',
  'Navigation',
  'Feedback',
];

const KIT_CATALOG_ITEMS: readonly KitCatalogItem[] = [
  {
    id: 'KIT-01',
    name: 'DataTable',
    category: 'Data Display',
    version: '2.4.0',
    owner: 'Design System',
    usageCount: 38,
    status: 'active',
    updatedAt: '2026-11-28',
  },
  {
    id: 'KIT-02',
    name: 'DataTablePagination',
    category: 'Data Display',
    version: '2.1.0',
    owner: 'Design System',
    usageCount: 34,
    status: 'active',
    updatedAt: '2026-11-26',
  },
  {
    id: 'KIT-03',
    name: 'CrudModal',
    category: 'Overlay',
    version: '1.9.2',
    owner: 'Platform Core',
    usageCount: 29,
    status: 'active',
    updatedAt: '2026-11-24',
  },
  {
    id: 'KIT-04',
    name: 'ConfirmDialog',
    category: 'Overlay',
    version: '1.8.0',
    owner: 'Platform Core',
    usageCount: 41,
    status: 'active',
    updatedAt: '2026-11-22',
  },
  {
    id: 'KIT-05',
    name: 'FileUploader',
    category: 'Form & Input',
    version: '1.6.1',
    owner: 'Storage Squad',
    usageCount: 17,
    status: 'active',
    updatedAt: '2026-11-21',
  },
  {
    id: 'KIT-06',
    name: 'StatusBadge',
    category: 'Data Display',
    version: '2.0.3',
    owner: 'Design System',
    usageCount: 64,
    status: 'active',
    updatedAt: '2026-11-20',
  },
  {
    id: 'KIT-07',
    name: 'PermissionTree',
    category: 'Access Control',
    version: '1.5.0',
    owner: 'RBAC Team',
    usageCount: 12,
    status: 'active',
    updatedAt: '2026-11-19',
  },
  {
    id: 'KIT-08',
    name: 'AccessControl Guard',
    category: 'Access Control',
    version: '2.2.0',
    owner: 'RBAC Team',
    usageCount: 53,
    status: 'active',
    updatedAt: '2026-11-18',
  },
  {
    id: 'KIT-09',
    name: 'CommandSearch',
    category: 'Navigation',
    version: '1.7.4',
    owner: 'Workspace UX',
    usageCount: 14,
    status: 'active',
    updatedAt: '2026-11-17',
  },
  {
    id: 'KIT-10',
    name: 'OpenTabsBar',
    category: 'Navigation',
    version: '2.3.1',
    owner: 'Workspace UX',
    usageCount: 11,
    status: 'active',
    updatedAt: '2026-11-16',
  },
  {
    id: 'KIT-11',
    name: 'ToastStack',
    category: 'Feedback',
    version: '1.4.0',
    owner: 'Design System',
    usageCount: 49,
    status: 'active',
    updatedAt: '2026-11-15',
  },
  {
    id: 'KIT-12',
    name: 'MetricKpiCard',
    category: 'Data Display',
    version: '1.3.2',
    owner: 'Analytics Team',
    usageCount: 27,
    status: 'active',
    updatedAt: '2026-11-14',
  },
  {
    id: 'KIT-13',
    name: 'RolePolicyDrawer',
    category: 'Access Control',
    version: '1.2.0',
    owner: 'RBAC Team',
    usageCount: 9,
    status: 'active',
    updatedAt: '2026-11-12',
  },
  {
    id: 'KIT-14',
    name: 'OrgTreeTable',
    category: 'Data Display',
    version: '1.5.4',
    owner: 'Directory Team',
    usageCount: 15,
    status: 'active',
    updatedAt: '2026-11-10',
  },
  {
    id: 'KIT-15',
    name: 'DictSelectField',
    category: 'Form & Input',
    version: '1.1.0',
    owner: 'Platform Core',
    usageCount: 21,
    status: 'active',
    updatedAt: '2026-11-08',
  },
  {
    id: 'KIT-16',
    name: 'LegacyModalSheet',
    category: 'Overlay',
    version: '0.9.8',
    owner: 'Platform Core',
    usageCount: 3,
    status: 'disabled',
    updatedAt: '2026-10-29',
  },
  {
    id: 'KIT-17',
    name: 'FilterPillToolbar',
    category: 'Navigation',
    version: '1.6.0',
    owner: 'Analytics Team',
    usageCount: 23,
    status: 'active',
    updatedAt: '2026-10-27',
  },
  {
    id: 'KIT-18',
    name: 'LockScreenOverlay',
    category: 'Access Control',
    version: '1.4.1',
    owner: 'Security Ops',
    usageCount: 8,
    status: 'active',
    updatedAt: '2026-10-25',
  },
  {
    id: 'KIT-19',
    name: 'InlineErrorBanner',
    category: 'Feedback',
    version: '1.2.3',
    owner: 'Design System',
    usageCount: 31,
    status: 'active',
    updatedAt: '2026-10-22',
  },
  {
    id: 'KIT-20',
    name: 'CsvExportButton',
    category: 'Form & Input',
    version: '1.0.5',
    owner: 'Directory Team',
    usageCount: 16,
    status: 'active',
    updatedAt: '2026-10-20',
  },
  {
    id: 'KIT-21',
    name: 'StaticBreadcrumbV1',
    category: 'Navigation',
    version: '0.8.4',
    owner: 'Workspace UX',
    usageCount: 2,
    status: 'disabled',
    updatedAt: '2026-10-18',
  },
  {
    id: 'KIT-22',
    name: 'EmptyStatePanel',
    category: 'Feedback',
    version: '1.7.0',
    owner: 'Design System',
    usageCount: 44,
    status: 'active',
    updatedAt: '2026-10-15',
  },
  {
    id: 'KIT-23',
    name: 'SkeletonRowSet',
    category: 'Feedback',
    version: '1.3.0',
    owner: 'Design System',
    usageCount: 26,
    status: 'active',
    updatedAt: '2026-10-12',
  },
  {
    id: 'KIT-24',
    name: 'LegacyTagChip',
    category: 'Data Display',
    version: '0.7.2',
    owner: 'Design System',
    usageCount: 4,
    status: 'disabled',
    updatedAt: '2026-10-08',
  },
];

const BADGE_TONES: readonly {
  tone: StatusBadgeTone;
  labelKey:
    | 'sysDicts.color.default'
    | 'sysDicts.color.success'
    | 'sysDicts.color.warning'
    | 'sysDicts.color.danger'
    | 'sysDicts.color.accent';
  usageHint: string;
}[] = [
  {
    tone: 'default',
    labelKey: 'sysDicts.color.default',
    usageHint: 'Inactive, archived, or neutral metadata',
  },
  {
    tone: 'success',
    labelKey: 'sysDicts.color.success',
    usageHint: 'Active, healthy, verified, or permitted',
  },
  {
    tone: 'warning',
    labelKey: 'sysDicts.color.warning',
    usageHint: 'Pending review, degraded, or expiring soon',
  },
  {
    tone: 'danger',
    labelKey: 'sysDicts.color.danger',
    usageHint: 'Denied, failed, revoked, or destructive state',
  },
  {
    tone: 'accent',
    labelKey: 'sysDicts.color.accent',
    usageHint: 'Highlighted category, built-in role, or featured item',
  },
];

const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;
const columnHelper = createDataTableColumnHelper<KitCatalogItem>();

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError || error instanceof Error) {
    return error.message || fallback;
  }
  return fallback;
}

export function ComponentsKitPage() {
  const { locale, t } = useI18n();
  const { showToast, updateToast } = useToast();
  const { hasPermission } = useAccess();

  const canReadUploads = hasPermission('file:upload:read');
  const canCreateUploads = hasPermission('file:upload:create');

  // Section 1: Live FileUploader state
  const [files, setFiles] = useState<UploadedFileRecord[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(canReadUploads);
  const [loadFilesError, setLoadFilesError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Section 2: Interactive DataTable + Pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EntityStatus>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(5);

  // Section 3: Modals, Confirmations & Toasts state
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formState, setFormState] = useState<DemoFormState>({
    name: 'Audit Log Drawer',
    category: 'Overlay',
    status: 'active',
    remark: 'Reusable slide-over detail viewer wired to system audit streams.',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [savedPreview, setSavedPreview] = useState<DemoFormState>({
    name: 'Audit Log Drawer',
    category: 'Overlay',
    status: 'active',
    remark: 'Reusable slide-over detail viewer wired to system audit streams.',
  });
  const [confirmCount, setConfirmCount] = useState(0);

  const nameFieldId = useId();
  const categoryFieldId = useId();
  const statusFieldId = useId();
  const remarkFieldId = useId();

  useEffect(() => {
    if (!canReadUploads) return;

    let cancelled = false;
    async function loadUploads() {
      try {
        const list = await uploadsApi.list();
        if (!cancelled) {
          setFiles(list);
          setLoadFilesError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadFilesError(getErrorMessage(error, t('crud.loadFailed')));
        }
      } finally {
        if (!cancelled) {
          setLoadingFiles(false);
        }
      }
    }

    void loadUploads();
    return () => {
      cancelled = true;
    };
  }, [canReadUploads, t]);

  const handleRefreshFiles = useCallback(async () => {
    if (!canReadUploads || loadingFiles) return;
    setLoadingFiles(true);
    setLoadFilesError(null);
    try {
      const list = await uploadsApi.list();
      setFiles(list);
    } catch (error) {
      const message = getErrorMessage(error, t('crud.loadFailed'));
      setLoadFilesError(message);
      showToast({
        variant: 'error',
        title: t('crud.actionFailed', { message }),
      });
    } finally {
      setLoadingFiles(false);
    }
  }, [canReadUploads, loadingFiles, showToast, t]);

  const handleUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const created = await uploadsApi.upload(file);
        setFiles((prev) => [created, ...prev]);
        showToast({
          variant: 'success',
          title: t('upload.success', { name: created.originalName }),
        });
      } catch (error) {
        const message = getErrorMessage(error, 'Request failed');
        showToast({
          variant: 'error',
          title: t('upload.failed', { message }),
        });
        throw error;
      } finally {
        setUploading(false);
      }
    },
    [showToast, t],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      const target = files.find((item) => item.id === id);
      const name = target?.originalName ?? id;
      const toastId = showToast({
        variant: 'loading',
        placement: 'top-center',
        title: t('crud.deleting', { name }),
      });
      try {
        await uploadsApi.remove(id);
        setFiles((prev) => prev.filter((item) => item.id !== id));
        updateToast(toastId, {
          variant: 'success',
          title: t('upload.deleted', { name }),
        });
      } catch (error) {
        const message = getErrorMessage(error, 'Request failed');
        updateToast(toastId, {
          variant: 'error',
          title: t('crud.actionFailed', { message }),
        });
        throw error;
      }
    },
    [files, showToast, t, updateToast],
  );

  // Filtered & paginated catalog records
  const filteredCatalog = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return KIT_CATALOG_ITEMS.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        item.id.toLowerCase().includes(normalizedQuery) ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery) ||
        item.owner.toLowerCase().includes(normalizedQuery) ||
        item.version.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedCatalog = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCatalog.slice(start, start + pageSize);
  }, [filteredCatalog, pageSize, safePage]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('id', {
        header: 'ID',
        enableHiding: false,
        meta: {
          label: 'ID',
          cellClassName: 'font-mono text-xs text-muted-foreground tabular-nums',
        },
      }),
      columnHelper.accessor('name', {
        header: 'Component',
        meta: {
          label: 'Component',
          cellClassName: 'font-medium text-foreground',
        },
      }),
      columnHelper.accessor('category', {
        header: 'Category',
        meta: { label: 'Category' },
        cell: (info) => (
          <Badge
            variant="secondary"
            className="border-0 bg-muted text-[11px] font-medium text-foreground"
          >
            {info.getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor('version', {
        header: 'Version',
        meta: {
          label: 'Version',
          cellClassName: 'font-mono text-xs text-muted-foreground tabular-nums',
        },
        cell: (info) => `v${info.getValue()}`,
      }),
      columnHelper.accessor('owner', {
        header: 'Maintainer',
        meta: {
          label: 'Maintainer',
          cellClassName: 'text-muted-foreground',
        },
      }),
      columnHelper.accessor('usageCount', {
        header: 'Usages',
        meta: {
          label: 'Usages',
          align: 'right',
          cellClassName: 'font-medium tabular-nums',
        },
      }),
      columnHelper.accessor('status', {
        header: t('crud.status'),
        meta: { label: t('crud.status') },
        cell: (info) => {
          const status = info.getValue();
          return (
            <StatusBadge
              status={status}
              label={
                status === 'active' ? t('crud.statusActive') : t('crud.statusDisabled')
              }
            />
          );
        },
      }),
      columnHelper.accessor('updatedAt', {
        header: t('crud.updatedAt'),
        meta: {
          label: t('crud.updatedAt'),
          align: 'right',
          cellClassName: 'text-xs text-muted-foreground tabular-nums',
        },
      }),
    ],
    [t],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    setPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value: string) => {
    if (value === 'all' || value === 'active' || value === 'disabled') {
      setStatusFilter(value);
      setPage(1);
    }
  }, []);

  const handlePageSizeChange = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  }, []);

  const handleOpenModal = () => {
    setFormState(savedPreview);
    setFormError(null);
    setModalOpen(true);
  };

  const handleModalSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = formState.name.trim();
    if (!trimmedName) {
      setFormError('Component name is required.');
      return;
    }

    const nextPreview: DemoFormState = {
      ...formState,
      name: trimmedName,
      remark: formState.remark.trim(),
    };
    setSavedPreview(nextPreview);
    setFormError(null);
    setModalOpen(false);
    showToast({
      variant: 'success',
      title: t('crud.updateSuccess'),
      description: `${nextPreview.name} · ${nextPreview.category}`,
    });
  };

  const handleConfirmArchive = () => {
    setConfirmOpen(false);
    setConfirmCount((count) => count + 1);
    showToast({
      variant: 'success',
      title: t('kitDemo.confirmTitle'),
      description: t('crud.updateSuccess'),
    });
  };

  const handleTriggerToast = () => {
    showToast({
      variant: 'success',
      placement: 'top-right',
      title: t('kitDemo.toastDemoTitle'),
      description: t('kitDemo.toastDemoDesc'),
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Page Header */}
      <Card className="glass-panel min-w-0 rounded-2xl ring-0">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"
            >
              <IconComponents className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  {t('kitDemo.title')}
                </h1>
                <Badge
                  variant="secondary"
                  className="border-0 bg-secondary text-[11px] font-medium text-secondary-foreground tabular-nums"
                >
                  {t('crud.totalCount', { count: KIT_CATALOG_ITEMS.length })}
                </Badge>
              </div>
              <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                {t('kitDemo.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone="success"
              label={`${t('crud.totalCount', { count: files.length })} · API`}
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 1: Live FileUploader */}
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconUpload aria-hidden="true" className="size-4 text-primary" />
            <span>{t('kitDemo.uploadSection')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('kitDemo.uploadDesc')}
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!canReadUploads || loadingFiles}
              onClick={() => {
                void handleRefreshFiles();
              }}
              className="h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
            >
              <IconReload
                aria-hidden="true"
                data-icon="inline-start"
                className={cn(loadingFiles && 'animate-spin')}
              />
              <span>{t('crud.refresh')}</span>
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-0">
          {!canCreateUploads ? (
            <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/45 px-3.5 py-2.5 text-xs text-muted-foreground">
              <IconLock
                aria-hidden="true"
                className="size-4 shrink-0 text-foreground"
              />
              <span>
                {t('forbidden.requiredPermission', {
                  permission: 'file:upload:create',
                })}
              </span>
            </div>
          ) : null}

          {loadFilesError ? (
            <Alert
              variant="destructive"
              className="border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]"
            >
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--danger-soft-foreground)]">
                <span>{loadFilesError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    void handleRefreshFiles();
                  }}
                >
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <FileUploader
            files={files}
            uploading={uploading}
            disabled={!canCreateUploads}
            deletePermission="file:upload:delete"
            onUpload={handleUpload}
            onDelete={handleDelete}
            labels={{
              dropTitle: t('upload.dropTitle'),
              dropSubtitle: t('upload.dropHint', { maxSize: '5 MB' }),
              selectButton: t('upload.browse'),
              uploading: t('upload.uploading'),
              emptyList: t('upload.empty'),
              openFile: t('upload.preview'),
              deleteFile: t('upload.delete'),
              deleteConfirmTitle: t('crud.confirmDelete'),
              deleteConfirmDesc: (name) => t('crud.deletePrompt', { name }),
              confirmLabel: t('crud.confirmAction'),
              cancelLabel: t('common.cancel'),
              deleteDisabledReason: t('forbidden.requiredPermission', {
                permission: 'file:upload:delete',
              }),
              sizeLimitError: (maxLabel) =>
                t('upload.maxSizeError', { name: 'file', maxSize: maxLabel }),
              typeError: (mime) => t('upload.invalidTypeError', { name: mime }),
              uploadFailed: t('upload.failed', { message: t('crud.loadFailed') }),
              uploadedFilesCount: (count) => t('crud.totalCount', { count }),
            }}
          />
        </CardContent>
      </Card>

      {/* Section 2: Interactive DataTable + Pagination */}
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconLayoutList aria-hidden="true" className="size-4 text-primary" />
            <span>{t('kitDemo.paginationSection')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('kitDemo.paginationDesc')}
          </CardDescription>
        </CardHeader>

        <CardContent className="min-w-0 pt-0">
          <DataTable
            data={pagedCatalog}
            columns={columns}
            getRowId={(row) => row.id}
            caption={t('kitDemo.paginationSection')}
            searchValue={searchQuery}
            onSearchChange={handleSearchChange}
            searchPlaceholder={t('crud.search')}
            emptyTitle={t('crud.noData')}
            emptyDescription={t('crud.noDataDesc')}
            labels={{
              searchAria: t('crud.search'),
              clearSearch: t('users.clearSearch'),
              columnsButton: locale === 'zh-CN' ? '列显示' : 'Columns',
              columnsMenuLabel: locale === 'zh-CN' ? '切换可见列' : 'Toggle columns',
              sortableDescription: t('users.sortableDesc'),
            }}
            toolbarLeft={
              <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                <SelectTrigger
                  size="sm"
                  aria-label={t('crud.status')}
                  className="h-8 rounded-xl bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    <SelectItem value="all" className="text-xs">
                      {t('crud.allStatuses')}
                    </SelectItem>
                    <SelectItem value="active" className="text-xs">
                      {t('crud.statusActive')}
                    </SelectItem>
                    <SelectItem value="disabled" className="text-xs">
                      {t('crud.statusDisabled')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            }
            toolbarRight={
              <Badge
                variant="secondary"
                className="h-7 border-0 bg-muted px-2.5 text-[11px] font-medium text-muted-foreground tabular-nums"
              >
                {t('crud.totalCount', { count: filteredCatalog.length })}
              </Badge>
            }
            pagination={{
              page: safePage,
              pageSize,
              total: filteredCatalog.length,
              onPageChange: setPage,
              onPageSizeChange: handlePageSizeChange,
              pageSizeOptions: PAGE_SIZE_OPTIONS,
              labels: {
                showing: (from, to, total) =>
                  t('pagination.showing', { from, to, total }),
                empty: t('crud.noData'),
                rowsPerPage: t('pagination.rowsPerPage'),
                pageOf: (current, totalPagesCount) =>
                  t('pagination.pageOf', {
                    page: current,
                    totalPages: totalPagesCount,
                  }),
                firstPage: t('pagination.first'),
                previousPage: t('pagination.prev'),
                nextPage: t('pagination.next'),
                lastPage: t('pagination.last'),
              },
            }}
          />
        </CardContent>
      </Card>

      {/* Section 3 & 4 side-by-side on wide screens */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Section 3: Modals, Confirmations & Toasts */}
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconBellRinging aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.feedbackSection')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.feedbackDesc')}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="default"
                onClick={handleOpenModal}
                className="touch-target rounded-lg"
              >
                <IconPencil aria-hidden="true" data-icon="inline-start" />
                <span>{t('kitDemo.openDrawer')}</span>
              </Button>

              <Button
                type="button"
                variant="destructive"
                onClick={() => setConfirmOpen(true)}
                className="touch-target rounded-lg"
              >
                <IconTrash aria-hidden="true" data-icon="inline-start" />
                <span>{t('kitDemo.openConfirm')}</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={handleTriggerToast}
                className="touch-target rounded-lg border-0 bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                <IconBellRinging aria-hidden="true" data-icon="inline-start" />
                <span>{t('kitDemo.triggerToast')}</span>
              </Button>
            </div>

            {/* Live Form Preview Card */}
            <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-muted/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {savedPreview.name}
                  </span>
                  <Badge
                    variant="secondary"
                    className="border-0 bg-background text-[11px] font-medium text-muted-foreground ring-1 ring-border/70"
                  >
                    {savedPreview.category}
                  </Badge>
                </div>
                <StatusBadge
                  status={savedPreview.status}
                  label={
                    savedPreview.status === 'active'
                      ? t('crud.statusActive')
                      : t('crud.statusDisabled')
                  }
                />
              </div>
              <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                {savedPreview.remark || t('crud.remarkPlaceholder')}
              </p>
              {confirmCount > 0 ? (
                <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  <IconCheck
                    aria-hidden="true"
                    className="size-3.5 text-[var(--success)]"
                  />
                  <span>
                    {t('kitDemo.confirmTitle')} × {confirmCount}
                  </span>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Section 4: Semantic Status & Dict Badges */}
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconTag aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.badgesSection')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.badgesDesc')}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3.5 pt-0">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BADGE_TONES.map((item) => (
                <div
                  key={item.tone}
                  className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      tone=&quot;{item.tone}&quot;
                    </span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge tone={item.tone} label={t(item.labelKey)} />
                    </div>
                  </div>
                  <span className="text-[11px] leading-relaxed text-muted-foreground">
                    {item.usageHint}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">
                  status=&quot;active&quot; | &quot;disabled&quot;
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status="active" label={t('crud.statusActive')} />
                  <StatusBadge status="disabled" label={t('crud.statusDisabled')} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CrudModal Demo */}
      <CrudModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={t('kitDemo.drawerTitle')}
        description={t('kitDemo.drawerDesc')}
        submitLabel={t('crud.save')}
        cancelLabel={t('common.cancel')}
        onSubmit={handleModalSubmit}
      >
        <div className="flex flex-col gap-4">
          {formError ? (
            <Alert
              variant="destructive"
              className="border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]"
            >
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs text-[var(--danger-soft-foreground)]">
                {formError}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={nameFieldId} className="text-xs font-medium">
              {t('sysUsers.field.name')}
            </Label>
            <Input
              id={nameFieldId}
              value={formState.name}
              onChange={(event) => {
                setFormState((prev) => ({ ...prev, name: event.target.value }));
                if (formError) setFormError(null);
              }}
              placeholder="e.g. Audit Log Drawer"
              aria-invalid={Boolean(formError)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={categoryFieldId} className="text-xs font-medium">
                Category
              </Label>
              <Select
                value={formState.category}
                onValueChange={(nextCategory) =>
                  setFormState((prev) => ({
                    ...prev,
                    category: nextCategory as KitCategory,
                  }))
                }
              >
                <SelectTrigger
                  id={categoryFieldId}
                  className="h-8 w-full rounded-lg bg-[var(--control-bg)] px-2.5 text-sm hover:bg-[var(--control-bg-hover)]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {KIT_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category} className="text-xs">
                        {category}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={statusFieldId} className="text-xs font-medium">
                {t('crud.status')}
              </Label>
              <Select
                value={formState.status}
                onValueChange={(nextStatus) =>
                  setFormState((prev) => ({
                    ...prev,
                    status: nextStatus as EntityStatus,
                  }))
                }
              >
                <SelectTrigger
                  id={statusFieldId}
                  className="h-8 w-full rounded-lg bg-[var(--control-bg)] px-2.5 text-sm hover:bg-[var(--control-bg-hover)]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={remarkFieldId} className="text-xs font-medium">
              {t('crud.remark')}
            </Label>
            <Textarea
              id={remarkFieldId}
              rows={3}
              value={formState.remark}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, remark: event.target.value }))
              }
              placeholder={t('crud.remarkPlaceholder')}
              className="text-sm"
            />
          </div>
        </div>
      </CrudModal>

      {/* ConfirmDialog Demo */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('kitDemo.confirmTitle')}
        description={t('kitDemo.confirmDesc')}
        confirmLabel={t('crud.delete')}
        cancelLabel={t('common.cancel')}
        variant="destructive"
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
