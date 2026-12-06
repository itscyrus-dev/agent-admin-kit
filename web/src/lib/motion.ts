import { useCallback, useState, type PointerEvent } from 'react';

export const MOTION_EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Tracks active primary-pointer presses on enabled buttons so Motion micro-scale (0.97)
 * fires ONLY on valid pointer press, never on disabled buttons or keyboard navigation.
 */
export function usePointerPress(disabled?: boolean) {
  const [pressed, setPressed] = useState(false);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      setPressed(true);
    },
    [disabled],
  );

  const clearPress = useCallback(() => {
    setPressed(false);
  }, []);

  return {
    pressed: Boolean(pressed && !disabled),
    onPointerDown,
    clearPress,
  };
}
