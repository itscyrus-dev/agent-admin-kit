import { IconAlertTriangle, IconInfoCircle, IconX } from '@tabler/icons-react';
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import type { DashboardFilters } from '@/types/dashboard';

interface FilterNoticesProps {
  filters: DashboardFilters;
  filterNotice: string | null;
  workspacesError: string | null;
  onDismissNotice: () => void;
}

export function FilterNotices({
  filters,
  filterNotice,
  workspacesError,
  onDismissNotice,
}: FilterNoticesProps) {
  const { t } = useI18n();
  const showAny =
    filters.environment === 'sandbox' ||
    Boolean(filterNotice) ||
    Boolean(workspacesError);

  if (!showAny) return null;

  return (
    <div className="flex flex-col gap-2.5">
      {filters.environment === 'sandbox' ? (
        <Alert className="rounded-xl border-[var(--warning-border)] bg-[var(--warning-soft)] py-2.5 text-[var(--warning-soft-foreground)]">
          <IconAlertTriangle aria-hidden="true" />
          <AlertTitle className="text-xs font-semibold text-[var(--warning-soft-foreground)]">
            {t('filters.sandboxTitle')}
          </AlertTitle>
          <AlertDescription className="text-xs text-[var(--warning-soft-foreground)]/90">
            {t('filters.sandboxDesc')}
          </AlertDescription>
        </Alert>
      ) : null}

      {filterNotice ? (
        <Alert className="rounded-xl border-border bg-accent/95 py-2 text-accent-foreground">
          <IconInfoCircle aria-hidden="true" />
          <AlertTitle className="text-xs font-medium text-accent-foreground">
            {filterNotice}
          </AlertTitle>
          <AlertAction>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('filters.dismissNotice')}
              onClick={onDismissNotice}
              className="rounded-full text-accent-foreground hover:bg-[var(--control-bg-hover)]"
            >
              <IconX aria-hidden="true" />
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      {workspacesError ? (
        <Alert className="glass-panel rounded-xl py-2 text-muted-foreground">
          <IconInfoCircle aria-hidden="true" className="text-primary" />
          <AlertDescription className="text-xs text-muted-foreground">
            {t('filters.workspaceNotice', { message: workspacesError })}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
