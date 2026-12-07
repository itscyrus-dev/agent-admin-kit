import { IconX } from '@tabler/icons-react';
import { useState, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface TagInputProps {
  value: readonly string[];
  onChange: (nextTags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  disabled?: boolean;
  className?: string;
}

export function TagInput({
  value,
  onChange,
  placeholder = 'Type and press Enter...',
  maxTags = 12,
  disabled = false,
  className,
}: TagInputProps) {
  const [draft, setDraft] = useState('');

  const commitTag = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (value.length >= maxTags) return;
    if (value.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...value, trimmed]);
    setDraft('');
  };

  const removeTag = (target: string) => {
    onChange(value.filter((item) => item !== target));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitTag(draft);
    } else if (event.key === 'Backspace' && draft.length === 0 && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div
      data-slot="tag-input"
      className={cn(
        'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-xl border border-transparent bg-[var(--control-bg)] px-2.5 py-1.5 transition-colors hover:bg-[var(--control-bg-hover)] focus-within:border-primary focus-within:bg-card',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      {value.map((tag) => (
        <Badge
          key={tag}
          variant="secondary"
          className="h-6 gap-1 rounded-full bg-[var(--selected-bg)] pr-1.5 pl-2.5 text-xs font-medium text-[var(--selected-foreground)]"
        >
          <span>{tag}</span>
          {!disabled ? (
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => removeTag(tag)}
              className="flex size-3.5 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
            >
              <IconX aria-hidden="true" className="size-3" />
            </button>
          ) : null}
        </Badge>
      ))}

      <input
        type="text"
        value={draft}
        disabled={disabled || value.length >= maxTags}
        placeholder={value.length === 0 ? placeholder : ''}
        onKeyDown={handleKeyDown}
        onBlur={() => commitTag(draft)}
        onChange={(event) => setDraft(event.target.value)}
        className="min-w-24 flex-1 bg-transparent px-1 py-0.5 text-base leading-normal text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/75 disabled:cursor-not-allowed md:text-[0.8125rem] md:leading-5"
      />
    </div>
  );
}
