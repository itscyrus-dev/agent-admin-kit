import { type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export type CrudModalSize = 'sm' | 'md' | 'lg';
export type CrudModalPresentation = 'drawer' | 'dialog';

export interface CrudModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel?: string;
  cancelLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  size?: CrudModalSize;
  /** Defaults to right-side slide-over 'drawer' (Vben Admin style). */
  presentation?: CrudModalPresentation;
  className?: string;
  children: ReactNode;
}

const DIALOG_SIZE_CLASSES: Record<CrudModalSize, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

const DRAWER_SIZE_CLASSES: Record<CrudModalSize, string> = {
  sm: 'data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]',
  md: 'data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]',
  lg: 'data-[side=right]:w-full data-[side=right]:sm:max-w-[640px]',
};

export function CrudModal({
  open,
  onOpenChange,
  title,
  description,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  submitting = false,
  submitDisabled = false,
  onSubmit,
  size = 'md',
  presentation = 'drawer',
  className,
  children,
}: CrudModalProps) {
  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting && !nextOpen) return;
    onOpenChange(nextOpen);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || submitDisabled) return;
    void onSubmit(event);
  };

  const footerActions = (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={submitting}
        onClick={() => onOpenChange(false)}
        className="touch-target rounded-lg"
      >
        {cancelLabel}
      </Button>
      <Button
        type="submit"
        variant="default"
        disabled={submitting || submitDisabled}
        className="touch-target rounded-lg"
      >
        {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
        <span>{submitLabel}</span>
      </Button>
    </>
  );

  if (presentation === 'dialog') {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={!submitting}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0',
            DIALOG_SIZE_CLASSES[size],
            className,
          )}
        >
          <DialogHeader className="border-b border-border/70 px-5 py-4 pr-11">
            <DialogTitle className="text-base font-semibold tracking-tight">
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="text-xs leading-relaxed">
                {description}
              </DialogDescription>
            ) : null}
          </DialogHeader>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

            <DialogFooter className="m-0 rounded-b-xl border-t border-border/70 bg-muted/45 px-5 py-3.5">
              {footerActions}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={!submitting}
        overlayClassName="bg-black/35 supports-backdrop-filter:backdrop-blur-[2px]"
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'flex h-dvh flex-col gap-0 overflow-hidden rounded-none border-l border-border bg-popover p-0 shadow-2xl',
          DRAWER_SIZE_CLASSES[size],
          className,
        )}
      >
        <SheetHeader className="shrink-0 gap-1 border-b border-border/80 px-5 py-3.5 pr-12">
          <SheetTitle className="text-base font-semibold tracking-tight">
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-xs leading-relaxed">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            {children}
          </div>

          <SheetFooter className="mt-auto shrink-0 flex-row items-center justify-end gap-2 border-t border-border/80 bg-popover px-5 py-3.5">
            {footerActions}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
