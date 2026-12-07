import { IconSelector, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string[];
  disabled?: boolean;
}

export interface ComboboxProps {
  options: readonly ComboboxOption[];
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  searchPlaceholder = 'Search...',
  emptyText = 'No results found.',
  clearable = true,
  disabled = false,
  className,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          data-slot="combobox-trigger"
          className={cn(
            'h-9 w-full justify-between rounded-xl border border-transparent bg-[var(--control-bg)] px-3 text-sm font-normal text-foreground shadow-none hover:bg-[var(--control-bg-hover)] focus-visible:border-primary',
            open && 'border-primary',
            className,
          )}
        >
          <span
            className={cn('truncate', !selected && 'text-xs text-muted-foreground')}
          >
            {selected ? selected.label : placeholder}
          </span>

          <span className="flex shrink-0 items-center gap-1">
            {clearable && value && !disabled ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selection"
                onClick={(event) => {
                  event.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    onChange('');
                  }
                }}
                className="flex size-4 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <IconX aria-hidden="true" className="size-3" />
              </span>
            ) : null}
            <IconSelector aria-hidden="true" className="size-4 text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-1.5"
      >
        <Command className="bg-transparent p-0">
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList className="max-h-56">
            <CommandEmpty className="py-5 text-xs text-muted-foreground">
              {emptyText}
            </CommandEmpty>
            <CommandGroup className="p-0 [&_[cmdk-group-items]]:flex [&_[cmdk-group-items]]:flex-col [&_[cmdk-group-items]]:gap-1">
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value} ${(option.keywords ?? []).join(' ')}`}
                    disabled={option.disabled}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-sm',
                      isSelected &&
                        'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)]',
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                    {option.description ? (
                      <span className="truncate text-[11px] font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
