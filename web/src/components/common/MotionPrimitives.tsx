import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { MOTION_EASE_OUT } from '@/lib/motion';
import { cn } from '@/lib/utils';

/**
 * Gentle entrance for initial page load & view switches (~240ms, y: 10 -> 0).
 * Keyed strictly by viewKey so refreshes never replay entrance animations.
 */
export function PageReveal({
  viewKey,
  className,
  children,
}: {
  viewKey: string;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      key={viewKey}
      data-motion="page-reveal"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0.1 : 0.24,
        ease: MOTION_EASE_OUT,
      }}
      className={cn('flex min-w-0 flex-col gap-4', className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * Mount-once smooth entrance for initial workspace chrome (e.g., FilterToolbar,
 * Login card, Lock screen) without replaying on tab switches or data refreshes.
 */
export function EnterReveal({
  delay = 0,
  y = 8,
  className,
  children,
}: {
  delay?: number;
  y?: number;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      data-motion="enter-reveal"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0.1 : 0.24,
        delay: reduceMotion ? 0 : delay,
        ease: MOTION_EASE_OUT,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Shared layoutId active highlight pill for statistical Tabs & workspace OpenTabsBar.
 */
export function SharedTabHighlight({
  layoutId,
  className,
}: {
  layoutId: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return (
      <motion.span
        aria-hidden="true"
        data-motion="tab-highlight"
        initial={{ opacity: 0.7 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12, ease: MOTION_EASE_OUT }}
        className={cn('pointer-events-none absolute inset-0', className)}
      />
    );
  }

  return (
    <motion.span
      aria-hidden="true"
      data-motion="tab-highlight"
      layoutId={layoutId}
      transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
      className={cn('pointer-events-none absolute inset-0', className)}
    />
  );
}

export { LayoutGroup };
