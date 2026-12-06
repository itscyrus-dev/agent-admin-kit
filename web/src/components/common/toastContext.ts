import { createContext, useContext } from 'react';
import type { ToastOptions } from '@/hooks/useToastQueue';

export interface ToastContextValue {
  showToast: (options: ToastOptions) => string;
  updateToast: (id: string, patch: Partial<ToastOptions>) => void;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within <ToastProvider>.');
  }
  return ctx;
}
