import {
  useTable,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnVisibilityState,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import {
  IconArrowDown,
  IconArrowsSort,
  IconArrowUp,
  IconInbox,
  IconReload,
  IconSearch,
  IconX,
} from '@tabler/icons-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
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
import { cn } from '@/lib/utils';
import {
  dataTableFeatures,
  type DataTableColumnDef,
  type DataTableColumnMeta,
} from './dataTableConfig';
import {
  DataTableColumnSettings,
  type ColumnSettingDescriptor,
} from './DataTableColumnSettings';
import {
  DataTablePagination,
  type DataTablePaginationLabels,
} from './DataTablePagination';

export interface DataTablePaginationConfig {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
  labels?: DataTablePaginationLabels;
}

export interface DataTableLabels {
  searchAria?: string;
  clearSearch?: string;
  columnsButton?: string;
  columnsMenuLabel?: string;
  sortableDescription?: string;
  sortAnnouncement?: (
    label: string,
    direction: 'ascending' | 'descending',
    count: number,
  ) => string;
}

export interface DataTableProps<TData extends RowData> {
  data: readonly TData[];
  columns: ReadonlyArray<DataTableColumnDef<TData>>;
  getRowId: (originalRow: TData, index: number) => string;
  caption: string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** Optional fixed table header title on the left of the toolbar. */
  headerTitle?: ReactNode;
  /** Optional badge rendered right next to headerTitle. */
  headerBadge?: ReactNode;
  /** Optional search-panel toggle button in the right toolbar cluster. */
  searchOpen?: boolean;
  onToggleSearch?: () => void;
  /** Optional refresh icon button in the right toolbar cluster. */
  onRefresh?: () => void;
  refreshing?: boolean;
  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
  pagination?: DataTablePaginationConfig;
  minWidthClassName?: string;
  enableColumnVisibility?: boolean;
  /** Fill remaining viewport height on desktop so only the table body scrolls internally. */
  fillHeight?: boolean;
  skeletonRowCount?: number;
  labels?: DataTableLabels;
  className?: string;
}

function getAlignmentClass(align: DataTableColumnMeta['align']): string {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  caption,
  loading = false,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search query or filters.',
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  headerTitle,
  headerBadge,
  searchOpen,
  onToggleSearch,
  onRefresh,
  refreshing = false,
  toolbarLeft,
  toolbarRight,
  pagination,
  minWidthClassName = 'min-w-[720px]',
  enableColumnVisibility = true,
  fillHeight = false,
  skeletonRowCount = 5,
  labels,
  className,
}: DataTableProps<TData>) {
  const { t } = useI18n();
  const captionId = useId();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([]);
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>({
    start: [],
    end: [],
  });
  const [sortAnnouncement, setSortAnnouncement] = useState('');

  const tableData = useMemo(() => [...data], [data]);
  const tableColumns = useMemo(() => [...columns], [columns]);

  const table = useTable({
    features: dataTableFeatures,
    data: tableData,
    columns: tableColumns,
    getRowId,
    enableMultiSort: false,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnPinningChange: setColumnPinning,
    state: {
      sorting,
      columnVisibility,
      columnOrder,
      columnPinning,
    },
  });

  const visibleRows = table.getRowModel().rows;
  const visibleLeafColumns = table.getVisibleLeafColumns();
  const allLeafColumns = table.getAllLeafColumns();
  const defaultColumnOrder = useMemo(
    () => allLeafColumns.map((col) => col.id),
    [allLeafColumns],
  );
  const columnDescriptors: ColumnSettingDescriptor[] = enableColumnVisibility
    ? allLeafColumns.map((column) => {
        const meta = column.columnDef.meta;
        const label =
          meta?.label ??
          (typeof column.columnDef.header === 'string'
            ? column.columnDef.header
            : column.id);
        return {
          id: column.id,
          label,
          canHide: column.getCanHide(),
          canPin: column.getCanPin(),
        };
      })
    : [];

  const showToolbar =
    Boolean(headerTitle) ||
    Boolean(onSearchChange) ||
    Boolean(toolbarLeft) ||
    Boolean(toolbarRight) ||
    Boolean(onToggleSearch) ||
    Boolean(onRefresh) ||
    columnDescriptors.length > 0;

  const sortableDesc = labels?.sortableDescription ?? 'Sortable column';
  const showInitialSkeleton = loading && visibleRows.length === 0;

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-3',
        fillHeight && 'md:min-h-0 md:flex-1',
        className,
      )}
    >
      <div role="status" aria-live="polite" className="visually-hidden">
        {sortAnnouncement}
      </div>

      {showToolbar ? (
        <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {headerTitle ? (
              <div className="flex items-center gap-2">
                <h2 className="m-0 text-[15px] font-semibold tracking-tight text-foreground sm:text-base">
                  {headerTitle}
                </h2>
                {headerBadge}
              </div>
            ) : null}

            {onSearchChange ? (
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <IconSearch
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={searchValue}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={labels?.searchAria ?? searchPlaceholder}
                  className="h-8 rounded-xl bg-[var(--control-bg)] pr-8 pl-8 text-xs shadow-none [&::-webkit-search-cancel-button]:hidden"
                />
                {searchValue ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={labels?.clearSearch ?? 'Clear search'}
                    onClick={() => onSearchChange('')}
                    className="absolute top-1/2 right-1.5 size-5 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground"
                  >
                    <IconX aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ) : null}

            {toolbarLeft}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {toolbarRight}

            {onToggleSearch ? (
              <Button
                type="button"
                variant={searchOpen ? 'default' : 'secondary'}
                size="icon"
                aria-label={t('searchForm.togglePanel')}
                aria-pressed={Boolean(searchOpen)}
                title={t('searchForm.togglePanel')}
                onClick={onToggleSearch}
                className={cn(
                  'touch-target size-8 rounded-full border-0',
                  searchOpen
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]',
                )}
              >
                <IconSearch aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}

            {onRefresh ? (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                disabled={refreshing}
                aria-label={t('crud.refresh')}
                title={t('crud.refresh')}
                onClick={onRefresh}
                className="touch-target size-8 rounded-full border-0 bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                <IconReload
                  aria-hidden="true"
                  className={cn('size-3.5', refreshing && 'animate-spin')}
                />
              </Button>
            ) : null}

            {columnDescriptors.length > 0 ? (
              <DataTableColumnSettings
                columns={columnDescriptors}
                defaultOrder={defaultColumnOrder}
                columnOrder={columnOrder}
                columnVisibility={columnVisibility}
                columnPinning={columnPinning}
                buttonLabel={labels?.columnsButton}
                onApply={(next) => {
                  setColumnOrder(next.columnOrder);
                  setColumnVisibility(next.columnVisibility);
                  setColumnPinning(next.columnPinning);
                }}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {!loading && visibleRows.length === 0 ? (
        <Empty
          className={cn(
            'rounded-xl border border-dashed border-border bg-muted/40 py-10',
            fillHeight && 'md:min-h-0 md:flex-1 md:justify-center',
          )}
        >
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconInbox aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          aria-busy={loading || undefined}
          className={cn(
            'rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring',
            fillHeight
              ? 'overflow-x-auto md:min-h-0 md:flex-1 md:overflow-auto'
              : 'overflow-x-auto',
          )}
        >
          <Table disableContainer className={cn(minWidthClassName)}>
            <caption id={captionId} className="visually-hidden">
              {caption}
            </caption>

            <TableHeader
              className={cn(
                fillHeight
                  ? 'sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0'
                  : 'bg-muted/55',
              )}
            >
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  {headerGroup.headers.map((header) => {
                    const sortState = header.column.getIsSorted();
                    const ariaSort =
                      sortState === 'asc'
                        ? 'ascending'
                        : sortState === 'desc'
                          ? 'descending'
                          : undefined;
                    const meta = header.column.columnDef.meta;
                    const isStringHeader =
                      typeof header.column.columnDef.header === 'string';
                    const canAutoSort =
                      !header.isPlaceholder &&
                      isStringHeader &&
                      header.column.getCanSort();
                    const headerText = isStringHeader
                      ? (header.column.columnDef.header as string)
                      : '';

                    const pinned = header.column.getIsPinned();

                    return (
                      <TableHead
                        key={header.id}
                        scope="col"
                        aria-sort={ariaSort}
                        className={cn(
                          'h-9 px-3 text-xs font-medium text-muted-foreground',
                          getAlignmentClass(meta?.align),
                          pinned === 'start' &&
                            'sticky left-0 z-30 bg-muted shadow-[1px_0_0_var(--border)]',
                          pinned === 'end' &&
                            'sticky right-0 z-30 bg-muted shadow-[-1px_0_0_var(--border)]',
                          meta?.headerClassName,
                        )}
                      >
                        {header.isPlaceholder ? null : canAutoSort ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            aria-description={sortableDesc}
                            className={cn(
                              'h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground',
                              meta?.align === 'right'
                                ? '-mr-2 ml-auto'
                                : meta?.align === 'center'
                                  ? 'mx-auto'
                                  : '-ml-2',
                            )}
                            onClick={() => {
                              const isAsc = sortState === 'asc';
                              const nextDir = isAsc ? 'descending' : 'ascending';
                              header.column.toggleSorting(isAsc);
                              setSortAnnouncement(
                                labels?.sortAnnouncement
                                  ? labels.sortAnnouncement(
                                      headerText,
                                      nextDir,
                                      visibleRows.length,
                                    )
                                  : `Sorted by ${headerText}, ${nextDir}, ${visibleRows.length} rows`,
                              );
                            }}
                          >
                            <span>{headerText}</span>
                            {sortState === 'asc' ? (
                              <IconArrowUp aria-hidden="true" data-icon="inline-end" />
                            ) : sortState === 'desc' ? (
                              <IconArrowDown
                                aria-hidden="true"
                                data-icon="inline-end"
                              />
                            ) : (
                              <IconArrowsSort
                                aria-hidden="true"
                                data-icon="inline-end"
                                className="opacity-60"
                              />
                            )}
                          </Button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>

            <TableBody
              className={cn(
                loading && visibleRows.length > 0 && 'opacity-55 transition-opacity',
              )}
            >
              {showInitialSkeleton
                ? Array.from({ length: skeletonRowCount }, (_, rowIdx) => (
                    <TableRow
                      key={`skeleton-${rowIdx}`}
                      className="hover:bg-transparent"
                    >
                      {visibleLeafColumns.map((column, colIdx) => (
                        <TableCell key={column.id} className="px-3 py-3">
                          <Skeleton
                            className={cn(
                              'h-4',
                              colIdx === 0
                                ? 'w-32'
                                : colIdx === visibleLeafColumns.length - 1
                                  ? 'ml-auto w-16'
                                  : 'w-24',
                            )}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : visibleRows.map((row) => (
                    <TableRow key={row.id} className="text-[13px]">
                      {row.getVisibleCells().map((cell) => {
                        const meta = cell.column.columnDef.meta;
                        const pinned = cell.column.getIsPinned();
                        return (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              'px-3 py-2.5',
                              getAlignmentClass(meta?.align),
                              pinned === 'start' &&
                                'sticky left-0 z-10 bg-card shadow-[1px_0_0_var(--border)]',
                              pinned === 'end' &&
                                'sticky right-0 z-10 bg-card shadow-[-1px_0_0_var(--border)]',
                              meta?.cellClassName,
                            )}
                          >
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pagination ? (
        <DataTablePagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.onPageChange}
          onPageSizeChange={pagination.onPageSizeChange}
          pageSizeOptions={pagination.pageSizeOptions}
          labels={pagination.labels}
          disabled={loading}
          className="shrink-0"
        />
      ) : null}
    </div>
  );
}
