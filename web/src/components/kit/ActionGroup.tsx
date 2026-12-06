import { IconDots, type Icon } from '@tabler/icons-react';
import { useState } from 'react';
import type { PermissionCode } from '@shared/auth';
import { useAccess } from '@/auth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { Popconfirm } from './Popconfirm';

export interface ActionItemConfirm {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface ActionGroupItem {
  key: string;
  label: string;
  icon?: Icon;
  permission?: PermissionCode | string;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  confirm?: ActionItemConfirm;
  onClick: () => void | Promise<void>;
}

export interface ActionGroupProps {
  items: readonly ActionGroupItem[];
  /** Number of inline actions before collapsing remaining items into an overflow menu. */
  maxVisible?: number;
  /** 'icon' renders compact icon buttons with tooltips (ideal for table rows). */
  density?: 'icon' | 'label';
  /** How unauthorized items behave against Casbin permissions. */
  permissionMode?: 'hide' | 'disable';
  moreLabel?: string;
  className?: string;
}

export function ActionGroup({
  items,
  maxVisible = 3,
  density = 'icon',
  permissionMode = 'hide',
  moreLabel = 'More actions',
  className,
}: ActionGroupProps) {
  const { hasPermission } = useAccess();
  const [pendingConfirm, setPendingConfirm] = useState<ActionGroupItem | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const resolvedItems = items
    .filter((item) => !item.hidden)
    .map((item) => {
      const allowed = item.permission ? hasPermission(item.permission) : true;
      return { item, allowed };
    })
    .filter(({ allowed }) => (permissionMode === 'hide' ? allowed : true));

  if (resolvedItems.length === 0) {
    return null;
  }

  const inlineEntries = resolvedItems.slice(0, maxVisible);
  const overflowEntries = resolvedItems.slice(maxVisible);

  const renderInlineButton = (item: ActionGroupItem, isDisabled: boolean) => {
    const IconComp = item.icon;
    const isIconOnly = density === 'icon' && Boolean(IconComp);

    const button = (
      <Button
        type="button"
        variant="ghost"
        size={isIconOnly ? 'icon-sm' : 'xs'}
        disabled={isDisabled}
        aria-label={isIconOnly ? item.label : undefined}
        onClick={item.confirm ? undefined : () => void item.onClick()}
        className={cn(
          isIconOnly
            ? 'size-7 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground'
            : 'rounded-lg text-xs text-muted-foreground hover:bg-muted hover:text-foreground',
          item.danger &&
            'text-destructive hover:bg-[var(--danger-soft)] hover:text-destructive',
        )}
      >
        {IconComp ? (
          <IconComp
            aria-hidden="true"
            data-icon={isIconOnly ? undefined : 'inline-start'}
            className="size-4"
          />
        ) : null}
        {isIconOnly ? null : <span>{item.label}</span>}
      </Button>
    );

    const wrappedWithTooltip = isIconOnly ? (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="top" sideOffset={6}>
          {item.label}
        </TooltipContent>
      </Tooltip>
    ) : (
      button
    );

    if (item.confirm && !isDisabled) {
      return (
        <Popconfirm
          key={item.key}
          title={item.confirm.title}
          description={item.confirm.description}
          confirmLabel={item.confirm.confirmLabel}
          cancelLabel={item.confirm.cancelLabel}
          variant={item.danger ? 'destructive' : 'default'}
          onConfirm={item.onClick}
        >
          {wrappedWithTooltip}
        </Popconfirm>
      );
    }

    return <span key={item.key}>{wrappedWithTooltip}</span>;
  };

  return (
    <div
      data-slot="action-group"
      className={cn('inline-flex items-center justify-end gap-1', className)}
    >
      {inlineEntries.map(({ item, allowed }) =>
        renderInlineButton(item, Boolean(item.disabled) || !allowed),
      )}

      {overflowEntries.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={moreLabel}
              className="size-7 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <IconDots aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuGroup>
              {overflowEntries.map(({ item, allowed }) => {
                const IconComp = item.icon;
                const isDisabled = Boolean(item.disabled) || !allowed;
                return (
                  <DropdownMenuItem
                    key={item.key}
                    disabled={isDisabled}
                    variant={item.danger ? 'destructive' : 'default'}
                    onSelect={() => {
                      if (item.confirm) {
                        setPendingConfirm(item);
                      } else {
                        void item.onClick();
                      }
                    }}
                  >
                    {IconComp ? <IconComp aria-hidden="true" /> : null}
                    <span>{item.label}</span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onOpenChange={(next) => {
          if (!next && !confirmBusy) {
            setPendingConfirm(null);
          }
        }}
        title={pendingConfirm?.confirm?.title ?? ''}
        description={pendingConfirm?.confirm?.description}
        confirmLabel={pendingConfirm?.confirm?.confirmLabel}
        cancelLabel={pendingConfirm?.confirm?.cancelLabel}
        variant={pendingConfirm?.danger ? 'destructive' : 'default'}
        loading={confirmBusy}
        onConfirm={async () => {
          if (!pendingConfirm) return;
          setConfirmBusy(true);
          try {
            await pendingConfirm.onClick();
            setPendingConfirm(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
