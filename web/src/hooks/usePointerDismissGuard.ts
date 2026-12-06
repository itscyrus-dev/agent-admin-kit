import { useMemo, useRef } from 'react';

/**
 * Prevents Radix Popover/Select/DropdownMenu from returning focus to its
 * trigger after a pointer selection (which triggers an unwanted :focus-visible
 * ring), while preserving full keyboard focus return on Tab/Enter/Escape.
 */
export function usePointerDismissGuard() {
  const pointerCloseRef = useRef(false);

  return useMemo(() => {
    const markPointer = () => {
      pointerCloseRef.current = true;
    };
    const markKeyboard = () => {
      pointerCloseRef.current = false;
    };
    const handleCloseAutoFocus = (event: Event) => {
      if (pointerCloseRef.current) {
        event.preventDefault();
      }
    };

    return {
      triggerProps: {
        onPointerDown: markPointer,
        onKeyDown: markKeyboard,
      },
      contentProps: {
        onPointerDown: markPointer,
        onKeyDown: markKeyboard,
        onCloseAutoFocus: handleCloseAutoFocus,
      },
    };
  }, []);
}
