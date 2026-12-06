import { useId } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usePointerDismissGuard } from '@/hooks/usePointerDismissGuard';
import { cn } from '@/lib/utils';

export interface FilterSelectOption {
  id: string;
  label: string;
  description?: string;
  isWarning?: boolean;
}

interface FilterSelectFieldProps {
  label: string;
  placeholder: string;
  value: string;
  options: readonly FilterSelectOption[];
  onChange: (id: string) => void;
  tone?: 'default' | 'warning';
  tabular?: boolean;
  className?: string;
  triggerClassName?: string;
}

export function FilterSelectField({
  label,
  placeholder,
  value,
  options,
  onChange,
  tone = 'default',
  tabular = false,
  className,
  triggerClassName,
}: FilterSelectFieldProps) {
  const triggerId = useId();
  const dismissGuard = usePointerDismissGuard();
  const selectedLabel = options.find((opt) => opt.id === value)?.label ?? placeholder;

  return (
    <Field className={cn('min-w-0 gap-1.5 sm:w-auto', className)}>
      <FieldLabel
        htmlFor={triggerId}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </FieldLabel>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next.trim()) onChange(next);
        }}
      >
        <SelectTrigger
          id={triggerId}
          aria-label={label}
          {...dismissGuard.triggerProps}
          className={cn(
            'touch-target h-9 min-h-9 w-full min-w-0 gap-2 rounded-xl px-3 text-[13px] font-medium shadow-none transition-colors sm:w-auto sm:max-w-[240px] sm:text-sm',
            tone === 'warning'
              ? 'bg-[var(--warning-soft)] text-[var(--warning-soft-foreground)] hover:bg-[var(--warning-soft-hover)]'
              : 'bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]',
            triggerClassName,
          )}
        >
          <span className="inline-grid min-w-0 items-center text-left">
            <span className="col-start-1 row-start-1 truncate">
              <SelectValue placeholder={placeholder}>
                <span className={cn('truncate', tabular && 'tabular-nums')}>
                  {selectedLabel}
                </span>
              </SelectValue>
            </span>
            {options.map((opt) => (
              <span
                key={opt.id}
                aria-hidden="true"
                className={cn(
                  'invisible col-start-1 row-start-1 h-0 overflow-hidden whitespace-nowrap',
                  tabular && 'tabular-nums',
                )}
              >
                {opt.label}
              </span>
            ))}
          </span>
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          {...dismissGuard.contentProps}
          className="rounded-xl bg-popover shadow-[var(--overlay-shadow)]"
        >
          <SelectGroup>
            {options.map((opt) => (
              <SelectItem key={opt.id} value={opt.id} textValue={opt.label}>
                {opt.description ? (
                  <span className="flex flex-col gap-0.5 py-0.5">
                    <span
                      className={cn(
                        'text-sm font-medium',
                        opt.isWarning && 'text-[var(--warning-soft-foreground)]',
                      )}
                    >
                      {opt.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {opt.description}
                    </span>
                  </span>
                ) : (
                  <span className={cn('truncate', tabular && 'tabular-nums')}>
                    {opt.label}
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}
