import * as React from 'react';
import { cn } from 'cn';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-9 w-full min-w-0 rounded-lg border border-transparent bg-[var(--control-bg)] px-3 py-1.5 text-base leading-normal text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-[0.8125rem] file:font-medium file:text-foreground placeholder:font-normal placeholder:text-muted-foreground/75 hover:bg-[var(--control-bg-hover)] focus-visible:border-primary focus-visible:ring-0 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-[var(--danger-soft)] md:text-[0.8125rem] md:leading-5',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
