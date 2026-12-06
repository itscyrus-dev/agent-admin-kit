import { useId, type ReactNode } from 'react';
import { PasswordInput } from '@/components/common/PasswordInput';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export type SchemaFormFieldType =
  | 'text'
  | 'email'
  | 'url'
  | 'password'
  | 'number'
  | 'date'
  | 'textarea'
  | 'select'
  | 'switch'
  | 'checkbox'
  | 'radio'
  | 'custom';

export interface SchemaFormOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SchemaFormField<TValues extends Record<string, unknown>> {
  name: Extract<keyof TValues, string>;
  label: string;
  type: SchemaFormFieldType;
  placeholder?: string;
  description?: string;
  required?: boolean;
  disabled?: boolean | ((values: TValues) => boolean);
  hidden?: boolean | ((values: TValues) => boolean);
  colSpan?: 1 | 2;
  options?: readonly SchemaFormOption[];
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
  autoComplete?: string;
  /** Render custom control when type === 'custom'. */
  render?: (context: {
    id: string;
    value: TValues[Extract<keyof TValues, string>];
    values: TValues;
    error?: string;
    disabled: boolean;
    onChange: (nextValue: unknown) => void;
  }) => ReactNode;
}

export interface SchemaFormProps<TValues extends Record<string, unknown>> {
  fields: readonly SchemaFormField<TValues>[];
  values: TValues;
  onChange: <K extends Extract<keyof TValues, string>>(
    name: K,
    value: TValues[K],
  ) => void;
  errors?: Partial<Record<Extract<keyof TValues, string>, string>>;
  columns?: 1 | 2;
  disabled?: boolean;
  className?: string;
}

export function SchemaForm<TValues extends Record<string, unknown>>({
  fields,
  values,
  onChange,
  errors,
  columns = 1,
  disabled = false,
  className,
}: SchemaFormProps<TValues>) {
  const formId = useId();

  const visibleFields = fields.filter((field) =>
    typeof field.hidden === 'function' ? !field.hidden(values) : !field.hidden,
  );

  return (
    <FieldGroup
      data-slot="schema-form"
      className={cn(
        columns === 2
          ? 'grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2'
          : 'flex flex-col gap-4',
        className,
      )}
    >
      {visibleFields.map((field) => {
        const inputId = `${formId}-${field.name}`;
        const rawValue = values[field.name];
        const fieldError = errors?.[field.name];
        const isDisabled =
          disabled ||
          (typeof field.disabled === 'function'
            ? field.disabled(values)
            : Boolean(field.disabled));

        const setFieldValue = (next: unknown) => {
          onChange(field.name, next as TValues[typeof field.name]);
        };

        const spanClass =
          columns === 2 && field.colSpan === 2 ? 'sm:col-span-2' : undefined;

        if (field.type === 'switch' || field.type === 'checkbox') {
          const checked = Boolean(rawValue);
          return (
            <Field
              key={field.name}
              data-invalid={Boolean(fieldError) || undefined}
              data-disabled={isDisabled || undefined}
              className={cn('gap-1.5', spanClass)}
            >
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-2.5">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <FieldLabel
                    htmlFor={inputId}
                    className="cursor-pointer text-sm font-medium text-foreground"
                  >
                    {field.label}
                    {field.required ? (
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    ) : null}
                  </FieldLabel>
                  {field.description ? (
                    <FieldDescription className="text-xs">
                      {field.description}
                    </FieldDescription>
                  ) : null}
                </div>

                {field.type === 'switch' ? (
                  <Switch
                    id={inputId}
                    checked={checked}
                    disabled={isDisabled}
                    aria-invalid={Boolean(fieldError) || undefined}
                    onCheckedChange={(next) => setFieldValue(Boolean(next))}
                  />
                ) : (
                  <Checkbox
                    id={inputId}
                    checked={checked}
                    disabled={isDisabled}
                    aria-invalid={Boolean(fieldError) || undefined}
                    onCheckedChange={(next) => setFieldValue(next === true)}
                  />
                )}
              </div>
              {fieldError ? <FieldError>{fieldError}</FieldError> : null}
            </Field>
          );
        }

        const stringValue =
          rawValue === null || rawValue === undefined ? '' : String(rawValue);

        return (
          <Field
            key={field.name}
            data-invalid={Boolean(fieldError) || undefined}
            data-disabled={isDisabled || undefined}
            className={cn('gap-1.5', spanClass)}
          >
            <FieldLabel htmlFor={inputId}>
              {field.label}
              {field.required ? (
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              ) : null}
            </FieldLabel>

            {field.type === 'custom' && field.render ? (
              field.render({
                id: inputId,
                value: rawValue,
                values,
                error: fieldError,
                disabled: isDisabled,
                onChange: setFieldValue,
              })
            ) : field.type === 'password' ? (
              <PasswordInput
                id={inputId}
                value={stringValue}
                placeholder={field.placeholder}
                disabled={isDisabled}
                autoComplete={field.autoComplete}
                aria-invalid={Boolean(fieldError) || undefined}
                onChange={(event) => setFieldValue(event.target.value)}
              />
            ) : field.type === 'textarea' ? (
              <Textarea
                id={inputId}
                rows={field.rows ?? 3}
                value={stringValue}
                placeholder={field.placeholder}
                disabled={isDisabled}
                aria-invalid={Boolean(fieldError) || undefined}
                onChange={(event) => setFieldValue(event.target.value)}
              />
            ) : field.type === 'select' ? (
              <Select
                value={stringValue}
                disabled={isDisabled}
                onValueChange={(next) => setFieldValue(next)}
              >
                <SelectTrigger
                  id={inputId}
                  aria-invalid={Boolean(fieldError) || undefined}
                  className="h-9 w-full rounded-xl"
                >
                  <SelectValue placeholder={field.placeholder} />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    {(field.options ?? []).map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        disabled={option.disabled}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : field.type === 'radio' ? (
              <RadioGroup
                id={inputId}
                value={stringValue}
                disabled={isDisabled}
                aria-invalid={Boolean(fieldError) || undefined}
                onValueChange={(next) => setFieldValue(next)}
                className="flex flex-wrap items-center gap-4 pt-1"
              >
                {(field.options ?? []).map((option) => {
                  const optionId = `${inputId}-${option.value}`;
                  return (
                    <label
                      key={option.value}
                      htmlFor={optionId}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-2 text-sm text-foreground',
                        (isDisabled || option.disabled) &&
                          'cursor-not-allowed opacity-50',
                      )}
                    >
                      <RadioGroupItem
                        id={optionId}
                        value={option.value}
                        disabled={isDisabled || option.disabled}
                      />
                      <span>{option.label}</span>
                    </label>
                  );
                })}
              </RadioGroup>
            ) : (
              <Input
                id={inputId}
                type={field.type}
                value={stringValue}
                placeholder={field.placeholder}
                disabled={isDisabled}
                min={field.min}
                max={field.max}
                step={field.step}
                autoComplete={field.autoComplete}
                aria-invalid={Boolean(fieldError) || undefined}
                onChange={(event) => {
                  if (field.type === 'number') {
                    const nextRaw = event.target.value;
                    setFieldValue(nextRaw === '' ? '' : Number(nextRaw));
                  } else {
                    setFieldValue(event.target.value);
                  }
                }}
                className="h-9 rounded-xl"
              />
            )}

            {field.description ? (
              <FieldDescription className="text-xs">
                {field.description}
              </FieldDescription>
            ) : null}
            {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          </Field>
        );
      })}
    </FieldGroup>
  );
}
