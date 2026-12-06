import { IconArrowLeft, IconShieldLock } from '@tabler/icons-react';
import type { PermissionCode } from '@shared/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface ForbiddenStateProps {
  permission?: PermissionCode | string;
  title?: string;
  description?: string;
  permissionLabel?: string;
  actionLabel?: string;
  onBackToOverview?: () => void;
  className?: string;
}

export function ForbiddenState({
  permission,
  title = 'Access Denied',
  description = 'Your current Casbin role policy does not grant access to this page. Switch roles or request the required permission from an administrator.',
  permissionLabel = 'Required permission',
  actionLabel = 'Return to Overview',
  onBackToOverview,
  className,
}: ForbiddenStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-[22rem] w-full items-center justify-center p-4',
        className,
      )}
    >
      <Card className="glass-panel w-full max-w-md rounded-2xl text-center ring-0">
        <CardHeader className="items-center gap-3 pb-0">
          <div className="flex items-center justify-center gap-2">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]"
            >
              <IconShieldLock className="size-6" />
            </span>
          </div>

          <Badge
            variant="secondary"
            className="border-0 bg-[var(--danger-soft)] px-2.5 text-[11px] font-semibold tracking-wider text-[var(--danger-soft-foreground)] tabular-nums"
          >
            403 FORBIDDEN
          </Badge>

          <CardTitle className="text-lg font-semibold tracking-tight">
            {title}
          </CardTitle>

          <CardDescription className="text-xs leading-relaxed">
            {description}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col items-center gap-4 pt-2">
          {permission ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-muted/70 px-3 py-2 text-xs">
              <span className="text-muted-foreground">{permissionLabel}</span>
              <code className="rounded-md bg-background px-2 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-border">
                {permission}
              </code>
            </div>
          ) : null}

          {onBackToOverview ? (
            <Button
              type="button"
              variant="default"
              onClick={onBackToOverview}
              className="touch-target rounded-xl"
            >
              <IconArrowLeft aria-hidden="true" data-icon="inline-start" />
              <span>{actionLabel}</span>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
