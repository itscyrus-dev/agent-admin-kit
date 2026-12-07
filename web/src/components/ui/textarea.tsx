import * as React from 'react';
import { cn } from 'cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base leading-normal text-foreground transition-colors outline-none placeholder:font-normal placeholder:text-muted-foreground/75 focus-visible:border-primary focus-visible:ring-0 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-0 md:text-[0.8125rem] md:leading-5 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/70',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
