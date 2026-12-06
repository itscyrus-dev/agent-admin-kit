import { type Icon } from '@tabler/icons-react';
import { type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CountTo } from './CountTo';

export type StatCardTrend = 'up' | 'down' | 'neutral';

export interface StatCardProps {
  title: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  animate?: boolean;
  delta?: string;
  trend?: StatCardTrend;
  description?: string;
  icon?: Icon;
  footer?: ReactNode;
  loading?: boolean;
  className?: string;
}

const TREND_BADGE_CLASSES: Record<StatCardTrend, string> = {
  up: 'bg-[var(--success-soft)] text-[var(--success-soft-foreground)]',
  down: 'bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]',
  neutral: 'bg-secondary text-secondary-foreground',
};

export function StatCard({
  title,
  value,
  prefix,
  suffix,
  decimals = 0,
  animate = true,
  delta,
  trend = 'neutral',
  description,
  icon: IconComp,
  footer,
  loading = false,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <Card
        data-slot="stat-card"
        className={cn(
          'rounded-2xl border border-border/80 bg-card shadow-none',
          className,
        )}
      >
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="size-8 rounded-xl" />
          </div>
          <Skeleton className="h-7 w-28 rounded-lg" />
          <Skeleton className="h-3.5 w-36 rounded-md" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      data-slot="stat-card"
      className={cn(
        'rounded-2xl border border-border/80 bg-card shadow-none',
        className,
      )}
    >
      <CardContent className="flex flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-muted-foreground">
            {title}
          </span>
          {IconComp ? (
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--selected-bg)] text-[var(--selected-foreground)]"
            >
              <IconComp className="size-4" />
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {typeof value === 'number' && animate ? (
              <CountTo
                value={value}
                prefix={prefix}
                suffix={suffix}
                decimals={decimals}
              />
            ) : (
              <span>
                {prefix}
                {value}
                {suffix}
              </span>
            )}
          </div>

          {delta ? (
            <Badge
              className={cn('text-[11px] font-medium', TREND_BADGE_CLASSES[trend])}
            >
              {delta}
            </Badge>
          ) : null}
        </div>

        {description ? (
          <p className="m-0 text-xs text-muted-foreground">{description}</p>
        ) : null}

        {footer ? (
          <div className="border-t border-border/70 pt-2 text-xs text-muted-foreground">
            {footer}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
