import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type MetricCardTone = 'primary' | 'surface';

export type StatusBadgeColor = 'accent' | 'default' | 'warning' | 'danger' | 'success';

interface MetricCardProps {
  title: string;
  value: ReactNode;
  unit?: string;
  tone?: MetricCardTone;
  badge?: {
    text: string;
    color?: StatusBadgeColor;
  };
  details?: ReactNode;
  sampleNote?: string;
  className?: string;
}

const BADGE_CLASS: Record<StatusBadgeColor, string> = {
  accent: 'bg-accent text-accent-foreground',
  default: 'bg-secondary text-secondary-foreground',
  warning: 'bg-muted text-muted-foreground',
  danger: 'bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]',
  success: 'bg-secondary text-foreground',
};

export function MetricCard({
  title,
  value,
  unit,
  tone = 'surface',
  badge,
  details,
  sampleNote,
  className,
}: MetricCardProps) {
  const isPrimary = tone === 'primary';

  return (
    <Card
      data-kpi-tone={tone}
      className={cn(
        'glass-panel min-w-0 gap-2.5 rounded-2xl bg-card ring-0',
        className,
      )}
    >
      <CardHeader className="min-h-6 items-center gap-2 pb-0">
        <CardTitle className="flex items-center gap-1.5 text-sm leading-5 font-medium text-muted-foreground">
          {isPrimary ? (
            <span
              aria-hidden="true"
              className="inline-block size-2 shrink-0 rounded-full bg-primary"
            />
          ) : null}
          <span>{title}</span>
        </CardTitle>
        {badge ? (
          <CardAction>
            <Badge
              variant="secondary"
              className={cn(
                'text-[11px] font-medium',
                BADGE_CLASS[badge.color ?? 'default'],
              )}
            >
              {badge.text}
            </Badge>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-1.5 pb-0">
        <p
          className={cn(
            'm-0 flex items-baseline gap-1.5 text-3xl leading-none font-bold tracking-tight tabular-nums sm:text-[2rem]',
            isPrimary ? 'text-primary' : 'text-foreground',
          )}
        >
          <span>{value}</span>
          {unit ? (
            <span className="text-xs font-medium text-muted-foreground">{unit}</span>
          ) : null}
        </p>

        {sampleNote ? (
          <p className="m-0 text-[11px] leading-snug text-muted-foreground">
            {sampleNote}
          </p>
        ) : null}
      </CardContent>

      {details ? (
        <CardFooter className="mt-auto flex flex-col items-start gap-0.5 pt-1 text-xs text-muted-foreground/85 tabular-nums">
          {details}
        </CardFooter>
      ) : null}
    </Card>
  );
}
