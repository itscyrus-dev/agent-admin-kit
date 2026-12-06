import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

export interface JsonViewerProps {
  data: unknown;
  title?: string;
  maxHeightClassName?: string;
  copyLabel?: string;
  copiedLabel?: string;
  className?: string;
}

export function JsonViewer({
  data,
  title = 'JSON Payload',
  maxHeightClassName = 'max-h-72',
  copyLabel,
  copiedLabel,
  className,
}: JsonViewerProps) {
  const formatted = JSON.stringify(data, null, 2);

  return (
    <div
      data-slot="json-viewer"
      className={cn(
        'overflow-hidden rounded-xl border border-border/80 bg-card',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/50 px-3.5 py-2">
        <span className="font-mono text-xs font-medium text-muted-foreground">
          {title}
        </span>
        <CopyButton
          text={formatted}
          label={copyLabel}
          copiedLabel={copiedLabel}
          notify
        />
      </div>
      <pre
        className={cn(
          'm-0 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-foreground tabular-nums',
          maxHeightClassName,
        )}
      >
        <code>{formatted}</code>
      </pre>
    </div>
  );
}
