import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconX,
} from '@tabler/icons-react';
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export interface DateTimeRangeValue {
  /** Start timestamp in Unix epoch milliseconds (inclusive). */
  from: number;
  /** End timestamp in Unix epoch milliseconds (inclusive). */
  to: number;
}

export interface DateTimeRangePickerProps {
  id?: string;
  ariaLabel?: string;
  value: DateTimeRangeValue | null;
  onChange: (next: DateTimeRangeValue | null) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  align?: 'start' | 'center' | 'end';
  className?: string;
}

interface CalendarDay {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number; // 1..31
}

interface YearMonth {
  year: number;
  month: number; // 0-indexed (0..11)
}

type PresetKey =
  | 'today'
  | 'yesterday'
  | 'thisMonth'
  | 'lastMonth'
  | 'last7Days'
  | 'last30Days'
  | 'last90Days';

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, '0'),
);

const WEEKDAYS_ZH = ['一', '二', '三', '四', '五', '六', '日'] as const;
const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toDayKey(day: CalendarDay): number {
  return day.year * 10000 + (day.month + 1) * 100 + day.day;
}

function fromDate(date: Date): CalendarDay {
  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  };
}

function getToday(): CalendarDay {
  return fromDate(new Date());
}

function addDays(day: CalendarDay, delta: number): CalendarDay {
  return fromDate(new Date(day.year, day.month, day.day + delta));
}

