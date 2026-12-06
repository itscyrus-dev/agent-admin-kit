import { IconCheck, IconX } from '@tabler/icons-react';
import { cn } from '@/lib/utils';

export type StepStatus = 'completed' | 'current' | 'upcoming' | 'error';

export interface StepItem {
  key: string;
  title: string;
  description?: string;
  status?: StepStatus;
}

export interface StepIndicatorProps {
  steps: readonly StepItem[];
  currentStep: number;
  onStepClick?: (index: number) => void;
  className?: string;
}

export function StepIndicator({
  steps,
  currentStep,
  onStepClick,
  className,
}: StepIndicatorProps) {
  return (
    <ol
      data-slot="step-indicator"
      className={cn(
        'm-0 grid list-none gap-3 p-0',
        steps.length <= 4
          ? 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-2',
        className,
      )}
    >
      {steps.map((step, index) => {
        const status: StepStatus =
          step.status ??
          (index < currentStep
            ? 'completed'
            : index === currentStep
              ? 'current'
              : 'upcoming');

        const interactive = Boolean(onStepClick);

        return (
          <li key={step.key} className="min-w-0">
            <button
              type="button"
              disabled={!interactive}
              onClick={() => onStepClick?.(index)}
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors outline-none',
                interactive &&
                  'cursor-pointer hover:bg-muted/60 focus-visible:border-primary',
                !interactive && 'cursor-default',
                status === 'current'
                  ? 'border-primary bg-[var(--selected-bg)]/45'
                  : status === 'error'
                    ? 'border-[var(--danger-border)] bg-[var(--danger-soft)]/60'
                    : 'border-border/80 bg-card',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                  status === 'completed' && 'bg-primary text-primary-foreground',
                  status === 'current' &&
                    'border-2 border-primary bg-background text-[var(--selected-foreground)]',
                  status === 'upcoming' && 'bg-muted text-muted-foreground',
                  status === 'error' && 'bg-destructive text-white',
                )}
              >
                {status === 'completed' ? (
                  <IconCheck className="size-3.5 stroke-[2.5]" />
                ) : status === 'error' ? (
                  <IconX className="size-3.5 stroke-[2.5]" />
                ) : (
                  index + 1
                )}
              </span>

              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={cn(
                    'truncate text-sm font-medium',
                    status === 'current'
                      ? 'text-[var(--selected-foreground)]'
                      : 'text-foreground',
                  )}
                >
                  {step.title}
                </span>
                {step.description ? (
                  <span className="line-clamp-2 text-xs text-muted-foreground">
                    {step.description}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
