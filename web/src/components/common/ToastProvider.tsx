import { useMemo, type ReactNode } from 'react';
import { useToastQueue } from '@/hooks/useToastQueue';
import { ToastRegion } from './ToastRegion';
import { ToastContext, type ToastContextValue } from './toastContext';

export function ToastProvider({ children }: { children: ReactNode }) {
  const { toasts, liveMessage, showToast, updateToast, dismissToast, clearToasts } =
    useToastQueue();

  const value = useMemo<ToastContextValue>(
    () => ({ showToast, updateToast, dismissToast, clearToasts }),
    [showToast, updateToast, dismissToast, clearToasts],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastRegion toasts={toasts} liveMessage={liveMessage} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}
