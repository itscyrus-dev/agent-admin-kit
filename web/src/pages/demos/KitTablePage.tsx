import { IconCopy, IconEye, IconPencil, IconTrash } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import type { EntityStatus } from '@shared/rbac';
import { useToast } from '@/components/common/toastContext';
import {
  ActionGroup,
  CrudSearchForm,
  CrudSearchSelect,
  DataTable,
  EllipsisText,
  StatusBadge,
  createDataTableColumnHelper,
} from '@/components/kit';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';

interface KitCatalogRow {
  id: string;
  name: string;
  category: string;
  importPath: string;
  description: string;
  status: EntityStatus;
}

const CATALOG_ROWS: readonly KitCatalogRow[] = [
  {
    id: 'KIT-01',
    name: 'SchemaForm',
    category: 'Forms',
    importPath: '@/components/kit',
    description:
      'Declarative 1-2 column form builder with 12 field types and validation states.',
    status: 'active',
  },
  {
    id: 'KIT-02',
    name: 'Combobox',
    category: 'Inputs',
    importPath: '@/components/kit',
    description:
      'Searchable autocomplete select with descriptions and clearable button.',
    status: 'active',
  },
  {
    id: 'KIT-03',
    name: 'TagInput',
    category: 'Inputs',
    importPath: '@/components/kit',
    description:
      'Multi-tag chip input supporting Enter/comma add, Backspace delete, and deduplication.',
    status: 'active',
  },
  {
    id: 'KIT-04',
    name: 'KeyValueEditor',
    category: 'Inputs',
    importPath: '@/components/kit',
    description: 'Dynamic key-value pairs editor for headers, env vars, and metadata.',
    status: 'active',
  },
  {
    id: 'KIT-05',
    name: 'IconPicker',
    category: 'Inputs',
    importPath: '@/components/kit',
    description:
      'Searchable Tabler icon picker across 7 admin categories with DynamicIcon.',
    status: 'active',
  },
  {
    id: 'KIT-06',
    name: 'AreaTrendChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Theme-synced gradient area trend chart (layered or stacked).',
    status: 'active',
  },
  {
    id: 'KIT-07',
    name: 'BarComparisonChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Grouped, stacked, or horizontal bar comparison chart.',
    status: 'active',
  },
  {
    id: 'KIT-08',
    name: 'LineTrendChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Multi-series trend line chart with optional dashed benchmark lines.',
    status: 'active',
  },
  {
    id: 'KIT-09',
    name: 'DonutPieChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Donut distribution chart with centered total KPI and legend.',
    status: 'active',
  },
  {
    id: 'KIT-10',
    name: 'RadarMetricChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Multi-dimension radar benchmark comparison chart.',
    status: 'active',
  },
  {
    id: 'KIT-11',
    name: 'RadialProgressChart',
    category: 'Charts',
    importPath: '@/components/kit',
    description: 'Circular SLO / quota progress gauge with centered percentage.',
    status: 'active',
  },
  {
    id: 'KIT-12',
    name: 'DataTable',
    category: 'Data',
    importPath: '@/components/kit',
    description:
      'TanStack Table v9 with column pinning, reordering, visibility, sorting, and pagination.',
    status: 'active',
  },
  {
    id: 'KIT-13',
    name: 'ActionGroup',
    category: 'Data',
    importPath: '@/components/kit',
    description:
      'Casbin-aware row action bar with Popconfirm and automatic DropdownMenu overflow.',
    status: 'active',
  },
  {
    id: 'KIT-14',
    name: 'DescriptionList',
    category: 'Display',
    importPath: '@/components/kit',
    description:
      'Responsive 1-3 column key-value detail grid with copyable and mono values.',
    status: 'active',
  },
  {
    id: 'KIT-15',
    name: 'EllipsisText',
    category: 'Display',
    importPath: '@/components/kit',
    description:
      'Single/multi-line text truncation with Tooltip and optional copy button.',
    status: 'active',
  },
  {
    id: 'KIT-16',
    name: 'StatCard & CountTo',
    category: 'Display',
    importPath: '@/components/kit',
    description:
      'KPI metric card with animated number counter, trend badge, and skeleton mode.',
    status: 'active',
  },
  {
    id: 'KIT-17',
    name: 'StepIndicator',
    category: 'Display',
    importPath: '@/components/kit',
    description: 'Multi-step wizard and approval workflow progress indicator.',
    status: 'active',
  },
  {
    id: 'KIT-18',
    name: 'Timeline',
    category: 'Display',
    importPath: '@/components/kit',
    description:
      'Vertical audit log and activity history timeline with semantic status dots.',
    status: 'active',
  },
  {
    id: 'KIT-19',
    name: 'JsonViewer',
    category: 'Display',
    importPath: '@/components/kit',
    description: 'Formatted JSON payload inspector with one-click copy.',
    status: 'active',
  },
  {
    id: 'KIT-20',
    name: 'CrudModal',
    category: 'Overlays',
    importPath: '@/components/kit',
    description:
      'Right-side Drawer or centered Dialog form overlay with submitting close guard.',
    status: 'active',
  },
  {
    id: 'KIT-21',
    name: 'FileUploader',
    category: 'Upload',
    importPath: '@/components/kit',
    description:
      'Drag-and-drop multipart file upload wired to /api/v1/uploads with RBAC delete.',
    status: 'active',
  },
];

