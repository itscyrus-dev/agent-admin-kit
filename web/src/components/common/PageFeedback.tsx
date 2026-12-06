import {
  IconAlertCircle,
  IconAlertTriangle,
  IconInfoCircle,
  IconReload,
  IconRotate,
} from '@tabler/icons-react';
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export function PageSkeleton() {
  const { t } = useI18n();

  return (
    <div
      aria-busy="true"
      aria-label={t('feedback.loading')}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card
            key={idx}
            className={cn(
              'glass-panel gap-2.5 rounded-2xl ring-0',
              idx === 0 && 'col-span-2 lg:col-span-1',
            )}
          >
            <CardHeader className="pb-0">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="pb-0">
              <Skeleton className="h-8 w-20" />
            </CardContent>
            <CardFooter className="pt-1">
              <Skeleton className="h-3.5 w-28" />
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card className="glass-panel gap-3 rounded-2xl ring-0">
        <CardHeader className="flex flex-row items-center justify-between pb-0">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-32" />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Skeleton className="h-48 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </CardContent>
      </Card>
    </div>
  );
}

interface BlockingErrorProps {
  message: string;
  contextSummary: string;
  onRetry: () => void;
  onReset: () => void;
}

export function BlockingError({
  message,
  contextSummary,
  onRetry,
  onReset,
}: BlockingErrorProps) {
  const { t } = useI18n();

  return (
    <Alert
      variant="destructive"
      className="rounded-2xl border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-[var(--danger-soft-foreground)]"
    >
      <IconAlertCircle aria-hidden="true" />
      <AlertTitle className="text-sm font-semibold text-[var(--danger-soft-foreground)]">
        {t('feedback.errorTitle')}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-2.5 text-xs leading-relaxed text-[var(--danger-soft-foreground)]/90">
        <span>
          {message} ({contextSummary})
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onRetry}
            className="touch-target rounded-full border-0 bg-destructive text-xs font-medium text-white hover:bg-destructive/90"
          >
            <IconReload aria-hidden="true" data-icon="inline-start" />
            <span>{t('common.retry')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onReset}
            className="touch-target rounded-full border-0 bg-card text-xs font-medium text-[var(--danger-soft-foreground)] hover:bg-card/80"
          >
            <IconRotate aria-hidden="true" data-icon="inline-start" />
            <span>{t('feedback.resetFilters')}</span>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

interface RefreshWarningProps {
  message: string;
  snapshotAt: number;
  onRetry: () => void;
}

export function RefreshWarning({ message, snapshotAt, onRetry }: RefreshWarningProps) {
  const { formatTimestamp, t } = useI18n();

  return (
    <Alert className="rounded-xl border-[var(--warning-border)] bg-[var(--warning-soft)] py-2.5 pr-22 text-[var(--warning-soft-foreground)]">
      <IconAlertTriangle aria-hidden="true" />
      <AlertTitle className="text-xs font-semibold text-[var(--warning-soft-foreground)]">
        {t('feedback.refreshWarningTitle', {
          time: formatTimestamp(snapshotAt),
        })}
      </AlertTitle>
      <AlertDescription className="text-xs text-[var(--warning-soft-foreground)]/90">
        {message}
      </AlertDescription>
      <AlertAction className="top-1/2 -translate-y-1/2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={onRetry}
          className="touch-target rounded-full border-0 bg-card text-xs font-medium text-[var(--warning-soft-foreground)] hover:bg-card/85"
        >
          <IconReload aria-hidden="true" data-icon="inline-start" />
          <span>{t('common.retry')}</span>
        </Button>
      </AlertAction>
    </Alert>
  );
}

interface EmptySliceBannerProps {
  contextSummary: string;
  canWiden: boolean;
  onWiden: () => void;
}

export function EmptySliceBanner({
  contextSummary,
  canWiden,
  onWiden,
}: EmptySliceBannerProps) {
  const { t } = useI18n();

  return (
    <Alert className="glass-panel rounded-xl py-2.5">
      <IconInfoCircle aria-hidden="true" className="text-primary" />
      <AlertTitle className="text-xs font-semibold text-foreground">
        {t('feedback.emptyTitle')}
      </AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{t('feedback.emptyDesc', { context: contextSummary })}</span>
        {canWiden ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onWiden}
            className="control-pill touch-target shrink-0 rounded-full border-0 text-xs font-medium text-foreground"
          >
            {t('feedback.expandRegions')}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
