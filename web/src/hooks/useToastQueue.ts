import { useCallback, useRef, useState } from 'react';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error' | 'loading';
export type ToastPlacement = 'top-center' | 'top-right';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  placement: ToastPlacement;
  duration: number;
  updatedAt: number;
}

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  placement?: ToastPlacement;
  duration?: number;
}

const DEFAULT_CENTER_DURATION_MS = 2800;
const DEFAULT_RIGHT_DURATION_MS = 4000;
const MAX_TOASTS = 5;

function resolveDefaultDuration(
  variant: ToastVariant,
  placement: ToastPlacement,
  explicitDuration?: number,
): number {
  if (explicitDuration !== undefined) {
    return explicitDuration;
  }
  if (variant === 'loading') {
    return 0;
  }
  return placement === 'top-right'
    ? DEFAULT_RIGHT_DURATION_MS
    : DEFAULT_CENTER_DURATION_MS;
}

type AriaNotifyDocument = Document & {
  ariaNotify?: (
    announcement: string,
    options?: { priority?: 'normal' | 'high' },
  ) => void;
};

function announceToast(message: string): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as AriaNotifyDocument;
  if (typeof doc.ariaNotify === 'function') {
    doc.ariaNotify(message, { priority: 'normal' });
    return true;
  }
  return false;
}

export function useToastQueue() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [liveMessage, setLiveMessage] = useState('');
  const seqRef = useRef(0);

  const announce = useCallback((title: string, description?: string) => {
    const announcement = description ? `${title}. ${description}` : title;
    if (!announceToast(announcement)) {
      setLiveMessage(announcement);
    }
  }, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = `toast-${++seqRef.current}`;
      const variant = options.variant ?? 'info';
      const placement = options.placement ?? 'top-center';
      const item: ToastItem = {
        id,
        title: options.title,
        ...(options.description ? { description: options.description } : {}),
        variant,
        placement,
        duration: resolveDefaultDuration(variant, placement, options.duration),
        updatedAt: Date.now(),
      };

      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), item]);
      announce(item.title, item.description);
      return id;
    },
    [announce],
  );

  const updateToast = useCallback(
    (id: string, patch: Partial<ToastOptions>) => {
      const now = Date.now();
      setToasts((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextVariant = patch.variant ?? item.variant;
          const nextPlacement = patch.placement ?? item.placement;
          const nextTitle = patch.title ?? item.title;
          const nextDescription =
            patch.description !== undefined ? patch.description : item.description;
          const nextDuration =
            patch.duration !== undefined
              ? patch.duration
              : patch.variant !== undefined && patch.variant !== item.variant
                ? resolveDefaultDuration(nextVariant, nextPlacement)
                : item.duration;

          return {
            ...item,
            title: nextTitle,
            ...(nextDescription ? { description: nextDescription } : {}),
            variant: nextVariant,
            placement: nextPlacement,
            duration: nextDuration,
            updatedAt: now,
          };
        }),
      );

      if (patch.title) {
        announce(patch.title, patch.description);
      }
    },
    [announce],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  return {
    toasts,
    liveMessage,
    showToast,
    updateToast,
    dismissToast,
    clearToasts,
  };
}