const columnHelper = createDataTableColumnHelper<KitCatalogRow>();

export function KitTablePage() {
  const { t, locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const { showToast } = useToast();

  const [keyword, setKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return CATALOG_ROWS.filter((row) => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, keyword]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, pageSize, safePage],
  );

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
        header: isZh ? '组件名' : 'Component',
        meta: {
          label: isZh ? '组件名' : 'Component',
          cellClassName: 'font-medium text-foreground',
        },
      }),
      columnHelper.accessor('category', {
        header: isZh ? '分类' : 'Category',
        meta: { label: isZh ? '分类' : 'Category' },
        cell: (info) => <Badge variant="secondary">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor('description', {
        header: isZh ? '使用场景（EllipsisText）' : 'Scenario (EllipsisText)',
        meta: { label: isZh ? '使用场景' : 'Scenario' },
        cell: (info) => (
          <div className="max-w-xs">
            <EllipsisText text={info.getValue()} lineClamp={1} />
          </div>
        ),
      }),
      columnHelper.accessor('status', {
        header: t('crud.status'),
        meta: { label: t('crud.status') },
        cell: (info) => (
          <StatusBadge
            status={info.getValue()}
            label={
              info.getValue() === 'active'
                ? t('crud.statusActive')
                : t('crud.statusDisabled')
            }
          />
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: t('crud.actions'),
        enableHiding: false,
        meta: { label: t('crud.actions'), align: 'right' },
        cell: ({ row }) => (
          <ActionGroup
            maxVisible={2}
            items={[
              {
                key: 'view',
                label: isZh ? '查看' : 'View',
                icon: IconEye,
                onClick: () => {
                  showToast({ variant: 'info', title: row.original.name });
                },
              },
              {
                key: 'edit',
                label: t('crud.edit'),
                icon: IconPencil,
                onClick: () => {
                  showToast({
                    variant: 'info',
                    title: `${t('crud.edit')} ${row.original.name}`,
                  });
                },
              },
              {
                key: 'copy',
                label: isZh ? '复制导入路径' : 'Copy Import',
                icon: IconCopy,
                onClick: () => {
                  showToast({
                    variant: 'success',
                    title: `import { ${row.original.name} } from '${row.original.importPath}'`,
                  });
                },
              },
              {
                key: 'delete',
                label: t('crud.delete'),
                icon: IconTrash,
                danger: true,
                confirm: {
                  title: t('crud.confirmDelete'),
                  description: row.original.name,
                },
                onClick: () => {
                  showToast({
                    variant: 'success',
                    title: `Simulated delete: ${row.original.name}`,
                  });
                },
              },
            ]}
          />
        ),
      }),
    ],
    [isZh, showToast, t],
  );

  return (
    <div className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
      <CrudSearchForm
        fields={[
          {
            key: 'keyword',
            label: isZh ? '关键字' : 'Keyword',
            content: (
              <Input
                value={keyword}
                placeholder={isZh ? '搜索组件名或场景...' : 'Search kit components...'}
                onChange={(event) => {
                  setKeyword(event.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-xl"
              />
            ),
          },
          {
            key: 'category',
            label: isZh ? '分类' : 'Category',
            content: (
              <CrudSearchSelect
                ariaLabel={isZh ? '组件分类' : 'Component category'}
                value={categoryFilter}
                onValueChange={(next) => {
                  setCategoryFilter(next);
                  setPage(1);
                }}
                options={[
                  { value: 'all', label: isZh ? '全部分类' : 'All Categories' },
                  { value: 'Forms', label: 'Forms' },
                  { value: 'Inputs', label: 'Inputs' },
                  { value: 'Charts', label: 'Charts' },
                  { value: 'Data', label: 'Data' },
                  { value: 'Display', label: 'Display' },
                  { value: 'Overlays', label: 'Overlays' },
                  { value: 'Upload', label: 'Upload' },
                ]}
              />
            ),
          },
        ]}
        onSearch={() => setPage(1)}
        onReset={() => {
          setKeyword('');
          setCategoryFilter('all');
          setPage(1);
        }}
        canReset={Boolean(keyword) || categoryFilter !== 'all'}
      />

      <DataTable
        fillHeight
        data={paged}
        columns={columns}
        getRowId={(row) => row.id}
        headerTitle={
          isZh ? '组件套件列表（DataTable + ActionGroup）' : 'Component Kit Table'
        }
        headerBadge={
          <Badge variant="secondary" className="tabular-nums">
            {t('crud.totalCount', { count: filtered.length })}
          </Badge>
        }
        caption={isZh ? '组件套件目录' : 'Component Kit Catalog'}
        emptyTitle={t('crud.noData')}
        emptyDescription={t('crud.noDataDesc')}
        pagination={{
          page: safePage,
          pageSize,
          total: filtered.length,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
          pageSizeOptions: [6, 8, 15, 25],
          labels: {
            showing: (from, to, total) => t('pagination.showing', { from, to, total }),
            empty: t('crud.noData'),
            rowsPerPage: t('pagination.rowsPerPage'),
            pageOf: (cur, tot) =>
              t('pagination.pageOf', { page: cur, totalPages: tot }),
            firstPage: t('pagination.first'),
            previousPage: t('pagination.prev'),
            nextPage: t('pagination.next'),
            lastPage: t('pagination.last'),
          },
        }}
      />
    </div>
  );
}
