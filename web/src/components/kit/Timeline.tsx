import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type TimelineTone = 'default' | 'success' | 'warning' | 'danger' | 'accent';

export interface TimelineEntry {
  key: string;
  title: string;
  description?: ReactNode;
  timestamp?: string;
  actor?: string;
  tone?: TimelineTone;
}

export interface TimelineProps {
  items: readonly TimelineEntry[];
  emptyText?: string;
  className?: string;
}

const DOT_CLASSES: Record<TimelineTone, string> = {
  default: 'bg-muted-foreground',
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  danger: 'bg-destructive',
  accent: 'bg-primary',
};

export function Timeline({
  items,
  emptyText = 'No activity recorded yet.',
  className,
}: TimelineProps) {
  if (items.length === 0) {
    return (
      <p className="m-0 py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
    );
  }

  return (
    <ol
      data-slot="timeline"
      className={cn('m-0 flex list-none flex-col gap-0 p-0', className)}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const tone = item.tone ?? 'default';
        return (
          <li key={item.key} className="relative flex gap-3 pb-4 last:pb-0">
            <div className="relative flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-card',
                  DOT_CLASSES[tone],
                )}
              />
              {!isLast ? (
                <span aria-hidden="true" className="mt-1 w-px flex-1 bg-border" />
              ) : null}
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {item.title}
                </span>
                {item.timestamp ? (
                  <time className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {item.timestamp}
                  </time>
                ) : null}
              </div>

              {item.description ? (
                <div className="text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </div>
              ) : null}

              {item.actor ? (
                <span className="text-[11px] text-muted-foreground">{item.actor}</span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
