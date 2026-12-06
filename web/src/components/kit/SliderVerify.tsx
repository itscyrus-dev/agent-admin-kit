import { IconCheck, IconChevronsRight } from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import { cn } from '@/lib/utils';

export interface SliderVerifyProps {
  id?: string;
  verified?: boolean;
  defaultVerified?: boolean;
  onVerifiedChange?: (verified: boolean) => void;
  promptText?: string;
  successText?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  invalid?: boolean;
  thumbRef?: Ref<HTMLButtonElement>;
  className?: string;
}

const THUMB_WIDTH_PX = 44;
const COMPLETION_EPSILON_PX = 4;
const SNAP_BACK_TRANSITION = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
  } else {
    ref.current = value;
  }
}

export function SliderVerify({
  id,
  verified: verifiedProp,
  defaultVerified = false,
  onVerifiedChange,
  promptText = 'Hold and slide to verify',
  successText = 'Verified',
  ariaLabel,
  ariaDescribedBy,
  disabled = false,
  invalid = false,
  thumbRef,
  className,
}: SliderVerifyProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const innerThumbRef = useRef<HTMLButtonElement>(null);

  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const startClientXRef = useRef(0);
  const trackWidthRef = useRef(0);
  const maxTravelRef = useRef(0);
  const currentOffsetRef = useRef(0);

  const [internalVerified, setInternalVerified] = useState(defaultVerified);
  const [isDragging, setIsDragging] = useState(false);
  const [ariaPercent, setAriaPercent] = useState(defaultVerified ? 100 : 0);

  const isVerified = verifiedProp ?? internalVerified;

  const setThumbRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      innerThumbRef.current = node;
      assignRef(thumbRef, node);
    },
    [thumbRef],
  );

  const commitVerified = useCallback(
    (next: boolean) => {
      if (verifiedProp === undefined) {
        setInternalVerified(next);
      }
      setAriaPercent(next ? 100 : 0);
      onVerifiedChange?.(next);
    },
    [onVerifiedChange, verifiedProp],
  );

  const applyPosition = useCallback(
    (offsetPx: number, trackWidth: number, animate: boolean) => {
      const thumb = innerThumbRef.current;
      const fill = fillRef.current;
      const maxTravel = Math.max(0, trackWidth - THUMB_WIDTH_PX);
      const clamped = Math.max(0, Math.min(offsetPx, maxTravel));
      currentOffsetRef.current = clamped;

      const transitionValue = animate ? SNAP_BACK_TRANSITION : 'none';

      if (thumb) {
        thumb.style.transition = transitionValue;
        thumb.style.transform = `translate3d(${clamped}px, 0, 0)`;
      }

      if (fill) {
        // Fill spans 100% of track width; translate purely on GPU so zero layout reflow occurs.
        const fillShift =
          clamped <= 0
            ? -trackWidth
            : clamped >= maxTravel
              ? 0
              : -(trackWidth - clamped - THUMB_WIDTH_PX / 2);
        fill.style.transition = transitionValue;
        fill.style.transform = `translate3d(${fillShift}px, 0, 0)`;
      }
    },
    [],
  );

  // Sync DOM transforms cleanly on verified state change and track resize (zero left/transform mismatch).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const syncFromTrack = (animate: boolean) => {
      if (isDraggingRef.current) return;
      const width = track.clientWidth;
      const maxTravel = Math.max(0, width - THUMB_WIDTH_PX);
      trackWidthRef.current = width;
      maxTravelRef.current = maxTravel;
      applyPosition(isVerified ? maxTravel : 0, width, animate);
    };

    syncFromTrack(true);

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      syncFromTrack(false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [applyPosition, isVerified]);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || isVerified || event.button !== 0) return;

    const track = trackRef.current;
    if (!track) return;

    const trackWidth = track.clientWidth;
    const maxTravel = Math.max(0, trackWidth - THUMB_WIDTH_PX);
    if (maxTravel <= 0) return;

    trackWidthRef.current = trackWidth;
    maxTravelRef.current = maxTravel;
    isDraggingRef.current = true;
    activePointerIdRef.current = event.pointerId;
    startClientXRef.current = event.clientX - currentOffsetRef.current;

    setIsDragging(true);
    applyPosition(currentOffsetRef.current, trackWidth, false);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!isDraggingRef.current || activePointerIdRef.current !== event.pointerId) {
      return;
    }

    const trackWidth = trackWidthRef.current;
    const maxTravel = maxTravelRef.current;
    if (maxTravel <= 0) return;

    const rawOffset = event.clientX - startClientXRef.current;
    const clamped = Math.max(0, Math.min(rawOffset, maxTravel));

    if (clamped >= maxTravel - COMPLETION_EPSILON_PX) {
      isDraggingRef.current = false;
      activePointerIdRef.current = null;
      applyPosition(maxTravel, trackWidth, false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setIsDragging(false);
      commitVerified(true);
      return;
    }

    // Pure GPU DOM mutation: 0 React re-renders during drag -> 120fps silky motion.
    applyPosition(clamped, trackWidth, false);
  };

  const finishDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!isDraggingRef.current || activePointerIdRef.current !== event.pointerId) {
      return;
    }

    isDraggingRef.current = false;
    activePointerIdRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const trackWidth = trackWidthRef.current;
    const maxTravel = maxTravelRef.current;
    const reachedEnd =
      maxTravel > 0 && currentOffsetRef.current >= maxTravel - COMPLETION_EPSILON_PX;

    setIsDragging(false);

    if (reachedEnd) {
      applyPosition(maxTravel, trackWidth, true);
      commitVerified(true);
    } else {
      applyPosition(0, trackWidth, true);
      setAriaPercent(0);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || isVerified) return;

    const track = trackRef.current;
    const trackWidth = track?.clientWidth ?? 0;
    const maxTravel = Math.max(0, trackWidth - THUMB_WIDTH_PX);

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const nextPercent = Math.min(100, ariaPercent + 25);
      setAriaPercent(nextPercent);
      if (nextPercent >= 100) {
        applyPosition(maxTravel, trackWidth, true);
        commitVerified(true);
      } else {
        applyPosition((maxTravel * nextPercent) / 100, trackWidth, true);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextPercent = Math.max(0, ariaPercent - 25);
      setAriaPercent(nextPercent);
      applyPosition((maxTravel * nextPercent) / 100, trackWidth, true);
    } else if (event.key === 'End' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      applyPosition(maxTravel, trackWidth, true);
      commitVerified(true);
    }
  };

  const displayedPercent = isVerified ? 100 : ariaPercent;

  return (
    <div
      ref={trackRef}
      data-slot="slider-verify"
      data-verified={isVerified ? 'true' : 'false'}
      data-invalid={invalid && !isVerified ? 'true' : 'false'}
      className={cn(
        'relative h-10 w-full overflow-hidden rounded-lg border bg-muted/65 transition-colors select-none [-webkit-user-select:none]',
        isVerified
          ? 'border-[var(--success)]/45 bg-[var(--success-soft)]'
          : invalid
            ? 'border-destructive'
            : 'border-input',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <div
        ref={fillRef}
        aria-hidden="true"
        style={{ transform: 'translate3d(-100%, 0, 0)' }}
        className={cn(
          'pointer-events-none absolute inset-0 w-full',
          isDragging && 'will-change-transform',
          isVerified ? 'bg-[var(--success-soft)]' : 'bg-primary/16',
        )}
      />

      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 flex items-center justify-center px-12 text-xs font-medium tracking-wide',
          isVerified
            ? 'text-[var(--success-soft-foreground)]'
            : 'slider-verify-shimmer text-muted-foreground',
        )}
      >
        <span className="truncate">{isVerified ? successText : promptText}</span>
      </div>

      <button
        ref={setThumbRefs}
        id={id}
        type="button"
        role="slider"
        disabled={disabled}
        aria-label={ariaLabel ?? promptText}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid && !isVerified}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={displayedPercent}
        aria-valuetext={isVerified ? successText : `${displayedPercent}%`}
        data-slot="slider-verify-thumb"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onKeyDown={handleKeyDown}
        style={{ width: `${THUMB_WIDTH_PX}px`, transform: 'translate3d(0px, 0, 0)' }}
        className={cn(
          'absolute inset-y-0 left-0 flex touch-none items-center justify-center rounded-[7px] bg-card shadow-xs outline-none select-none [-webkit-user-select:none] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
          isDragging && 'will-change-transform',
          isDragging
            ? 'cursor-grabbing'
            : isVerified
              ? 'cursor-default'
              : 'cursor-grab',
          isVerified
            ? 'border-l border-[var(--success)]/35 text-[var(--success)]'
            : 'border-r border-border text-muted-foreground hover:text-foreground',
        )}
      >
        {isVerified ? (
          <IconCheck aria-hidden="true" className="size-4 stroke-[2.25]" />
        ) : (
          <IconChevronsRight aria-hidden="true" className="size-4" />
        )}
      </button>

      <div className="visually-hidden" aria-live="polite">
        {isVerified ? successText : ''}
      </div>
    </div>
  );
}
