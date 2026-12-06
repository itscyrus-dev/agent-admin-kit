import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

export interface EllipsisTextProps {
  text: string;
  /** Number of visible lines before truncating (1 = single-line truncate). */
  lineClamp?: 1 | 2 | 3 | 4;
  /** Optional custom tooltip content; defaults to full text. */
  tooltip?: string;
  /** Disable tooltip overlay when full text is shown elsewhere. */
  disableTooltip?: boolean;
  /** Render an inline one-click copy button next to the truncated text. */
  copyable?: boolean;
  copyLabel?: string;
  copiedLabel?: string;
  className?: string;
}

const LINE_CLAMP_CLASSES: Record<
  NonNullable<EllipsisTextProps['lineClamp']>,
  string
> = {
  1: 'truncate',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
};

export function EllipsisText({
  text,
  lineClamp = 1,
  tooltip,
  disableTooltip = false,
  copyable = false,
  copyLabel,
  copiedLabel,
  className,
}: EllipsisTextProps) {
  const clampedText = (
    <span
      data-slot="ellipsis-text"
      className={cn(
        'block min-w-0 break-words',
        LINE_CLAMP_CLASSES[lineClamp],
        className,
      )}
    >
      {text}
    </span>
  );

  const content = disableTooltip ? (
    clampedText
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>{clampedText}</TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={6}
        className="max-w-xs break-words whitespace-pre-wrap"
      >
        {tooltip ?? text}
      </TooltipContent>
    </Tooltip>
  );

  if (!copyable) {
    return content;
  }

  return (
    <div className="inline-flex max-w-full min-w-0 items-center gap-1">
      <div className="min-w-0 flex-1">{content}</div>
      <CopyButton text={text} label={copyLabel} copiedLabel={copiedLabel} />
    </div>
  );
}
