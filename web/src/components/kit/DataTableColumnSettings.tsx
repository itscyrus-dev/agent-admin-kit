import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconGripVertical,
  IconMinus,
  IconPin,
  IconPinFilled,
} from '@tabler/icons-react';
import type {
  ColumnOrderState,
  ColumnPinningPosition,
  ColumnPinningState,
  ColumnVisibilityState,
} from '@tanstack/react-table';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export interface ColumnSettingDescriptor {
  id: string;
  label: string;
  canHide: boolean;
  canPin: boolean;
}

export interface DataTableColumnSettingsProps {
  columns: readonly ColumnSettingDescriptor[];
  defaultOrder: readonly string[];
  columnOrder: ColumnOrderState;
  columnVisibility: ColumnVisibilityState;
  columnPinning: ColumnPinningState;
  buttonLabel?: string;
  onApply: (next: {
    columnOrder: ColumnOrderState;
    columnVisibility: ColumnVisibilityState;
    columnPinning: ColumnPinningState;
  }) => void;
}

interface DraftState {
  order: string[];
  visibility: ColumnVisibilityState;
  pinning: ColumnPinningState;
}

function getEffectiveOrder(
  defaultOrder: readonly string[],
  currentOrder: ColumnOrderState,
): string[] {
  if (currentOrder.length === 0) {
    return [...defaultOrder];
  }
  const known = new Set(defaultOrder);
  const filtered = currentOrder.filter((id) => known.has(id));
  const missing = defaultOrder.filter((id) => !filtered.includes(id));
  return [...filtered, ...missing];
}

function getPinPosition(
  pinning: ColumnPinningState,
  columnId: string,
): ColumnPinningPosition {
  if (pinning.start.includes(columnId)) return 'start';
  if (pinning.end.includes(columnId)) return 'end';
  return false;
}

function isColumnVisible(visibility: ColumnVisibilityState, columnId: string): boolean {
  return visibility[columnId] !== false;
}

function reorderIds(
  list: readonly string[],
  sourceId: string,
  targetId: string,
  position: 'before' | 'after',
): string[] {
  if (sourceId === targetId) return [...list];
  const withoutSource = list.filter((id) => id !== sourceId);
  const targetIdx = withoutSource.indexOf(targetId);
  if (targetIdx === -1) return [...list];
  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
  withoutSource.splice(insertIdx, 0, sourceId);
  return withoutSource;
}

function isDefaultDraft(draft: DraftState, defaultOrder: readonly string[]): boolean {
  const hasHidden = Object.values(draft.visibility).some((v) => v === false);
  if (hasHidden) return false;
  if (draft.pinning.start.length > 0 || draft.pinning.end.length > 0) return false;
  if (draft.order.length !== defaultOrder.length) return false;
  return draft.order.every((id, idx) => id === defaultOrder[idx]);
}

