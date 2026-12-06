import type { ReactNode } from 'react';
import type { EntityStatus } from '@shared/rbac';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type StatusBadgeTone = 'default' | 'success' | 'warning' | 'danger' | 'accent';

export interface StatusBadgeProps {
  status?: EntityStatus;
  tone?: StatusBadgeTone;
  label?: ReactNode;
  children?: ReactNode;
  dot?: boolean;
  className?: string;
}

const TONE_SURFACE_CLASS: Record<StatusBadgeTone, string> = {
  default: 'bg-muted text-muted-foreground',
  success: 'bg-[var(--success-soft)] text-[var(--success-soft-foreground)]',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning-soft-foreground)]',
  danger: 'bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]',
  accent: 'bg-accent text-accent-foreground',
};

const TONE_DOT_CLASS: Record<StatusBadgeTone, string> = {
  default: 'bg-muted-foreground/60',
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  danger: 'bg-[var(--destructive)]',
  accent: 'bg-foreground/75',
};

function resolveTone(
  tone: StatusBadgeTone | undefined,
  status: EntityStatus | undefined,
): StatusBadgeTone {
  if (tone) return tone;
  if (status === 'active') return 'success';
  if (status === 'disabled') return 'default';
  return 'default';
}

function resolveDefaultLabel(status: EntityStatus | undefined): string {
  if (status === 'active') return 'Active';
  if (status === 'disabled') return 'Disabled';
  return '';
}

export function StatusBadge({
  status,
  tone,
  label,
  children,
  dot = false,
  className,
}: StatusBadgeProps) {
  const resolvedTone = resolveTone(tone, status);
  const content = children ?? label ?? resolveDefaultLabel(status);

  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1.5 border-0 px-2.5 text-[11px] leading-none font-medium',
        TONE_SURFACE_CLASS[resolvedTone],
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT_CLASS[resolvedTone])}
        />
      ) : null}
      <span className="leading-none">{content}</span>
    </Badge>
  );
}
