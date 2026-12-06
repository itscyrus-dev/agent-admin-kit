import { useEffect, useRef } from 'react';

const OPEN_OVERLAY_SELECTOR =
  '[data-state="open"]:is([role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]), [data-slot="select-trigger"][aria-expanded="true"]';

interface UseShellShortcutsOptions {
  disabled: boolean;
  isMaximized: boolean;
  hasModalOpen: boolean;
  onToggleSearch: () => void;
  onOpenLock: () => void;
  onExitMaximize: () => void;
}

export function useShellShortcuts({
  disabled,
  isMaximized,
  hasModalOpen,
  onToggleSearch,
  onOpenLock,
  onExitMaximize,
}: UseShellShortcutsOptions) {
  const callbacksRef = useRef({
    onToggleSearch,
    onOpenLock,
    onExitMaximize,
  });

  useEffect(() => {
    callbacksRef.current = { onToggleSearch, onOpenLock, onExitMaximize };
  }, [onToggleSearch, onOpenLock, onExitMaximize]);

  useEffect(() => {
    if (disabled) return;

    const handleShortcuts = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && !event.altKey && key === 'k') {
        event.preventDefault();
        callbacksRef.current.onToggleSearch();
        return;
      }
      if (event.altKey && !event.metaKey && !event.ctrlKey && key === 'l') {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        event.preventDefault();
        callbacksRef.current.onOpenLock();
      }
    };

    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [disabled]);

  useEffect(() => {
    if (!isMaximized || disabled || hasModalOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector(OPEN_OVERLAY_SELECTOR)) {
        return;
      }
      callbacksRef.current.onExitMaximize();
    };

    // Capture before Radix's document listener, which can consume Escape on tooltips.
    window.addEventListener('keydown', handleEscape, true);
    return () => window.removeEventListener('keydown', handleEscape, true);
  }, [isMaximized, disabled, hasModalOpen]);
}
