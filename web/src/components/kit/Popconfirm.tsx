import { IconExclamationMark } from '@tabler/icons-react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export interface PopconfirmProps {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  disabled?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  children: ReactNode;
}

export function Popconfirm({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  side = 'top',
  align = 'end',
  disabled = false,
  loading = false,
  onConfirm,
  children,
}: PopconfirmProps) {
  const [open, setOpen] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (disabled && nextOpen) return;
    if (loading && !nextOpen) return;
    setOpen(nextOpen);
  };

  const handleConfirm = () => {
    if (loading) return;
    setOpen(false);
    void onConfirm();
  };

  if (disabled) {
    return <>{children}</>;
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>{children}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            'z-50 w-64 rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-[var(--overlay-shadow)] outline-none data-[side=bottom]:slide-in-from-top-1.5 data-[side=left]:slide-in-from-right-1.5 data-[side=right]:slide-in-from-left-1.5 data-[side=top]:slide-in-from-bottom-1.5 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          )}
        >
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--warning)] text-white"
            >
              <IconExclamationMark className="size-3 stroke-[3]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm leading-5 font-semibold tracking-tight text-foreground">
                {title}
              </p>
              {description ? (
                <p className="mt-1 mb-0 text-xs leading-relaxed text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => setOpen(false)}
              className="h-7 rounded-lg px-2.5 text-xs"
            >
              {cancelLabel}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={variant === 'destructive' ? 'destructive' : 'default'}
              disabled={loading}
              onClick={handleConfirm}
              className="h-7 rounded-lg px-3 text-xs"
            >
              {loading ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
              <span>{confirmLabel}</span>
            </Button>
          </div>

          <PopoverPrimitive.Arrow
            width={12}
            height={6}
            className="fill-popover stroke-border stroke-[1px]"
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
