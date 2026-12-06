import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCheck,
  IconInfoCircle,
  IconX,
} from '@tabler/icons-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { ToastItem, ToastVariant } from '@/hooks/useToastQueue';
import { useI18n } from '@/i18n';
import { MOTION_EASE_OUT } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ToastRegionProps {
  toasts: readonly ToastItem[];
  liveMessage: string;
  onDismiss: (id: string) => void;
}

const VARIANT_ICON_BADGE: Record<Exclude<ToastVariant, 'loading'>, string> = {
  success: 'bg-[var(--success)] text-white',
  info: 'bg-primary text-primary-foreground',
  warning: 'bg-[var(--warning)] text-white',
  error: 'bg-destructive text-white',
};

function renderVariantBadge(variant: ToastVariant, size: 'sm' | 'md') {
  if (variant === 'loading') {
    return (
      <Spinner
        aria-hidden="true"
        className={cn('shrink-0 text-primary', size === 'sm' ? 'size-4' : 'size-4.5')}
      />
    );
  }

  const iconClass = size === 'sm' ? 'size-2.5 stroke-[3]' : 'size-3 stroke-[2.75]';
  const badgeClass = size === 'sm' ? 'size-4' : 'size-5';

  let iconNode;
  switch (variant) {
    case 'success':
      iconNode = <IconCheck aria-hidden="true" className={iconClass} />;
      break;
    case 'warning':
      iconNode = <IconAlertTriangle aria-hidden="true" className={iconClass} />;
      break;
    case 'error':
      iconNode = <IconAlertCircle aria-hidden="true" className={iconClass} />;
      break;
    case 'info':
      iconNode = <IconInfoCircle aria-hidden="true" className={iconClass} />;
      break;
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        badgeClass,
        VARIANT_ICON_BADGE[variant],
      )}
    >
      {iconNode}
    </span>
  );
}

interface ToastItemViewProps {
  toast: ToastItem;
  onDismiss: (id: string, dismissedByFocus: boolean) => void;
}

function useToastAutoDismiss(
  toast: ToastItem,
  isPaused: boolean,
  onDismiss: (id: string, dismissedByFocus: boolean) => void,
) {
  const remainingRef = useRef(toast.duration);
  const lastVersionRef = useRef(toast.updatedAt);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (lastVersionRef.current !== toast.updatedAt) {
      lastVersionRef.current = toast.updatedAt;
      remainingRef.current = toast.duration;
    }

    if (toast.duration <= 0) {
      startedAtRef.current = null;
      return;
    }

    if (isPaused) {
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
      return;
    }

    startedAtRef.current = Date.now();
    const delay = Math.max(150, remainingRef.current);
    const timer = window.setTimeout(() => {
      onDismiss(toast.id, false);
    }, delay);

    return () => {
      window.clearTimeout(timer);
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
    };
  }, [isPaused, onDismiss, toast.duration, toast.id, toast.updatedAt]);
}

function CenterToastPill({ toast, onDismiss }: ToastItemViewProps) {
  const reduceMotion = useReducedMotion();
  const [isPaused, setIsPaused] = useState(false);

  useToastAutoDismiss(toast, isPaused, onDismiss);

  return (
    <motion.div
      layout
      data-toast-id={toast.id}
      data-toast-placement="top-center"
      data-toast-variant={toast.variant}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: MOTION_EASE_OUT }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="pointer-events-auto inline-flex w-fit max-w-[min(calc(100vw-2rem),30rem)] items-center gap-2 rounded-full border border-border bg-popover px-4 py-2 text-popover-foreground shadow-[var(--overlay-shadow)]"
    >
      {renderVariantBadge(toast.variant, 'sm')}
      <span className="text-sm leading-5 font-medium text-foreground">
        {toast.title}
      </span>
      {toast.description ? (
        <span className="truncate text-xs leading-5 text-muted-foreground">
          {toast.description}
        </span>
      ) : null}
    </motion.div>
  );
}

