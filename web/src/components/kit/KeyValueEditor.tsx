import { IconPlus, IconTrash } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
}

export interface KeyValueEditorProps {
  value: readonly KeyValuePair[];
  onChange: (next: KeyValuePair[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
  emptyLabel?: string;
  removeLabel?: string;
  maxItems?: number;
  disabled?: boolean;
  className?: string;
}

let pairCounter = 0;

function createPairId(): string {
  pairCounter += 1;
  return `kv-${Date.now()}-${pairCounter}`;
}

export function KeyValueEditor({
  value,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add pair',
  emptyLabel = 'No entries configured.',
  removeLabel = 'Remove row',
  maxItems = 20,
  disabled = false,
  className,
}: KeyValueEditorProps) {
  const keyCounts = new Map<string, number>();
  for (const item of value) {
    const trimmed = item.key.trim();
    if (trimmed) {
      keyCounts.set(trimmed, (keyCounts.get(trimmed) ?? 0) + 1);
    }
  }

  const handleUpdate = (id: string, field: 'key' | 'value', nextText: string) => {
    onChange(
      value.map((item) => (item.id === id ? { ...item, [field]: nextText } : item)),
    );
  };

  const handleRemove = (id: string) => {
    onChange(value.filter((item) => item.id !== id));
  };

  const handleAdd = () => {
    if (disabled || value.length >= maxItems) return;
    onChange([...value, { id: createPairId(), key: '', value: '' }]);
  };

  return (
    <div
      data-slot="key-value-editor"
      className={cn(
        'flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-3',
        className,
      )}
    >
      {value.length === 0 ? (
        <p className="m-0 py-3 text-center text-xs text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {value.map((item) => {
            const trimmedKey = item.key.trim();
            const isDuplicate =
              trimmedKey.length > 0 && (keyCounts.get(trimmedKey) ?? 0) > 1;
            return (
              <div key={item.id} className="flex items-center gap-2">
                <Input
                  value={item.key}
                  placeholder={keyPlaceholder}
                  disabled={disabled}
                  aria-label={keyPlaceholder}
                  aria-invalid={isDuplicate || undefined}
                  onChange={(event) => handleUpdate(item.id, 'key', event.target.value)}
                  className="h-9 flex-1 rounded-xl font-mono text-xs"
                />
                <Input
                  value={item.value}
                  placeholder={valuePlaceholder}
                  disabled={disabled}
                  aria-label={valuePlaceholder}
                  onChange={(event) =>
                    handleUpdate(item.id, 'value', event.target.value)
                  }
                  className="h-9 flex-[1.35] rounded-xl text-xs"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={disabled}
                  aria-label={removeLabel}
                  onClick={() => handleRemove(item.id)}
                  className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-destructive"
                >
                  <IconTrash aria-hidden="true" className="size-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || value.length >= maxItems}
          onClick={handleAdd}
          className="h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs hover:bg-[var(--control-bg-hover)]"
        >
          <IconPlus aria-hidden="true" data-icon="inline-start" />
          <span>{addLabel}</span>
        </Button>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {value.length} / {maxItems}
        </span>
      </div>
    </div>
  );
}
