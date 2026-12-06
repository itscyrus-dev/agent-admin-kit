import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export interface DataTablePaginationLabels {
  showing?: (from: number, to: number, total: number) => string;
  empty?: string;
  rowsPerPage?: string;
  pageOf?: (page: number, totalPages: number) => string;
  firstPage?: string;
  previousPage?: string;
  nextPage?: string;
  lastPage?: string;
}

export interface DataTablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
  labels?: DataTablePaginationLabels;
  disabled?: boolean;
  className?: string;
}

const DEFAULT_PAGE_SIZE_OPTIONS: readonly number[] = [10, 20, 50];

export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  labels,
  disabled = false,
  className,
}: DataTablePaginationProps) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);

  const from = total === 0 ? 0 : (currentPage - 1) * safePageSize + 1;
  const to = total === 0 ? 0 : Math.min(total, currentPage * safePageSize);

  const canPrev = !disabled && currentPage > 1 && total > 0;
  const canNext = !disabled && currentPage < totalPages && total > 0;

  const summaryText =
    total === 0
      ? (labels?.empty ?? 'Showing 0 of 0')
      : labels?.showing
        ? labels.showing(from, to, total)
        : `Showing ${from}–${to} of ${total}`;

  const pageText = labels?.pageOf
    ? labels.pageOf(currentPage, totalPages)
    : `Page ${currentPage} of ${totalPages}`;

  const rowsPerPageLabel = labels?.rowsPerPage ?? 'Rows';

  return (
    <div
      className={cn(
        'flex flex-col gap-3 pt-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <p className="m-0 tabular-nums">{summaryText}</p>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{rowsPerPageLabel}</span>
          <Select
            value={String(safePageSize)}
            disabled={disabled}
            onValueChange={(nextValue) => {
              const parsed = Number(nextValue);
              if (Number.isInteger(parsed) && parsed > 0) {
                onPageSizeChange(parsed);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label={rowsPerPageLabel}
              className="h-7 min-w-[4.25rem] rounded-xl bg-[var(--control-bg)] px-2.5 text-xs font-medium text-foreground tabular-nums hover:bg-[var(--control-bg-hover)]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                {pageSizeOptions.map((option) => (
                  <SelectItem
                    key={option}
                    value={String(option)}
                    className="text-xs tabular-nums"
                  >
                    {option}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <span className="font-medium text-foreground tabular-nums">{pageText}</span>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            disabled={!canPrev}
            aria-label={labels?.firstPage ?? 'First page'}
            onClick={() => onPageChange(1)}
            className="touch-target rounded-full border-0 bg-[var(--control-bg)] text-xs text-foreground hover:bg-[var(--control-bg-hover)]"
          >
            <IconChevronsLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            disabled={!canPrev}
            aria-label={labels?.previousPage ?? 'Previous page'}
            onClick={() => onPageChange(currentPage - 1)}
            className="touch-target rounded-full border-0 bg-[var(--control-bg)] text-xs text-foreground hover:bg-[var(--control-bg-hover)]"
          >
            <IconChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            disabled={!canNext}
            aria-label={labels?.nextPage ?? 'Next page'}
            onClick={() => onPageChange(currentPage + 1)}
            className="touch-target rounded-full border-0 bg-[var(--control-bg)] text-xs text-foreground hover:bg-[var(--control-bg-hover)]"
          >
            <IconChevronRight aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            disabled={!canNext}
            aria-label={labels?.lastPage ?? 'Last page'}
            onClick={() => onPageChange(totalPages)}
            className="touch-target rounded-full border-0 bg-[var(--control-bg)] text-xs text-foreground hover:bg-[var(--control-bg-hover)]"
          >
            <IconChevronsRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
