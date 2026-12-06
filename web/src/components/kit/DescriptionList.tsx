import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

export interface DescriptionItem {
  key: string;
  label: string;
  value: ReactNode;
  /** Plain text value to copy when copyable is enabled. */
  copyText?: string;
  copyable?: boolean;
  mono?: boolean;
  span?: 1 | 2 | 3;
}

export interface DescriptionListProps {
  title?: string;
  extra?: ReactNode;
  items: readonly DescriptionItem[];
  columns?: 1 | 2 | 3;
  bordered?: boolean;
  emptyText?: string;
  copyLabel?: string;
  copiedLabel?: string;
  className?: string;
}

const GRID_COLUMNS_CLASS: Record<
  NonNullable<DescriptionListProps['columns']>,
  string
> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
};

const SPAN_CLASSES: Record<1 | 2 | 3, string> = {
  1: '',
  2: 'sm:col-span-2',
  3: 'sm:col-span-2 lg:col-span-3',
};

export function DescriptionList({
  title,
  extra,
  items,
  columns = 2,
  bordered = true,
  emptyText = '—',
  copyLabel,
  copiedLabel,
  className,
}: DescriptionListProps) {
  return (
    <section
      data-slot="description-list"
      className={cn(
        'flex flex-col gap-3 rounded-2xl bg-card',
        bordered && 'border border-border/80 p-4',
        className,
      )}
    >
      {title || extra ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
          {title ? (
            <h3 className="m-0 text-sm font-semibold tracking-tight text-foreground">
              {title}
            </h3>
          ) : (
            <span />
          )}
          {extra ? <div className="flex items-center gap-2">{extra}</div> : null}
        </div>
      ) : null}

      <dl className={cn('m-0 grid gap-x-5 gap-y-3.5', GRID_COLUMNS_CLASS[columns])}>
        {items.map((item) => {
          const isEmpty =
            item.value === null || item.value === undefined || item.value === '';
          const copyTarget =
            item.copyText ??
            (typeof item.value === 'string' || typeof item.value === 'number'
              ? String(item.value)
              : undefined);

          return (
            <div
              key={item.key}
              className={cn(
                'flex min-w-0 flex-col gap-1',
                item.span ? SPAN_CLASSES[item.span] : undefined,
              )}
            >
              <dt className="text-xs font-medium text-muted-foreground">
                {item.label}
              </dt>
              <dd
                className={cn(
                  'm-0 flex min-w-0 items-center gap-1.5 text-sm text-foreground',
                  item.mono && 'font-mono text-xs tabular-nums',
                )}
              >
                <span className="min-w-0 break-words">
                  {isEmpty ? (
                    <span className="text-muted-foreground">{emptyText}</span>
                  ) : (
                    item.value
                  )}
                </span>
                {item.copyable && copyTarget ? (
                  <CopyButton
                    text={copyTarget}
                    label={copyLabel}
                    copiedLabel={copiedLabel}
                  />
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