function addMonths(ym: YearMonth, delta: number): YearMonth {
  const next = new Date(ym.year, ym.month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getMondayColumnIndex(year: number, month: number, day: number): number {
  return (new Date(year, month, day).getDay() + 6) % 7;
}

function formatDateYmd(day: CalendarDay): string {
  return `${day.year}-${pad2(day.month + 1)}-${pad2(day.day)}`;
}

function formatTimeFromTimestamp(ms: number): string {
  const date = new Date(ms);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function formatTriggerRange(value: DateTimeRangeValue): string {
  const startDate = new Date(value.from);
  const endDate = new Date(value.to);
  const startYmd = formatDateYmd(fromDate(startDate));
  const endYmd = formatDateYmd(fromDate(endDate));
  const isFullDay =
    startDate.getHours() === 0 &&
    startDate.getMinutes() === 0 &&
    endDate.getHours() === 23 &&
    endDate.getMinutes() === 59;
  if (isFullDay) {
    return `${startYmd} ~ ${endYmd}`;
  }
  return `${startYmd} ${pad2(startDate.getHours())}:${pad2(startDate.getMinutes())} ~ ${endYmd} ${pad2(endDate.getHours())}:${pad2(endDate.getMinutes())}`;
}

function parseTimeParts(
  raw: string,
  fallbackHours: number,
  fallbackMinutes: number,
): { hours: number; minutes: number } {
  const trimmed = raw.trim();
  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (colonMatch) {
    const h = Number.parseInt(colonMatch[1] ?? '', 10);
    const m = Number.parseInt(colonMatch[2] ?? '', 10);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      return {
        hours: Math.min(23, Math.max(0, h)),
        minutes: Math.min(59, Math.max(0, m)),
      };
    }
  }
  const compactMatch = /^(\d{2})(\d{2})$/.exec(trimmed);
  if (compactMatch) {
    const h = Number.parseInt(compactMatch[1] ?? '', 10);
    const m = Number.parseInt(compactMatch[2] ?? '', 10);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      return {
        hours: Math.min(23, Math.max(0, h)),
        minutes: Math.min(59, Math.max(0, m)),
      };
    }
  }
  return { hours: fallbackHours, minutes: fallbackMinutes };
}

function normalizeTimeString(raw: string, fallback: string): string {
  const fb = parseTimeParts(fallback, 0, 0);
  const parsed = parseTimeParts(raw, fb.hours, fb.minutes);
  return `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
}

function stepTimeString(
  current: string,
  deltaMinutes: number,
  fallback: string,
): string {
  const fb = parseTimeParts(fallback, 0, 0);
  const parsed = parseTimeParts(current, fb.hours, fb.minutes);
  const total = (parsed.hours * 60 + parsed.minutes + deltaMinutes + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function combineTimestamp(
  day: CalendarDay,
  timeStr: string,
  endOfMinute: boolean,
): number {
  const fallbackHour = endOfMinute ? 23 : 0;
  const fallbackMinute = endOfMinute ? 59 : 0;
  const { hours, minutes } = parseTimeParts(timeStr, fallbackHour, fallbackMinute);
  return new Date(
    day.year,
    day.month,
    day.day,
    hours,
    minutes,
    endOfMinute ? 59 : 0,
    endOfMinute ? 999 : 0,
  ).getTime();
}

function computePresetRange(preset: PresetKey): {
  start: CalendarDay;
  end: CalendarDay;
} {
  const today = getToday();
  switch (preset) {
    case 'today':
      return { start: today, end: today };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { start: y, end: y };
    }
    case 'thisMonth': {
      const start: CalendarDay = { year: today.year, month: today.month, day: 1 };
      const end: CalendarDay = {
        year: today.year,
        month: today.month,
        day: getDaysInMonth(today.year, today.month),
      };
      return { start, end };
    }
    case 'lastMonth': {
      const prev = addMonths({ year: today.year, month: today.month }, -1);
      const start: CalendarDay = { year: prev.year, month: prev.month, day: 1 };
      const end: CalendarDay = {
        year: prev.year,
        month: prev.month,
        day: getDaysInMonth(prev.year, prev.month),
      };
      return { start, end };
    }
    case 'last7Days':
      return { start: addDays(today, -6), end: today };
    case 'last30Days':
      return { start: addDays(today, -29), end: today };
    case 'last90Days':
      return { start: addDays(today, -89), end: today };
  }
}

function formatMonthTitle(ym: YearMonth, locale: string): string {
  if (locale === 'zh-CN') {
    return `${ym.year}年${ym.month + 1}月`;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(new Date(ym.year, ym.month, 1));
}

interface TimePillInputProps {
  id: string;
  ariaLabel: string;
  value: string;
  fallback: string;
  onChange: (next: string) => void;
  hourLabel: string;
  minuteLabel: string;
}

function TimePillInput({
  id,
  ariaLabel,
  value,
  fallback,
  onChange,
  hourLabel,
  minuteLabel,
}: TimePillInputProps) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const displayedText = focused ? text : value;
  const parsed = parseTimeParts(
    value,
    fallback === '23:59' ? 23 : 0,
    fallback === '23:59' ? 59 : 0,
  );
  const currentHour = pad2(parsed.hours);
  const currentMinute = pad2(parsed.minutes);

  const commit = (raw: string) => {
    const normalized = normalizeTimeString(raw, fallback);
    setText(normalized);
    onChange(normalized);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const step = event.shiftKey ? 15 : 1;
      const next = stepTimeString(
        displayedText,
        event.key === 'ArrowUp' ? step : -step,
        fallback,
      );
      setText(next);
      onChange(next);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      commit(displayedText);
      event.currentTarget.blur();
    }
  };

  return (
    <div className="relative flex h-9 items-center rounded-xl border border-transparent bg-[var(--control-bg)] px-3 transition-colors hover:bg-[var(--control-bg-hover)] focus-within:border-primary">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={5}
        aria-label={ariaLabel}
        value={displayedText}
        placeholder={fallback}
        onFocus={() => {
          setText(value);
          setFocused(true);
        }}
        onChange={(event) => {
          const filtered = event.target.value.replace(/[^\d:]/g, '');
          setText(filtered);
        }}
        onBlur={() => {
          setFocused(false);
          commit(text);
        }}
        onKeyDown={handleKeyDown}
        className="w-full min-w-0 bg-transparent text-base leading-normal font-medium text-foreground tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground/75 md:text-[0.8125rem] md:leading-5"
      />

      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={ariaLabel}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <IconClock aria-hidden="true" className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={6}
          className="w-40 rounded-xl border border-border bg-popover p-2 shadow-[var(--overlay-shadow)]"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <div className="flex flex-col">
              <span className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
                {hourLabel}
              </span>
              <ScrollArea className="h-44">
                <div className="flex flex-col gap-0.5 pr-1">
                  {HOURS.map((hour) => {
                    const active = hour === currentHour;
                    return (
                      <button
                        key={hour}
                        type="button"
                        onClick={() => {
                          const next = `${hour}:${currentMinute}`;
                          setText(next);
                          onChange(next);
                        }}
                        className={cn(
                          'flex h-7 w-full cursor-pointer items-center justify-center rounded-md text-xs tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'bg-primary font-semibold text-primary-foreground'
                            : 'text-foreground hover:bg-[var(--control-bg)]',
                        )}
                      >
                        {hour}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>

            <div className="flex flex-col border-l border-border pl-1.5">
              <span className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
                {minuteLabel}
              </span>
              <ScrollArea className="h-44">
                <div className="flex flex-col gap-0.5 pr-1">
                  {MINUTES.map((minute) => {
                    const active = minute === currentMinute;
                    return (
                      <button
                        key={minute}
                        type="button"
                        onClick={() => {
                          const next = `${currentHour}:${minute}`;
                          setText(next);
                          onChange(next);
                          setPickerOpen(false);
                        }}
                        className={cn(
                          'flex h-7 w-full cursor-pointer items-center justify-center rounded-md text-xs tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'bg-primary font-semibold text-primary-foreground'
                            : 'text-foreground hover:bg-[var(--control-bg)]',
                        )}
                      >
                        {minute}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

interface MonthCalendarGridProps {
  yearMonth: YearMonth;
  weekdays: readonly string[];
  todayKey: number;
  rangeStartKey: number | null;
  rangeEndKey: number | null;
  previewEndKey: number | null;
  onSelectDay: (day: CalendarDay) => void;
  onHoverDay: (day: CalendarDay | null) => void;
}

function MonthCalendarGrid({
  yearMonth,
  weekdays,
  todayKey,
  rangeStartKey,
  rangeEndKey,
  previewEndKey,
  onSelectDay,
  onHoverDay,
}: MonthCalendarGridProps) {
  const daysInMonth = getDaysInMonth(yearMonth.year, yearMonth.month);
  const leadingBlanks = getMondayColumnIndex(yearMonth.year, yearMonth.month, 1);

  const effectiveEndKey = rangeEndKey ?? previewEndKey;
  const bandMin =
    rangeStartKey !== null && effectiveEndKey !== null
      ? Math.min(rangeStartKey, effectiveEndKey)
      : null;
  const bandMax =
    rangeStartKey !== null && effectiveEndKey !== null
      ? Math.max(rangeStartKey, effectiveEndKey)
      : null;
  const hasSpanBand = bandMin !== null && bandMax !== null && bandMin !== bandMax;

  return (
    <div
      className="flex flex-col"
      onMouseLeave={() => {
        onHoverDay(null);
      }}
    >
      <div className="mb-1.5 grid grid-cols-7">
        {weekdays.map((label) => (
          <span
            key={label}
            className="flex h-7 items-center justify-center text-xs font-medium text-muted-foreground select-none"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1">
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden="true" className="h-8" />
        ))}

        {Array.from({ length: daysInMonth }, (_, index) => {
          const dayNum = index + 1;
          const cellDay: CalendarDay = {
            year: yearMonth.year,
            month: yearMonth.month,
            day: dayNum,
          };
          const key = toDayKey(cellDay);
          const colIndex = (leadingBlanks + index) % 7;

          const isCommittedStart = rangeStartKey === key;
          const isCommittedEnd = rangeEndKey === key;
          const isPreviewEndpoint =
            rangeEndKey === null && previewEndKey === key && rangeStartKey !== null;
          const isEndpoint = isCommittedStart || isCommittedEnd;
          const inBand = hasSpanBand && key >= bandMin && key <= bandMax;
          const isBandLeftEdge =
            inBand && (key === bandMin || colIndex === 0 || dayNum === 1);
          const isBandRightEdge =
            inBand && (key === bandMax || colIndex === 6 || dayNum === daysInMonth);
          const isToday = key === todayKey;

          return (
            <div
              key={key}
              className={cn(
                'flex h-8 items-center justify-center',
                inBand && 'bg-[var(--selected-bg)]/70',
                isBandLeftEdge && 'rounded-l-lg',
                isBandRightEdge && 'rounded-r-lg',
              )}
            >
              <button
                type="button"
                aria-label={formatDateYmd(cellDay)}
                aria-pressed={isEndpoint}
                onClick={() => onSelectDay(cellDay)}
                onMouseEnter={() => onHoverDay(cellDay)}
                className={cn(
                  'flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-[0.8125rem] font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isEndpoint
                    ? 'bg-primary font-semibold text-primary-foreground shadow-xs hover:bg-primary/90'
                    : isPreviewEndpoint
                      ? 'bg-[var(--selected-bg)] font-semibold text-[var(--selected-foreground)]'
                      : inBand
                        ? 'text-[var(--selected-foreground)] hover:bg-[var(--selected-bg)]'
                        : 'text-foreground hover:bg-[var(--control-bg)]',
                  isToday &&
                    !isEndpoint &&
                    'font-semibold text-primary ring-1 ring-primary/35 ring-inset',
                )}
              >
                {dayNum}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Dual-month date & time range picker with preset shortcuts matching the
 * enterprise admin filter bar aesthetic.
 */
export function DateTimeRangePicker({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  clearable = true,
  disabled = false,
  align = 'start',
  className,
}: DateTimeRangePickerProps) {
  const { locale, t } = useI18n();
  const instanceId = useId();
  const [open, setOpen] = useState(false);

  const [draftStart, setDraftStart] = useState<CalendarDay | null>(null);
  const [draftEnd, setDraftEnd] = useState<CalendarDay | null>(null);
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [hoverDay, setHoverDay] = useState<CalendarDay | null>(null);
  const [activePreset, setActivePreset] = useState<PresetKey | null>(null);
  const [viewMonth, setViewMonth] = useState<YearMonth>(() => {
    const today = getToday();
    return { year: today.year, month: today.month };
  });

  const today = useMemo(() => getToday(), []);
  const todayKey = toDayKey(today);
  const rightMonth = useMemo(() => addMonths(viewMonth, 1), [viewMonth]);
  const weekdays = locale === 'zh-CN' ? WEEKDAYS_ZH : WEEKDAYS_EN;

  const presets: ReadonlyArray<{ key: PresetKey; label: string }> = useMemo(
    () => [
      { key: 'today', label: t('dateRange.preset.today') },
      { key: 'yesterday', label: t('dateRange.preset.yesterday') },
      { key: 'thisMonth', label: t('dateRange.preset.thisMonth') },
      { key: 'lastMonth', label: t('dateRange.preset.lastMonth') },
      { key: 'last7Days', label: t('dateRange.preset.last7Days') },
      { key: 'last30Days', label: t('dateRange.preset.last30Days') },
      { key: 'last90Days', label: t('dateRange.preset.last90Days') },
    ],
    [t],
  );

  const syncDraftFromValue = (nextValue: DateTimeRangeValue | null) => {
    setHoverDay(null);
    setActivePreset(null);
    if (nextValue) {
      const s = fromDate(new Date(nextValue.from));
      const e = fromDate(new Date(nextValue.to));
      setDraftStart(s);
      setDraftEnd(e);
      setStartTime(formatTimeFromTimestamp(nextValue.from));
      setEndTime(formatTimeFromTimestamp(nextValue.to));
      setViewMonth({ year: s.year, month: s.month });
    } else {
      setDraftStart(null);
      setDraftEnd(null);
      setStartTime('00:00');
      setEndTime('23:59');
      const nowDay = getToday();
      setViewMonth({ year: nowDay.year, month: nowDay.month });
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      syncDraftFromValue(value);
    }
    setOpen(nextOpen);
  };

  const handleSelectDay = (clicked: CalendarDay) => {
    setActivePreset(null);
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(clicked);
      setDraftEnd(null);
      setHoverDay(null);
      return;
    }

    if (toDayKey(clicked) < toDayKey(draftStart)) {
      setDraftEnd(draftStart);
      setDraftStart(clicked);
    } else {
      setDraftEnd(clicked);
    }
    setHoverDay(null);
  };

  const handleApplyPreset = (presetKey: PresetKey) => {
    const range = computePresetRange(presetKey);
    setDraftStart(range.start);
    setDraftEnd(range.end);
    setStartTime('00:00');
    setEndTime('23:59');
    setHoverDay(null);
    setActivePreset(presetKey);
    setViewMonth({ year: range.start.year, month: range.start.month });
  };

  const handleClear = () => {
    setDraftStart(null);
    setDraftEnd(null);
    setStartTime('00:00');
    setEndTime('23:59');
    setHoverDay(null);
    setActivePreset(null);
    onChange(null);
    setOpen(false);
  };

  const handleConfirm = () => {
    if (!draftStart) return;
    const resolvedEnd = draftEnd ?? draftStart;
    const fromTs = combineTimestamp(draftStart, startTime, false);
    const toTs = combineTimestamp(resolvedEnd, endTime, true);
    if (fromTs <= toTs) {
      onChange({ from: fromTs, to: toTs });
    } else {
      onChange({
        from: combineTimestamp(resolvedEnd, endTime, false),
        to: combineTimestamp(draftStart, startTime, true),
      });
    }
    setOpen(false);
  };

  const resolvedPlaceholder = placeholder ?? t('dateRange.placeholder');
  const triggerText = value ? formatTriggerRange(value) : resolvedPlaceholder;

  const rangeStartKey = draftStart ? toDayKey(draftStart) : null;
  const rangeEndKey = draftEnd ? toDayKey(draftEnd) : null;
  const previewEndKey = draftStart && !draftEnd && hoverDay ? toDayKey(hoverDay) : null;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <div
        data-slot="date-time-range-picker"
        className={cn(
          'relative inline-flex w-full max-w-full items-center sm:w-auto',
          className,
        )}
      >
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel ?? resolvedPlaceholder}
            aria-expanded={open}
            title={value ? triggerText : undefined}
            className={cn(
              'touch-target inline-flex h-9 w-full max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-transparent bg-[var(--control-bg)] px-3 text-left text-[0.8125rem] leading-5 transition-colors outline-none select-none hover:bg-[var(--control-bg-hover)] focus-visible:border-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:whitespace-nowrap',
              open && 'border-primary',
              value
                ? 'font-medium text-foreground'
                : 'font-normal text-muted-foreground',
              clearable && value && !disabled && 'pr-9',
            )}
          >
            <IconCalendar
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span
              className={cn(
                'truncate sm:overflow-visible sm:text-clip sm:whitespace-nowrap',
                value && 'tabular-nums',
              )}
            >
              {triggerText}
            </span>
          </button>
        </PopoverTrigger>

        {clearable && value && !disabled ? (
          <button
            type="button"
            aria-label={t('dateRange.clear')}
            onClick={(event) => {
              event.stopPropagation();
              onChange(null);
            }}
            className="absolute right-2 flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <IconX aria-hidden="true" className="size-3.5" />
          </button>
        ) : null}
      </div>

      <PopoverContent
        align={align}
        sideOffset={6}
        className="w-[min(calc(100vw-1.5rem),640px)] rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-[var(--overlay-shadow)]"
      >
        {/* Top Start / End Date & Time Header */}
        <div className="grid grid-cols-1 gap-3 border-b border-border px-4 py-3.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${instanceId}-start-time`}
              className="flex items-center gap-2 text-[0.8125rem] font-medium text-foreground"
            >
              <span>{t('dateRange.startTime')}</span>
              <span className="font-normal text-muted-foreground tabular-nums">
                {draftStart ? formatDateYmd(draftStart) : 'YYYY-MM-DD'}
              </span>
            </label>
            <TimePillInput
              id={`${instanceId}-start-time`}
              ariaLabel={t('dateRange.startTime')}
              value={startTime}
              fallback="00:00"
              onChange={setStartTime}
              hourLabel={t('dateRange.hour')}
              minuteLabel={t('dateRange.minute')}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${instanceId}-end-time`}
              className="flex items-center gap-2 text-[0.8125rem] font-medium text-foreground"
            >
              <span>{t('dateRange.endTime')}</span>
              <span className="font-normal text-muted-foreground tabular-nums">
                {draftEnd
                  ? formatDateYmd(draftEnd)
                  : draftStart
                    ? formatDateYmd(draftStart)
                    : 'YYYY-MM-DD'}
              </span>
            </label>
            <TimePillInput
              id={`${instanceId}-end-time`}
              ariaLabel={t('dateRange.endTime')}
              value={endTime}
              fallback="23:59"
              onChange={setEndTime}
              hourLabel={t('dateRange.hour')}
              minuteLabel={t('dateRange.minute')}
            />
          </div>
        </div>

        {/* Middle Dual Calendar + Right Preset Sidebar */}
        <div className="flex flex-col sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-col p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('dateRange.prevMonth')}
                onClick={() => setViewMonth((prev) => addMonths(prev, -1))}
                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <IconChevronLeft aria-hidden="true" className="size-4" />
              </Button>

              <div className="grid flex-1 grid-cols-1 text-center sm:grid-cols-2 sm:gap-5">
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {formatMonthTitle(viewMonth, locale)}
                </span>
                <span className="hidden text-sm font-semibold text-foreground tabular-nums sm:block">
                  {formatMonthTitle(rightMonth, locale)}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('dateRange.nextMonth')}
                onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
                className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <IconChevronRight aria-hidden="true" className="size-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <MonthCalendarGrid
                yearMonth={viewMonth}
                weekdays={weekdays}
                todayKey={todayKey}
                rangeStartKey={rangeStartKey}
                rangeEndKey={rangeEndKey}
                previewEndKey={previewEndKey}
                onSelectDay={handleSelectDay}
                onHoverDay={setHoverDay}
              />

              <div className="hidden sm:block">
                <MonthCalendarGrid
                  yearMonth={rightMonth}
                  weekdays={weekdays}
                  todayKey={todayKey}
                  rangeStartKey={rangeStartKey}
                  rangeEndKey={rangeEndKey}
                  previewEndKey={previewEndKey}
                  onSelectDay={handleSelectDay}
                  onHoverDay={setHoverDay}
                />
              </div>
            </div>
          </div>

          <aside
            aria-label={t('dateRange.presets')}
            className="flex shrink-0 flex-row flex-wrap gap-1 border-t border-border p-3 sm:w-32 sm:flex-col sm:flex-nowrap sm:border-t-0 sm:border-l"
          >
            {presets.map((preset) => {
              const isActive = activePreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => handleApplyPreset(preset.key)}
                  className={cn(
                    'flex h-8 cursor-pointer items-center rounded-lg px-2.5 text-left text-[0.8125rem] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? 'bg-[var(--selected-bg)] font-medium text-[var(--selected-foreground)]'
                      : 'text-foreground hover:bg-[var(--control-bg)]',
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </aside>
        </div>

        {/* Bottom Footer Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClear}
            className="h-8 rounded-lg px-3 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
          >
            {t('dateRange.clear')}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!draftStart}
            onClick={handleConfirm}
            className="h-8 rounded-lg px-4 text-[0.8125rem] font-medium"
          >
            {t('dateRange.confirm')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
