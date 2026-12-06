import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface CountToProps {
  value: number;
  start?: number;
  durationMs?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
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
  durationMs = 700,
  decimals = 0,
  prefix = '',
  suffix = '',
  locale = 'en-US',
  className,
}: CountToProps) {
  const skipAnimation = prefersReducedMotion() || durationMs <= 0;
  const [animatedValue, setAnimatedValue] = useState<number>(() =>
    skipAnimation ? value : start,
  );

  useEffect(() => {
    if (skipAnimation) {
      return;
    }

    let frameId = 0;
    const from = start;
    const delta = value - from;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / durationMs);
      setAnimatedValue(from + delta * easeOutCubic(progress));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [value, start, durationMs, skipAnimation]);

  const displayValue = skipAnimation ? value : animatedValue;

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(displayValue);

  return (
    <span data-slot="count-to" className={cn('tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
