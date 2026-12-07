import { IconIcons, IconSearch, IconX } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  getRegisteredIcon,
  ICON_CATEGORIES,
  ICON_REGISTRY,
  type IconCategory,
} from '@/lib/iconRegistry';
import { cn } from '@/lib/utils';

export interface DynamicIconProps {
  name?: string | null;
  className?: string;
}

export function DynamicIcon({ name, className }: DynamicIconProps) {
  const entry = getRegisteredIcon(name);
  const Comp = entry?.icon ?? IconIcons;
  return <Comp aria-hidden="true" className={cn('size-4 shrink-0', className)} />;
}

export interface IconPickerProps {
  value: string;
  onChange: (nextIconName: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
}

export function IconPicker({
  value,
  onChange,
  placeholder = 'Select an icon...',
  searchPlaceholder = 'Search icon name or keyword...',
  clearable = true,
  disabled = false,
  className,
}: IconPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IconCategory | 'all'>('all');

  const selectedEntry = getRegisteredIcon(value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ICON_REGISTRY.filter((item) => {
      if (category !== 'all' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.includes(q) ||
        item.importName.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          data-slot="icon-picker-trigger"
          className={cn(
            'h-9 w-full justify-between rounded-xl border border-transparent bg-[var(--control-bg)] px-3 text-sm font-normal text-foreground shadow-none hover:bg-[var(--control-bg-hover)] focus-visible:border-primary',
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selectedEntry ? (
              <>
                <selectedEntry.icon
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                <span className="truncate font-mono text-xs">{selectedEntry.name}</span>
              </>
            ) : (
              <>
                <IconIcons
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <span className="truncate text-xs text-muted-foreground">
                  {placeholder}
                </span>
              </>
            )}
          </span>

          {clearable && value && !disabled ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear icon"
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
              className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <IconX aria-hidden="true" className="size-3.5" />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-80 p-3">
        <div className="flex flex-col gap-2.5">
          <div className="relative flex items-center">
            <IconSearch
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
            />
            <Input
              value={query}
              placeholder={searchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
              className="h-8 rounded-lg pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={cn(
                'cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                category === 'all'
                  ? 'bg-[var(--selected-bg)] text-[var(--selected-foreground)]'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              All
            </button>
            {ICON_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  'cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium capitalize transition-colors',
                  category === cat
                    ? 'bg-[var(--selected-bg)] text-[var(--selected-foreground)]'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="m-0 py-6 text-center text-xs text-muted-foreground">
              No matching icons
            </p>
          ) : (
            <div className="grid max-h-56 grid-cols-6 gap-1 overflow-y-auto pr-0.5">
              {filtered.map((item) => {
                const IconComp = item.icon;
                const isSelected = value === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    title={`${item.name} (${item.importName})`}
                    aria-label={item.name}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChange(item.name);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex size-10 cursor-pointer items-center justify-center rounded-lg border transition-colors outline-none focus-visible:border-primary',
                      isSelected
                        ? 'border-primary bg-[var(--selected-bg)] text-[var(--selected-foreground)]'
                        : 'border-transparent text-foreground/85 hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <IconComp aria-hidden="true" className="size-4.5" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