export function DataTableColumnSettings({
  columns,
  defaultOrder,
  columnOrder,
  columnVisibility,
  columnPinning,
  buttonLabel,
  onApply,
}: DataTableColumnSettingsProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DraftState>(() => ({
    order: getEffectiveOrder(defaultOrder, columnOrder),
    visibility: { ...columnVisibility },
    pinning: { start: [...columnPinning.start], end: [...columnPinning.end] },
  }));
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);

  const columnMap = new Map(columns.map((col) => [col.id, col]));

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraft({
        order: getEffectiveOrder(defaultOrder, columnOrder),
        visibility: { ...columnVisibility },
        pinning: { start: [...columnPinning.start], end: [...columnPinning.end] },
      });
      setDraggingId(null);
      setDropIndicator(null);
    }
    setOpen(nextOpen);
  };

  const orderedItems = draft.order
    .map((id) => columnMap.get(id))
    .filter((item): item is ColumnSettingDescriptor => Boolean(item));

  const visibleCount = orderedItems.filter((item) =>
    isColumnVisible(draft.visibility, item.id),
  ).length;
  const hideableItems = orderedItems.filter((item) => item.canHide);
  const visibleHideableCount = hideableItems.filter((item) =>
    isColumnVisible(draft.visibility, item.id),
  ).length;

  const allChecked =
    hideableItems.length > 0 && visibleHideableCount === hideableItems.length;
  const someChecked =
    visibleHideableCount > 0 && visibleHideableCount < hideableItems.length;

  const isAtDefault = isDefaultDraft(draft, defaultOrder);

  const handleToggleAll = () => {
    setDraft((prev) => {
      const nextVisibility: ColumnVisibilityState = { ...prev.visibility };
      if (allChecked) {
        // Keep non-hideable columns visible; if all are hideable, keep the first one visible
        const hasFixed = orderedItems.some((item) => !item.canHide);
        let keptFirst = hasFixed;
        for (const item of orderedItems) {
          if (!item.canHide) {
            nextVisibility[item.id] = true;
            continue;
          }
          if (!keptFirst) {
            nextVisibility[item.id] = true;
            keptFirst = true;
          } else {
            nextVisibility[item.id] = false;
          }
        }
      } else {
        for (const item of orderedItems) {
          nextVisibility[item.id] = true;
        }
      }
      return { ...prev, visibility: nextVisibility };
    });
  };

  const handleToggleColumn = (item: ColumnSettingDescriptor) => {
    if (!item.canHide) return;
    const currentlyVisible = isColumnVisible(draft.visibility, item.id);
    if (currentlyVisible && visibleCount <= 1) return;

    setDraft((prev) => ({
      ...prev,
      visibility: {
        ...prev.visibility,
        [item.id]: !currentlyVisible,
      },
    }));
  };

  const handleTogglePin = (columnId: string, side: 'start' | 'end') => {
    setDraft((prev) => {
      const current = getPinPosition(prev.pinning, columnId);
      const nextStart = prev.pinning.start.filter((id) => id !== columnId);
      const nextEnd = prev.pinning.end.filter((id) => id !== columnId);
      if (current !== side) {
        if (side === 'start') {
          nextStart.push(columnId);
        } else {
          nextEnd.push(columnId);
        }
      }
      return {
        ...prev,
        pinning: { start: nextStart, end: nextEnd },
      };
    });
  };

  const handleMoveByKeyboard = (
    event: KeyboardEvent<HTMLButtonElement>,
    columnId: string,
  ) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    setDraft((prev) => {
      const idx = prev.order.indexOf(columnId);
      if (idx === -1) return prev;
      const targetIdx = event.key === 'ArrowUp' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.order.length) return prev;
      const nextOrder = [...prev.order];
      const [moved] = nextOrder.splice(idx, 1);
      if (!moved) return prev;
      nextOrder.splice(targetIdx, 0, moved);
      return { ...prev, order: nextOrder };
    });
  };

  const handleDragStart = (event: DragEvent<HTMLLIElement>, columnId: string) => {
    setDraggingId(columnId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', columnId);
  };

  const handleDragOver = (event: DragEvent<HTMLLIElement>, targetId: string) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (!draggingId || draggingId === targetId) {
      setDropIndicator(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position: 'before' | 'after' = event.clientY < midpoint ? 'before' : 'after';
    setDropIndicator((prev) =>
      prev && prev.id === targetId && prev.position === position
        ? prev
        : { id: targetId, position },
    );
  };

  const handleDrop = (event: DragEvent<HTMLLIElement>, targetId: string) => {
    event.preventDefault();
    const sourceId = draggingId || event.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetId) {
      const rect = event.currentTarget.getBoundingClientRect();
      const position: 'before' | 'after' =
        event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      setDraft((prev) => ({
        ...prev,
        order: reorderIds(prev.order, sourceId, targetId, position),
      }));
    }
    setDraggingId(null);
    setDropIndicator(null);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDropIndicator(null);
  };

  const handleReset = () => {
    const nextDraft: DraftState = {
      order: [...defaultOrder],
      visibility: {},
      pinning: { start: [], end: [] },
    };
    setDraft(nextDraft);
  };

  const handleConfirm = () => {
    const nextOrder = isDefaultDraft(draft, defaultOrder) ? [] : [...draft.order];
    onApply({
      columnOrder: nextOrder,
      columnVisibility: { ...draft.visibility },
      columnPinning: {
        start: [...draft.pinning.start],
        end: [...draft.pinning.end],
      },
    });
    setOpen(false);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
        >
          <IconAdjustmentsHorizontal aria-hidden="true" data-icon="inline-start" />
          <span>{buttonLabel ?? t('table.columns.button')}</span>
        </Button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          data-slot="column-settings-popover"
          className="z-50 w-64 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-[var(--overlay-shadow)] outline-none data-[side=bottom]:slide-in-from-top-1.5 data-[side=top]:slide-in-from-bottom-1.5 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          {/* Header: Select All */}
          <div className="flex items-center justify-between border-b border-border/80 px-3.5 py-2.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={someChecked ? 'mixed' : allChecked}
              onClick={handleToggleAll}
              className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                  allChecked || someChecked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-background',
                )}
              >
                {allChecked ? (
                  <IconCheck className="size-3 stroke-[3]" />
                ) : someChecked ? (
                  <IconMinus className="size-3 stroke-[3]" />
                ) : null}
              </span>
              <span>{t('table.columns.all')}</span>
            </button>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {visibleCount}/{orderedItems.length}
            </span>
          </div>

          {/* Draggable & Checkable Column List */}
          <ul
            aria-label={buttonLabel ?? t('table.columns.button')}
            className="m-0 flex max-h-72 list-none flex-col overflow-y-auto overscroll-contain p-1.5"
          >
            {orderedItems.map((item) => {
              const checked = isColumnVisible(draft.visibility, item.id);
              const isLastVisible = checked && visibleCount <= 1;
              const checkboxDisabled = !item.canHide || isLastVisible;
              const pinState = getPinPosition(draft.pinning, item.id);
              const isDragging = draggingId === item.id;
              const showBeforeLine =
                dropIndicator?.id === item.id && dropIndicator.position === 'before';
              const showAfterLine =
                dropIndicator?.id === item.id && dropIndicator.position === 'after';

              return (
                <li
                  key={item.id}
                  data-column-item={item.id}
                  draggable
                  onDragStart={(event) => handleDragStart(event, item.id)}
                  onDragOver={(event) => handleDragOver(event, item.id)}
                  onDrop={(event) => handleDrop(event, item.id)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    'relative flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/70',
                    isDragging && 'bg-muted/80 opacity-45',
                  )}
                >
                  {showBeforeLine ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2 top-0 h-0.5 rounded-full bg-primary"
                    />
                  ) : null}

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={item.label}
                    disabled={checkboxDisabled}
                    onClick={() => handleToggleColumn(item)}
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-background',
                      checkboxDisabled
                        ? 'cursor-not-allowed opacity-45'
                        : 'cursor-pointer',
                    )}
                  >
                    {checked ? <IconCheck className="size-3 stroke-[3]" /> : null}
                  </button>

                  <button
                    type="button"
                    aria-label={`${item.label} — ${t('table.columns.dragHint')}`}
                    title={t('table.columns.dragHint')}
                    onKeyDown={(event) => handleMoveByKeyboard(event, item.id)}
                    className="flex size-5 shrink-0 cursor-grab items-center justify-center rounded-sm text-muted-foreground/75 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                  >
                    <IconGripVertical aria-hidden="true" className="size-3.5" />
                  </button>

                  <span
                    onClick={() => handleToggleColumn(item)}
                    className={cn(
                      'min-w-0 flex-1 truncate text-xs font-medium select-none',
                      checkboxDisabled
                        ? 'text-muted-foreground'
                        : 'cursor-pointer text-foreground',
                    )}
                  >
                    {item.label}
                  </span>

                  {item.canPin ? (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={
                          pinState === 'start'
                            ? `${t('table.columns.unpin')} (${item.label})`
                            : `${t('table.columns.pinLeft')} (${item.label})`
                        }
                        aria-pressed={pinState === 'start'}
                        title={
                          pinState === 'start'
                            ? t('table.columns.unpin')
                            : t('table.columns.pinLeft')
                        }
                        onClick={() => handleTogglePin(item.id, 'start')}
                        className={cn(
                          'flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring',
                          pinState === 'start'
                            ? 'text-primary'
                            : 'text-muted-foreground/70 hover:text-foreground',
                        )}
                      >
                        {pinState === 'start' ? (
                          <IconPinFilled
                            aria-hidden="true"
                            className="size-3.5 -rotate-45"
                          />
                        ) : (
                          <IconPin aria-hidden="true" className="size-3.5 -rotate-45" />
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={
                          pinState === 'end'
                            ? `${t('table.columns.unpin')} (${item.label})`
                            : `${t('table.columns.pinRight')} (${item.label})`
                        }
                        aria-pressed={pinState === 'end'}
                        title={
                          pinState === 'end'
                            ? t('table.columns.unpin')
                            : t('table.columns.pinRight')
                        }
                        onClick={() => handleTogglePin(item.id, 'end')}
                        className={cn(
                          'flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring',
                          pinState === 'end'
                            ? 'text-primary'
                            : 'text-muted-foreground/70 hover:text-foreground',
                        )}
                      >
                        {pinState === 'end' ? (
                          <IconPinFilled
                            aria-hidden="true"
                            className="size-3.5 rotate-45"
                          />
                        ) : (
                          <IconPin aria-hidden="true" className="size-3.5 rotate-45" />
                        )}
                      </button>
                    </div>
                  ) : null}

                  {showAfterLine ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>

          {/* Footer: Reset / Cancel / Confirm */}
          <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-muted/25 px-3 py-2">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isAtDefault}
              onClick={handleReset}
              className="h-7 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {t('table.columns.reset')}
            </Button>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setOpen(false)}
                className="h-7 rounded-lg px-2.5 text-xs text-foreground"
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="default"
                size="xs"
                onClick={handleConfirm}
                className="h-7 rounded-lg px-2.5 text-xs"
              >
                {t('table.columns.confirm')}
              </Button>
            </div>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
