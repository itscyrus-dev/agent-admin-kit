import { IconCheck, IconCopy } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/common/toastContext';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  /** Show a subtle toast after copying. */
  notify?: boolean;
  size?: 'xs' | 'sm';
  className?: string;
}

async function writeClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  const helper = document.createElement('textarea');
  helper.value = value;
  helper.setAttribute('readonly', 'true');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(helper);
  return ok;
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  notify = false,
  size = 'xs',
  className,
}: CopyButtonProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    const success = await writeClipboard(text);
    if (!success) return;

    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => setCopied(false), 1800);

    if (notify) {
      showToast({
        variant: 'success',
        placement: 'top-right',
        title: copiedLabel,
        duration: 1800,
      });
    }
  };

  const tooltipText = copied ? copiedLabel : label;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={tooltipText}
          onClick={() => void handleCopy()}
          className={cn(
            size === 'xs' ? 'size-6 rounded-md' : 'size-7 rounded-lg',
            'shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground',
            copied && 'text-[var(--success)] hover:text-[var(--success)]',
            className,
          )}
        >
          {copied ? (
            <IconCheck aria-hidden="true" className="size-3.5" />
          ) : (
            <IconCopy aria-hidden="true" className="size-3.5" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        {tooltipText}
      </TooltipContent>
    </Tooltip>
  );
}

export interface CopyableTextProps {
  text: string;
  mono?: boolean;
  label?: string;
  copiedLabel?: string;
  notify?: boolean;
  className?: string;
}

export function CopyableText({
  text,
  mono = false,
  label,
  copiedLabel,
  notify = false,
  className,
}: CopyableTextProps) {
  return (
    <span
      data-slot="copyable-text"
      className={cn('inline-flex max-w-full items-center gap-1', className)}
    >
      <span className={cn('truncate', mono && 'font-mono text-xs tabular-nums')}>
        {text}
      </span>
      <CopyButton text={text} label={label} copiedLabel={copiedLabel} notify={notify} />
    </span>
  );
}
