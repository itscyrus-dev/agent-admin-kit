import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface CountToProps {
  value: number;
  start?: number;
  durationMs?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  formatter?: (value: number) => string;
  className?: string;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CountTo({
  value,
  start = 0,
  durationMs = 800,
  decimals = 0,
  prefix = '',
  suffix = '',
  locale = 'en-US',
  formatter,
  className,
}: CountToProps) {
  const skipAnimation = prefersReducedMotion() || durationMs <= 0;
  const currentValueRef = useRef<number>(skipAnimation ? value : start);
  const [animatedValue, setAnimatedValue] = useState<number>(() =>
    skipAnimation ? value : start,
  );

  useEffect(() => {
    if (skipAnimation) {
      currentValueRef.current = value;
      return;
    }

    let frameId = 0;
    const from = currentValueRef.current;
    const delta = value - from;
    if (delta === 0) {
      return;
    }
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / durationMs);
      const next = progress >= 1 ? value : from + delta * easeOutCubic(progress);
      currentValueRef.current = next;
      setAnimatedValue(next);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [value, durationMs, skipAnimation]);

  const displayValue = skipAnimation ? value : animatedValue;

  const formatted = formatter
    ? formatter(displayValue)
    : `${prefix}${new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(displayValue)}${suffix}`;

  return (
    <span data-slot="count-to" className={cn('tabular-nums', className)}>
      {formatted}
    </span>
  );
}