function RightNotificationCard({ toast, onDismiss }: ToastItemViewProps) {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const hasDescription = Boolean(toast.description);

  useToastAutoDismiss(toast, isPaused, onDismiss);

  const handleFocus = () => {
    setIsPaused(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsPaused(false);
    }
  };

  const handleCloseClick = () => {
    const active = document.activeElement;
    const dismissedByFocus = Boolean(active && cardRef.current?.contains(active));
    onDismiss(toast.id, dismissedByFocus);
  };

  return (
    <motion.div
      ref={cardRef}
      layout
      data-toast-id={toast.id}
      data-toast-placement="top-right"
      data-toast-variant={toast.variant}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.98 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.2, ease: MOTION_EASE_OUT }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={cn(
        'pointer-events-auto flex w-[min(calc(100vw-2rem),21rem)] gap-2.5 rounded-2xl border border-border bg-popover px-4 text-popover-foreground shadow-[var(--overlay-shadow)]',
        hasDescription ? 'items-start py-3.5' : 'items-center py-3',
      )}
    >
      {renderVariantBadge(toast.variant, 'md')}

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="m-0 text-sm leading-5 font-semibold tracking-tight text-foreground">
          {toast.title}
        </p>
        {toast.description ? (
          <p className="m-0 text-xs leading-relaxed text-muted-foreground">
            {toast.description}
          </p>
        ) : null}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        data-toast-close="true"
        aria-label={t('toast.dismiss')}
        onClick={handleCloseClick}
        className={cn(
          'touch-target -mr-1 size-6 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground',
          hasDescription ? '-mt-0.5' : '',
        )}
      >
        <IconX aria-hidden="true" className="size-3.5" />
      </Button>
    </motion.div>
  );
}

function useTopLayerPopover(
  popoverRef: RefObject<HTMLDivElement | null>,
  count: number,
) {
  const hasItems = count > 0;

  useEffect(() => {
    const el = popoverRef.current;
    if (!el || !hasItems) return;
    if (typeof el.showPopover === 'function') {
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Ignore if element is already open or disconnected
      }
    }
  }, [hasItems, count, popoverRef]);

  return useCallback(() => {
    const el = popoverRef.current;
    if (!el || hasItems) return;
    if (typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already closed
      }
    }
  }, [hasItems, popoverRef]);
}

export function ToastRegion({ toasts, liveMessage, onDismiss }: ToastRegionProps) {
  const { t } = useI18n();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const centerPopoverRef = useRef<HTMLDivElement>(null);
  const rightPopoverRef = useRef<HTMLDivElement>(null);

  const centerToasts = toasts.filter((item) => item.placement === 'top-center');
  const rightToasts = toasts.filter((item) => item.placement === 'top-right');

  const handleCenterExitComplete = useTopLayerPopover(
    centerPopoverRef,
    centerToasts.length,
  );
  const handleRightExitComplete = useTopLayerPopover(
    rightPopoverRef,
    rightToasts.length,
  );

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      !Object.hasOwn(HTMLElement.prototype, 'popover')
    ) {
      void import('@oddbird/popover-polyfill');
    }
  }, []);

  const handleRegionFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as HTMLElement | null;
    if (related && !event.currentTarget.contains(related)) {
      previousFocusRef.current = related;
    }
  };

  const handleDismiss = useCallback(
    (id: string, dismissedByFocus: boolean) => {
      onDismiss(id);
      if (!dismissedByFocus) return;

      window.requestAnimationFrame(() => {
        const nextButton = rightPopoverRef.current?.querySelector<HTMLButtonElement>(
          'button[data-toast-close="true"]',
        );
        if (nextButton) {
          nextButton.focus();
          return;
        }
        previousFocusRef.current?.focus();
        previousFocusRef.current = null;
      });
    },
    [onDismiss],
  );

  return (
    <div
      role="region"
      aria-label={t('toast.regionLabel')}
      onFocusCapture={handleRegionFocusCapture}
    >
      <p className="visually-hidden">{t('toast.srHeading')}</p>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="visually-hidden"
      >
        {liveMessage}
      </div>

      <div
        ref={centerPopoverRef}
        {...({ popover: 'manual' } as Record<string, string>)}
        className="toast-popover toast-popover-center"
      >
        <AnimatePresence initial={false} onExitComplete={handleCenterExitComplete}>
          {centerToasts.map((toast) => (
            <CenterToastPill key={toast.id} toast={toast} onDismiss={handleDismiss} />
          ))}
        </AnimatePresence>
      </div>

      <div
        ref={rightPopoverRef}
        {...({ popover: 'manual' } as Record<string, string>)}
        className="toast-popover toast-popover-right"
      >
        <AnimatePresence initial={false} onExitComplete={handleRightExitComplete}>
          {rightToasts.map((toast) => (
            <RightNotificationCard
              key={toast.id}
              toast={toast}
              onDismiss={handleDismiss}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
