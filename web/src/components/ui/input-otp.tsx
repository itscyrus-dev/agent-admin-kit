import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

export interface InputOTPProps {
  value: string;
  onChange: (nextValue: string) => void;
  length?: number;
  disabled?: boolean;
  mask?: boolean;
  /** Optional regex for allowed characters per slot; defaults to digits only. */
  pattern?: RegExp;
  'aria-label'?: string;
  className?: string;
}

export function InputOTP({
  value,
  onChange,
  length = 6,
  disabled = false,
  mask = false,
  pattern = /^[0-9]$/,
  'aria-label': ariaLabel = 'One-time verification code',
  className,
}: InputOTPProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length }, (_, index) => value[index] ?? '');

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(length - 1, index));
    refs.current[clamped]?.focus();
  };

  const updateAt = (index: number, char: string) => {
    const next = [...chars];
    next[index] = char;
    onChange(next.join(''));
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (chars[index]) {
        updateAt(index, '');
      } else if (index > 0) {
        updateAt(index - 1, '');
        focusSlot(index - 1);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusSlot(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    if (disabled) return;
    const pasted = event.clipboardData
      .getData('text')
      .split('')
      .filter((ch) => pattern.test(ch))
      .slice(0, length);
    if (pasted.length === 0) return;
    onChange(pasted.join(''));
    focusSlot(Math.min(pasted.length, length - 1));
  };

  return (
    <div
      data-slot="input-otp"
      role="group"
      aria-label={ariaLabel}
      className={cn('inline-flex items-center gap-2', className)}
    >
      {chars.map((char, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type={mask ? 'password' : 'text'}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={char}
          aria-label={`${ariaLabel} ${index + 1}`}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onChange={(event) => {
            const nextChar = event.target.value.slice(-1);
            if (!nextChar) {
              updateAt(index, '');
              return;
            }
            if (!pattern.test(nextChar)) {
              return;
            }
            updateAt(index, nextChar);
            if (index < length - 1) {
              focusSlot(index + 1);
            }
          }}
          className="h-10 w-10 rounded-xl border border-transparent bg-[var(--control-bg)] text-center font-mono text-base font-semibold text-foreground tabular-nums transition-colors outline-none hover:bg-[var(--control-bg-hover)] focus-visible:border-primary focus-visible:bg-card disabled:cursor-not-allowed disabled:opacity-50"
        />
      ))}
    </div>
  );
}
