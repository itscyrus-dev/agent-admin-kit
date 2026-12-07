import { IconChevronDown } from '@tabler/icons-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/i18n';
import { MOTION_EASE_OUT } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface CrudSearchSelectOption {
  value: string;
  label: string;
  /** Optional raw label for measuring natural width when `label` includes tree indentation. */
  displayLabel?: string;
}

export interface CrudSearchSelectProps {
  id?: string;
  ariaLabel: string;
  value: string;
  options: readonly CrudSearchSelectOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Content-width Select matching FilterToolbar's `h-9 rounded-xl` visual spec.
 * Sizes itself cleanly to the widest option without shifting width on selection.
 */
export function CrudSearchSelect({
  id,
  ariaLabel,
  value,
  options,
  onValueChange,
  placeholder,
  className,
}: CrudSearchSelectProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'touch-target h-9 min-h-9 w-full min-w-0 gap-2 rounded-xl bg-[var(--control-bg)] px-3 text-[0.8125rem] leading-5 font-medium text-foreground shadow-none hover:bg-[var(--control-bg-hover)] sm:w-auto sm:max-w-[240px]',
          className,
        )}
      >
        <span className="inline-grid min-w-0 items-center text-left">
          <span className="col-start-1 row-start-1 truncate">
            <SelectValue placeholder={placeholder} />
          </span>
          {options.map((opt) => (
            <span
              key={opt.value}
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 h-0 overflow-hidden whitespace-nowrap"
            >
              {opt.displayLabel ?? opt.label}
            </span>
          ))}
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="rounded-xl">
        <SelectGroup>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-[0.8125rem]">
              {opt.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export interface CrudSearchField {
  key: string;
  label: string;
  htmlFor?: string;
  content: ReactNode;
}

export interface CrudSearchFormProps {
  fields: readonly CrudSearchField[];
  /** Fallback visible field count on narrow stacked mobile layouts (default: 2). On desktop, all fields show when they fit on one row and auto-collapse only when overflowing to >1 row. */
  defaultVisibleCount?: number;
  /** Toggle visibility of the entire search card (paired with the table toolbar search icon button). */
  open?: boolean;
  onSearch?: () => void;
  onReset: () => void;
  canReset?: boolean;
  loading?: boolean;
  className?: string;
}

export function CrudSearchForm({
  fields,
  defaultVisibleCount = 2,
  open = true,
  onSearch,
  onReset,
  canReset = true,
  loading = false,
  className,
}: CrudSearchFormProps) {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const formRef = useRef<HTMLFormElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const fieldWidthsRef = useRef<Map<string, number>>(new Map());
  const [expanded, setExpanded] = useState(false);
  const [rowLayout, setRowLayout] = useState<{
    overflowing: boolean;
    fitCount: number;
  }>({
    overflowing: false,
    fitCount: fields.length,
  });

  const fieldKeysSignature = fields.map((field) => field.key).join('|');

  const recomputeLayout = useCallback(() => {
    const formEl = formRef.current;
    if (!formEl) return;

    const fieldKeys = fieldKeysSignature ? fieldKeysSignature.split('|') : [];
    const totalFields = fieldKeys.length;
    if (totalFields === 0) {
      setRowLayout((prev) =>
        !prev.overflowing && prev.fitCount === 0
          ? prev
          : { overflowing: false, fitCount: 0 },
      );
      return;
    }

    const styles = window.getComputedStyle(formEl);
    if (styles.flexDirection === 'column') {
      const mobileFit = Math.min(totalFields, Math.max(1, defaultVisibleCount));
      const mobileOverflow = totalFields > mobileFit;
      setRowLayout((prev) =>
        prev.overflowing === mobileOverflow && prev.fitCount === mobileFit
          ? prev
          : { overflowing: mobileOverflow, fitCount: mobileFit },
      );
      return;
    }

    const availableWidth = formEl.clientWidth;
    if (availableWidth <= 0) return;

    const colGap = Number.parseFloat(styles.columnGap) || 16;

    // Record exact rendered widths of all currently visible fields
    const fieldNodes = formEl.querySelectorAll<HTMLElement>('[data-search-field]');
    for (const node of fieldNodes) {
      const key = node.dataset.searchField;
      const width = node.getBoundingClientRect().width;
      if (key && width > 0) {
        fieldWidthsRef.current.set(key, width);
      }
    }

    // Measure action cluster width without vs with the expand/collapse toggle
    let baseActionsWidth = 132;
    let toggleWidth = 68;
    const actionsEl = actionsRef.current;
    if (actionsEl) {
      const actionGap = Number.parseFloat(window.getComputedStyle(actionsEl).gap) || 8;
      let nonToggleSum = 0;
      let nonToggleCount = 0;
      for (const child of Array.from(actionsEl.children) as HTMLElement[]) {
        const w = child.getBoundingClientRect().width;
        if (w <= 0) continue;
        if (child.dataset.searchToggle === 'true') {
          toggleWidth = w;
        } else {
          nonToggleSum += w;
          nonToggleCount += 1;
        }
      }
      if (nonToggleCount > 0) {
        baseActionsWidth = nonToggleSum + actionGap * (nonToggleCount - 1);
      }
    }

    const widths = fieldKeys.map((key) => fieldWidthsRef.current.get(key) ?? 180);
    const totalFieldsWidth = widths.reduce((sum, w) => sum + w, 0);
    const allOneRowWidth = totalFieldsWidth + colGap * totalFields + baseActionsWidth;

    if (allOneRowWidth <= availableWidth + 1) {
      setRowLayout((prev) =>
        !prev.overflowing && prev.fitCount === totalFields
          ? prev
          : { overflowing: false, fitCount: totalFields },
      );
      return;
    }

    const actionsWithToggleWidth = baseActionsWidth + 8 + toggleWidth;
    let usedWidth = 0;
    let fitCount = 1;
    for (let index = 0; index < widths.length; index++) {
      const w = widths[index] ?? 180;
      const candidateUsed = index === 0 ? w : usedWidth + colGap + w;
      if (candidateUsed + colGap + actionsWithToggleWidth <= availableWidth + 1) {
        usedWidth = candidateUsed;
        fitCount = index + 1;
      } else {
        break;
      }
    }

    const clampedFit = Math.max(1, Math.min(fitCount, totalFields));
    const overflowing = clampedFit < totalFields;
    setRowLayout((prev) =>
      prev.overflowing === overflowing && prev.fitCount === clampedFit
        ? prev
        : { overflowing, fitCount: clampedFit },
    );
  }, [defaultVisibleCount, fieldKeysSignature]);

  useEffect(() => {
    if (!open) return;
    const formEl = formRef.current;
    if (!formEl || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      recomputeLayout();
    });
    observer.observe(formEl);
    for (const node of formEl.querySelectorAll<HTMLElement>('[data-search-field]')) {
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, [open, expanded, fieldKeysSignature, recomputeLayout]);

  const canExpand = rowLayout.overflowing;
  const visibleFields =
    canExpand && !expanded ? fields.slice(0, rowLayout.fitCount) : fields;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch?.();
  };

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.section
          key="crud-search-form"
          aria-label={t('searchForm.search')}
          data-slot="crud-search-form"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: MOTION_EASE_OUT }}
          className={cn(
            'glass-panel min-w-0 shrink-0 rounded-2xl px-4 py-3.5 sm:px-5',
            className,
          )}
        >
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2.5"
          >
            {visibleFields.map((field) => (
              <div
                key={field.key}
                data-search-field={field.key}
                className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2"
              >
                <label
                  htmlFor={field.htmlFor}
                  className="shrink-0 text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  {field.label}
                </label>
                <div className="min-w-0 flex-1 sm:flex-initial">{field.content}</div>
              </div>
            ))}

            <div
              ref={actionsRef}
              className="flex flex-wrap items-center justify-end gap-2 sm:ml-auto"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || !canReset}
                onClick={onReset}
                className="touch-target h-9 rounded-full px-3.5 text-xs font-medium"
              >
                {t('searchForm.reset')}
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={loading}
                className="touch-target h-9 rounded-full px-4 text-xs font-medium"
              >
                {t('searchForm.search')}
              </Button>
              {canExpand ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-search-toggle="true"
                  aria-expanded={expanded}
                  onClick={() => setExpanded((prev) => !prev)}
                  className="touch-target h-9 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <span>
                    {expanded ? t('searchForm.collapse') : t('searchForm.expand')}
                  </span>
                  <IconChevronDown
                    aria-hidden="true"
                    data-icon="inline-end"
                    className={cn(
                      'size-3.5 transition-transform duration-200 motion-reduce:transition-none',
                      expanded ? 'rotate-180' : 'rotate-0',
                    )}
                  />
                </Button>
              ) : null}
            </div>
          </form>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}
