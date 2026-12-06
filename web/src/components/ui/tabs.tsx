'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { MOTION_EASE_OUT } from '@/lib/motion';

type TabsVariant = 'default' | 'line';

interface TabsContextValue {
  activeValue: string | undefined;
  indicatorLayoutId: string;
  orientation: 'horizontal' | 'vertical';
}

const TabsContext = React.createContext<TabsContextValue | null>(null);
const TabsListVariantContext = React.createContext<TabsVariant>('default');

function Tabs({
  className,
  orientation = 'horizontal',
  value,
  defaultValue,
  onValueChange,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  const instanceId = React.useId();
  const [uncontrolledValue, setUncontrolledValue] = React.useState<string | undefined>(
    defaultValue,
  );
  const isControlled = value !== undefined;
  const activeValue = isControlled ? value : uncontrolledValue;

  const handleValueChange = React.useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [isControlled, onValueChange],
  );

  const contextValue = React.useMemo<TabsContextValue>(
    () => ({
      activeValue,
      indicatorLayoutId: `tabs-indicator-${instanceId}`,
      orientation,
    }),
    [activeValue, instanceId, orientation],
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <LayoutGroup id={`tabs-group-${instanceId}`}>
        <TabsPrimitive.Root
          data-slot="tabs"
          data-orientation={orientation}
          orientation={orientation}
          value={value}
          defaultValue={defaultValue}
          onValueChange={handleValueChange}
          className={cn('group/tabs flex gap-2 data-horizontal:flex-col', className)}
          {...props}
        >
          {children}
        </TabsPrimitive.Root>
      </LayoutGroup>
    </TabsContext.Provider>
  );
}

const tabsListVariants = cva(
  'group/tabs-list inline-flex w-fit max-w-full flex-wrap items-center justify-center rounded-xl p-1 text-muted-foreground data-[variant=line]:rounded-none',
  {
    variants: {
      variant: {
        default: 'bg-[var(--control-bg)]',
        line: 'gap-1 bg-transparent p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function TabsList({
  className,
  variant = 'default',
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  const tabsCtx = React.useContext(TabsContext);
  const resolvedVariant: TabsVariant = variant ?? 'default';

  return (
    <TabsListVariantContext.Provider value={resolvedVariant}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={resolvedVariant}
        className={cn(
          tabsListVariants({ variant: resolvedVariant }),
          tabsCtx?.orientation === 'vertical' ? 'h-fit flex-col' : 'min-h-9',
          className,
        )}
        {...props}
      >
        {children}
      </TabsPrimitive.List>
    </TabsListVariantContext.Provider>
  );
}

function TabsTrigger({
  className,
  value,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const tabsCtx = React.useContext(TabsContext);
  const variant = React.useContext(TabsListVariantContext);
  const reduceMotion = useReducedMotion();
  const isActive = tabsCtx?.activeValue === value;

  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      value={value}
      className={cn(
        "relative inline-flex min-h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none select-none group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:ring-1 focus-visible:ring-foreground disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-[var(--selected-foreground)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {isActive && tabsCtx ? (
        variant === 'line' ? (
          <motion.span
            aria-hidden="true"
            data-motion="tabs-indicator"
            layoutId={reduceMotion ? undefined : tabsCtx.indicatorLayoutId}
            transition={{ duration: reduceMotion ? 0.1 : 0.2, ease: MOTION_EASE_OUT }}
            className={cn(
              'pointer-events-none absolute rounded-full bg-primary',
              tabsCtx.orientation === 'vertical'
                ? 'inset-y-1 -right-1 w-0.5'
                : 'inset-x-1 -bottom-1 h-0.5',
            )}
          />
        ) : (
          <motion.span
            aria-hidden="true"
            data-motion="tabs-indicator"
            layoutId={reduceMotion ? undefined : tabsCtx.indicatorLayoutId}
            transition={{ duration: reduceMotion ? 0.1 : 0.2, ease: MOTION_EASE_OUT }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-card shadow-xs"
          />
        )
      ) : null}
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </TabsPrimitive.Trigger>
  );
}

function TabsContent({
  className,
  value,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  const reduceMotion = useReducedMotion();

  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      value={value}
      className={cn(
        'flex min-h-0 flex-1 flex-col text-sm outline-none data-[state=inactive]:hidden',
        className,
      )}
      {...props}
    >
      <motion.div
        key={value}
        data-motion="tabs-content"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.1 : 0.2, ease: MOTION_EASE_OUT }}
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        {children}
      </motion.div>
    </TabsPrimitive.Content>
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
