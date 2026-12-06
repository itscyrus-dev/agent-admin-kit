import {
  IconAlertCircle,
  IconBook,
  IconEdit,
  IconInbox,
  IconPlus,
  IconReload,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  createDictItemSchema,
  createDictTypeSchema,
  updateDictItemSchema,
  updateDictTypeSchema,
  type DictItem,
  type DictType,
  type EntityStatus,
} from '@shared/rbac';
import { AccessControl } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import {
  CrudModal,
  Popconfirm,
  StatusBadge,
  type StatusBadgeTone,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { dictsApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

const LOAD_ERROR_FALLBACK = '__LOAD_FAILED__';
const DICT_COLOR_OPTIONS: readonly StatusBadgeTone[] = [
  'default',
  'success',
  'warning',
  'danger',
  'accent',
];

interface DictTypeFormState {
  code: string;
  name: string;
  nameZh: string;
  status: EntityStatus;
  remark: string;
}

interface DictItemFormState {
  label: string;
  labelZh: string;
  value: string;
  color: StatusBadgeTone;
  order: string;
  status: EntityStatus;
  remark: string;
}

type DeleteTarget =
  { kind: 'type'; record: DictType } | { kind: 'item'; record: DictItem };

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function createEmptyTypeForm(): DictTypeFormState {
  return {
    code: '',
    name: '',
    nameZh: '',
    status: 'active',
    remark: '',
  };
}

function createEmptyItemForm(nextOrder = 1): DictItemFormState {
  return {
    label: '',
    labelZh: '',
    value: '',
    color: 'default',
    order: String(nextOrder),
    status: 'active',
    remark: '',
  };
}

export function SystemDictsPage() {
  const { locale, formatInt, t } = useI18n();
  const { showToast, updateToast } = useToast();
  const idPrefix = useId();
  const itemsCaptionId = `${idPrefix}-dict-items-caption`;

  const [typeSearch, setTypeSearch] = useState('');
  const [typesReloadToken, setTypesReloadToken] = useState(0);
  const [itemsReloadToken, setItemsReloadToken] = useState(0);

  const [dictTypes, setDictTypes] = useState<DictType[]>([]);
  const [typesLoadError, setTypesLoadError] = useState<string | null>(null);
  const [loadedTypesKey, setLoadedTypesKey] = useState('');

  const [selectedTypeCode, setSelectedTypeCode] = useState<string | null>(null);

  const [dictItems, setDictItems] = useState<DictItem[]>([]);
  const [itemsLoadError, setItemsLoadError] = useState<string | null>(null);
  const [loadedItemsKey, setLoadedItemsKey] = useState('');

  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<DictType | null>(null);
  const [typeForm, setTypeForm] = useState<DictTypeFormState>(createEmptyTypeForm);
  const [typeFormError, setTypeFormError] = useState<string | null>(null);
  const [typeSubmitting, setTypeSubmitting] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DictItem | null>(null);
  const [itemForm, setItemForm] = useState<DictItemFormState>(() =>
    createEmptyItemForm(),
  );
  const [itemFormError, setItemFormError] = useState<string | null>(null);
  const [itemSubmitting, setItemSubmitting] = useState(false);

  const typesQueryKey = String(typesReloadToken);
  const typesLoading = loadedTypesKey !== typesQueryKey;

  useEffect(() => {
    let cancelled = false;

    async function fetchTypes() {
      try {
        const list = await dictsApi.listTypes();
        if (cancelled) return;
        setDictTypes(list);
        setTypesLoadError(null);
      } catch (error) {
        if (cancelled) return;
        setTypesLoadError(
          error instanceof HttpApiError && error.message
            ? error.message
            : LOAD_ERROR_FALLBACK,
        );
      } finally {
        if (!cancelled) {
          setLoadedTypesKey(typesQueryKey);
        }
      }
    }

    void fetchTypes();
    return () => {
      cancelled = true;
    };
  }, [typesReloadToken, typesQueryKey]);

  const filteredTypes = useMemo(() => {
    const query = typeSearch.trim().toLowerCase();
    if (!query) return dictTypes;
    return dictTypes.filter(
      (item) =>
        item.code.toLowerCase().includes(query) ||
        item.name.toLowerCase().includes(query) ||
        item.nameZh.toLowerCase().includes(query) ||
        item.remark.toLowerCase().includes(query),
    );
  }, [dictTypes, typeSearch]);

  const activeType = useMemo(() => {
    if (selectedTypeCode) {
      const matched = dictTypes.find((item) => item.code === selectedTypeCode);
      if (matched) return matched;
    }
    return filteredTypes[0] ?? dictTypes[0] ?? null;
  }, [dictTypes, filteredTypes, selectedTypeCode]);

  const activeTypeCode = activeType?.code ?? null;
  const itemsQueryKey = activeTypeCode
    ? JSON.stringify([activeTypeCode, itemsReloadToken])
    : '';
  const itemsLoading = Boolean(activeTypeCode) && loadedItemsKey !== itemsQueryKey;

  useEffect(() => {
    if (!activeTypeCode) return;
    let cancelled = false;
    const code = activeTypeCode;

    async function fetchItems() {
      try {
        const list = await dictsApi.listItems(code);
        if (cancelled) return;
        setDictItems(list);
        setItemsLoadError(null);
      } catch (error) {
        if (cancelled) return;
        setItemsLoadError(
          error instanceof HttpApiError && error.message
            ? error.message
            : LOAD_ERROR_FALLBACK,
        );
      } finally {
        if (!cancelled) {
          setLoadedItemsKey(itemsQueryKey);
        }
      }
    }

    void fetchItems();
    return () => {
      cancelled = true;
    };
  }, [activeTypeCode, itemsReloadToken, itemsQueryKey]);

  const visibleItems = activeTypeCode ? dictItems : [];

  const openCreateTypeModal = () => {
    setEditingType(null);
    setTypeForm(createEmptyTypeForm());
    setTypeFormError(null);
    setTypeModalOpen(true);
  };

  const openEditTypeModal = (record: DictType) => {
    setEditingType(record);
    setTypeForm({
      code: record.code,
      name: record.name,
      nameZh: record.nameZh,
      status: record.status,
      remark: record.remark,
    });
    setTypeFormError(null);
    setTypeModalOpen(true);
  };

  const openCreateItemModal = () => {
    if (!activeType) return;
    setEditingItem(null);
    const nextOrder =
      visibleItems.reduce((max, item) => Math.max(max, item.order), 0) + 1;
    setItemForm(createEmptyItemForm(nextOrder));
    setItemFormError(null);
    setItemModalOpen(true);
  };

  const openEditItemModal = (record: DictItem) => {
    setEditingItem(record);
    setItemForm({
      label: record.label,
      labelZh: record.labelZh,
      value: record.value,
      color: record.color,
      order: String(record.order),
      status: record.status,
      remark: record.remark,
    });
    setItemFormError(null);
    setItemModalOpen(true);
  };

  const handleSubmitType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTypeFormError(null);

    if (editingType) {
      const parsed = updateDictTypeSchema.safeParse({
        name: typeForm.name.trim(),
        nameZh: typeForm.nameZh.trim(),
        status: typeForm.status,
        remark: typeForm.remark.trim(),
      });
      if (!parsed.success) {
        setTypeFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setTypeSubmitting(true);
      try {
        await dictsApi.updateType(editingType.id, parsed.data);
        setTypeModalOpen(false);
        setTypesReloadToken((n) => n + 1);
        showToast({ title: t('crud.updateSuccess'), variant: 'success' });
      } catch (error) {
        setTypeFormError(getApiErrorMessage(error, t('crud.loadFailed')));
      } finally {
        setTypeSubmitting(false);
      }
      return;
    }

    const parsed = createDictTypeSchema.safeParse({
      code: typeForm.code.trim(),
      name: typeForm.name.trim(),
      nameZh: typeForm.nameZh.trim(),
      status: typeForm.status,
      remark: typeForm.remark.trim(),
    });
    if (!parsed.success) {
      setTypeFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setTypeSubmitting(true);
    try {
      const created = await dictsApi.createType(parsed.data);
      setTypeModalOpen(false);
      setSelectedTypeCode(created.code);
      setTypesReloadToken((n) => n + 1);
      setItemsReloadToken((n) => n + 1);
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setTypeFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setTypeSubmitting(false);
    }
  };

  const handleSubmitItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeTypeCode) return;
    setItemFormError(null);

    const rawPayload = {
      label: itemForm.label.trim(),
      labelZh: itemForm.labelZh.trim(),
      value: itemForm.value.trim(),
      color: itemForm.color,
      order: Number(itemForm.order),
      status: itemForm.status,
      remark: itemForm.remark.trim(),
    };

    if (editingItem) {
      const parsed = updateDictItemSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setItemFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
        return;
      }

      setItemSubmitting(true);
      try {
        await dictsApi.updateItem(activeTypeCode, editingItem.id, parsed.data);
        setItemModalOpen(false);
        setItemsReloadToken((n) => n + 1);
        showToast({ title: t('crud.updateSuccess'), variant: 'success' });
      } catch (error) {
        setItemFormError(getApiErrorMessage(error, t('crud.loadFailed')));
      } finally {
        setItemSubmitting(false);
      }
      return;
    }

    const parsed = createDictItemSchema.safeParse(rawPayload);
    if (!parsed.success) {
      setItemFormError(parsed.error.issues[0]?.message ?? t('crud.loadFailed'));
      return;
    }

    setItemSubmitting(true);
    try {
      await dictsApi.createItem(activeTypeCode, parsed.data);
      setItemModalOpen(false);
      setItemsReloadToken((n) => n + 1);
      setTypesReloadToken((n) => n + 1);
      showToast({ title: t('crud.createSuccess'), variant: 'success' });
    } catch (error) {
      setItemFormError(getApiErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setItemSubmitting(false);
    }
  };

  const handleDeleteTarget = async (target: DeleteTarget) => {
    const label =
      target.kind === 'type'
        ? locale === 'zh-CN'
          ? target.record.nameZh || target.record.name
          : target.record.name
        : locale === 'zh-CN'
          ? target.record.labelZh || target.record.label
          : target.record.label;

    const toastId = showToast({
      variant: 'loading',
      placement: 'top-center',
      title: t('crud.deleting', { name: label }),
    });

    try {
      if (target.kind === 'type') {
        await dictsApi.removeType(target.record.id);
        if (selectedTypeCode === target.record.code) {
          setSelectedTypeCode(null);
        }
        setTypesReloadToken((n) => n + 1);
        setItemsReloadToken((n) => n + 1);
      } else {
        await dictsApi.removeItem(target.record.typeCode, target.record.id);
        setItemsReloadToken((n) => n + 1);
        setTypesReloadToken((n) => n + 1);
      }
      updateToast(toastId, {
        variant: 'success',
        title: t('crud.deleteSuccess'),
      });
    } catch (error) {
      updateToast(toastId, {
        variant: 'error',
        title: t('crud.actionFailed', {
          message: getApiErrorMessage(error, t('crud.loadFailed')),
        }),
      });
    }
  };

  const resolvedTypesError =
    typesLoadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : typesLoadError;
  const resolvedItemsError =
    itemsLoadError === LOAD_ERROR_FALLBACK ? t('crud.loadFailed') : itemsLoadError;

  const activeTypeTitle = activeType
    ? locale === 'zh-CN'
      ? activeType.nameZh || activeType.name
      : activeType.name
    : '';

  return (
    <div className="flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1">
      <div className="grid min-w-0 grid-cols-1 gap-3 md:min-h-0 md:flex-1 md:grid-cols-[290px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="glass-panel flex min-w-0 flex-col gap-3 rounded-2xl py-4 ring-0 md:min-h-0 md:overflow-hidden">
          <CardHeader className="shrink-0 pb-0">
            <div className="flex items-center gap-2">
              <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
                {t('sysDicts.typesTitle')}
              </CardTitle>
              <Badge
                variant="secondary"
                className="border-0 bg-secondary text-[11px] font-medium text-secondary-foreground tabular-nums"
              >
                {formatInt(dictTypes.length)}
              </Badge>
            </div>
            <CardAction>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  disabled={typesLoading}
                  aria-label={t('crud.refresh')}
                  title={t('crud.refresh')}
                  onClick={() => setTypesReloadToken((n) => n + 1)}
                  className="touch-target size-8 rounded-full border-0 bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]"
                >
                  <IconReload
                    aria-hidden="true"
                    className={cn('size-3.5', typesLoading && 'animate-spin')}
                  />
                </Button>
                <AccessControl code="system:dict:create">
                  <Button
                    type="button"
                    size="sm"
                    onClick={openCreateTypeModal}
                    className="touch-target h-8 rounded-full px-3 text-xs font-medium"
                  >
                    <IconPlus aria-hidden="true" data-icon="inline-start" />
                    <span>{t('crud.create')}</span>
                  </Button>
                </AccessControl>
              </div>
            </CardAction>
          </CardHeader>

          <CardContent className="flex min-w-0 flex-col gap-3 pt-0 md:min-h-0 md:flex-1">
            <div className="relative min-w-0 shrink-0">
              <IconSearch
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={typeSearch}
                onChange={(event) => setTypeSearch(event.target.value)}
                placeholder={t('crud.search')}
                aria-label={t('sysDicts.typesTitle')}
                className="h-9 rounded-xl bg-[var(--control-bg)] pr-8 pl-8 text-[13px] shadow-none [&::-webkit-search-cancel-button]:hidden"
              />
              {typeSearch ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('users.clearSearch')}
                  onClick={() => setTypeSearch('')}
                  className="absolute top-1/2 right-1.5 size-5 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground"
                >
                  <IconX aria-hidden="true" />
                </Button>
              ) : null}
            </div>

            {resolvedTypesError ? (
              <Alert variant="destructive" className="rounded-xl">
                <IconAlertCircle aria-hidden="true" />
                <AlertDescription className="text-xs">
                  {resolvedTypesError}
                </AlertDescription>
              </Alert>
            ) : null}

            {typesLoading && dictTypes.length === 0 ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : filteredTypes.length === 0 ? (
              <Empty className="border border-dashed border-border bg-muted/40 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <IconBook aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle className="text-sm">{t('crud.noData')}</EmptyTitle>
                  <EmptyDescription className="text-xs">
                    {t('crud.noDataDesc')}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul
                aria-label={t('sysDicts.typesTitle')}
                className="m-0 flex list-none flex-col gap-1.5 overflow-y-auto p-0 pr-0.5 md:min-h-0 md:flex-1"
              >
                {filteredTypes.map((dictType) => {
                  const isSelected = dictType.code === activeTypeCode;
                  const title =
                    locale === 'zh-CN'
                      ? dictType.nameZh || dictType.name
                      : dictType.name;
                  return (
                    <li
                      key={dictType.id}
                      className={cn(
                        'group flex items-start gap-1.5 rounded-xl border p-2 transition-colors',
                        isSelected
                          ? 'border-primary/35 bg-[var(--selected-bg)]'
                          : 'border-border/60 bg-card hover:bg-muted/55',
                      )}
                    >
                      <button
                        type="button"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => setSelectedTypeCode(dictType.code)}
                        className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'truncate text-xs font-semibold',
                              isSelected
                                ? 'text-[var(--selected-foreground)]'
                                : 'text-foreground',
                            )}
                          >
                            {title}
                          </span>
                          <StatusBadge
                            status={dictType.status}
                            label={
                              dictType.status === 'active'
                                ? t('crud.statusActive')
                                : t('crud.statusDisabled')
                            }
                            className="h-4 px-1.5 text-[10px]"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                            {dictType.code}
                          </code>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {t('sysDicts.itemCount', {
                              count: formatInt(dictType.itemCount),
                            })}
                          </span>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
                        <AccessControl code="system:dict:update">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`${t('crud.edit')} ${title}`}
                            onClick={() => openEditTypeModal(dictType)}
                            className="rounded-md text-muted-foreground hover:text-foreground"
                          >
                            <IconEdit aria-hidden="true" />
                          </Button>
                        </AccessControl>

                        <AccessControl code="system:dict:delete">
                          <Popconfirm
                            title={t('crud.confirmDelete')}
                            description={t('crud.deletePrompt', { name: title })}
                            confirmLabel={t('crud.confirmAction')}
                            cancelLabel={t('common.cancel')}
                            variant="destructive"
                            onConfirm={() =>
                              handleDeleteTarget({ kind: 'type', record: dictType })
                            }
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`${t('crud.delete')} ${title}`}
                              className="rounded-md text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                            >
                              <IconTrash aria-hidden="true" />
                            </Button>
                          </Popconfirm>
                        </AccessControl>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="glass-panel flex min-w-0 flex-col gap-3 rounded-2xl py-4 ring-0 md:min-h-0 md:overflow-hidden">
          {!activeType ? (
            <CardContent className="flex min-h-72 flex-1 items-center justify-center">
              <Empty className="border-0 py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <IconBook aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{t('sysDicts.itemsTitle')}</EmptyTitle>
                  <EmptyDescription>{t('sysDicts.selectTypePrompt')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </CardContent>
          ) : (
            <>
              <CardHeader className="shrink-0 pb-0">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-sm font-semibold tracking-tight sm:text-[15px]">
                      {activeTypeTitle}
                    </CardTitle>
                    <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                      {activeType.code}
                    </code>
                    <StatusBadge
                      status={activeType.status}
                      label={
                        activeType.status === 'active'
                          ? t('crud.statusActive')
                          : t('crud.statusDisabled')
                      }
                    />
                  </div>
                  <CardDescription className="text-xs text-muted-foreground">
                    {activeType.remark ||
                      `${t('sysDicts.itemsTitle')} · ${t('sysDicts.itemCount', {
                        count: formatInt(visibleItems.length),
                      })}`}
                  </CardDescription>
                </div>

                <CardAction>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      disabled={itemsLoading}
                      aria-label={t('crud.refresh')}
                      onClick={() => setItemsReloadToken((n) => n + 1)}
                      className="touch-target rounded-full border-0 bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]"
                    >
                      <IconReload
                        aria-hidden="true"
                        className={cn('size-3.5', itemsLoading && 'animate-spin')}
                      />
                    </Button>

                    <AccessControl code="system:dict:create">
                      <Button
                        type="button"
                        size="sm"
                        onClick={openCreateItemModal}
                        className="touch-target h-8 rounded-full px-3.5 text-xs font-medium"
                      >
                        <IconPlus aria-hidden="true" data-icon="inline-start" />
                        <span>{t('sysDicts.createItemTitle')}</span>
                      </Button>
                    </AccessControl>
                  </div>
                </CardAction>
              </CardHeader>

              <CardContent className="flex min-w-0 flex-col gap-3 pt-0 md:min-h-0 md:flex-1">
                {resolvedItemsError ? (
                  <Alert variant="destructive" className="shrink-0 rounded-xl">
                    <IconAlertCircle aria-hidden="true" />
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>{resolvedItemsError}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setItemsReloadToken((n) => n + 1)}
                      >
                        {t('common.retry')}
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : null}

                {!itemsLoading && visibleItems.length === 0 ? (
                  <Empty className="rounded-xl border border-dashed border-border bg-muted/40 py-10 md:min-h-0 md:flex-1 md:justify-center">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <IconInbox aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>{t('crud.noData')}</EmptyTitle>
                      <EmptyDescription>{t('crud.noDataDesc')}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby={itemsCaptionId}
                    aria-busy={itemsLoading || undefined}
                    className="overflow-x-auto rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring md:min-h-0 md:flex-1 md:overflow-auto"
                  >
                    <Table disableContainer className="min-w-[660px]">
                      <caption id={itemsCaptionId} className="visually-hidden">
                        {`${activeTypeTitle} — ${t('sysDicts.itemsTitle')}`}
                      </caption>
                      <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0">
                        <TableRow className="hover:bg-transparent">
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysDicts.col.label')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysDicts.col.value')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('sysDicts.col.color')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                          >
                            {t('sysDicts.col.order')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-xs font-medium text-muted-foreground"
                          >
                            {t('crud.status')}
                          </TableHead>
                          <TableHead
                            scope="col"
                            className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                          >
                            {t('crud.actions')}
                          </TableHead>
                        </TableRow>
                      </TableHeader>

                      <TableBody
                        className={cn(
                          itemsLoading &&
                            visibleItems.length > 0 &&
                            'opacity-55 transition-opacity',
                        )}
                      >
                        {itemsLoading && visibleItems.length === 0
                          ? Array.from({ length: 4 }, (_, index) => (
                              <TableRow key={`skeleton-${index}`}>
                                {Array.from({ length: 6 }, (__, cellIdx) => (
                                  <TableCell key={cellIdx} className="px-3 py-3">
                                    <Skeleton className="h-4 w-20" />
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))
                          : visibleItems.map((item) => {
                              const primaryLabel =
                                locale === 'zh-CN'
                                  ? item.labelZh || item.label
                                  : item.label;
                              const secondaryLabel =
                                locale === 'zh-CN' ? item.label : item.labelZh;

                              return (
                                <TableRow key={item.id} className="text-[13px]">
                                  <th
                                    scope="row"
                                    className="px-3 py-2.5 text-left font-normal"
                                  >
                                    <div className="flex flex-col">
                                      <span className="font-semibold text-foreground">
                                        {primaryLabel}
                                      </span>
                                      {secondaryLabel &&
                                      secondaryLabel !== primaryLabel ? (
                                        <span className="text-[11px] text-muted-foreground">
                                          {secondaryLabel}
                                        </span>
                                      ) : null}
                                    </div>
                                  </th>

                                  <TableCell className="px-3 py-2.5">
                                    <code className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                                      {item.value}
                                    </code>
                                  </TableCell>

                                  <TableCell className="px-3 py-2.5">
                                    <StatusBadge
                                      tone={item.color}
                                      label={t(`sysDicts.color.${item.color}`)}
                                    />
                                  </TableCell>

                                  <TableCell className="px-3 py-2.5 text-right text-xs text-muted-foreground tabular-nums">
                                    {formatInt(item.order)}
                                  </TableCell>

                                  <TableCell className="px-3 py-2.5">
                                    <StatusBadge
                                      status={item.status}
                                      label={
                                        item.status === 'active'
                                          ? t('crud.statusActive')
                                          : t('crud.statusDisabled')
                                      }
                                    />
                                  </TableCell>

                                  <TableCell className="px-3 py-2.5 text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      <AccessControl code="system:dict:update">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-sm"
                                          aria-label={`${t('crud.edit')} ${primaryLabel}`}
                                          onClick={() => openEditItemModal(item)}
                                          className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                                        >
                                          <IconEdit
                                            aria-hidden="true"
                                            className="size-4"
                                          />
                                        </Button>
                                      </AccessControl>

                                      <AccessControl code="system:dict:delete">
                                        <Popconfirm
                                          title={t('crud.confirmDelete')}
                                          description={t('crud.deletePrompt', {
                                            name: primaryLabel,
                                          })}
                                          confirmLabel={t('crud.confirmAction')}
                                          cancelLabel={t('common.cancel')}
                                          variant="destructive"
                                          onConfirm={() =>
                                            handleDeleteTarget({
                                              kind: 'item',
                                              record: item,
                                            })
                                          }
                                        >
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={`${t('crud.delete')} ${primaryLabel}`}
                                            className="touch-target rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                                          >
                                            <IconTrash
                                              aria-hidden="true"
                                              className="size-4"
                                            />
                                          </Button>
                                        </Popconfirm>
                                      </AccessControl>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>

      <CrudModal
        open={typeModalOpen}
        onOpenChange={(open) => {
          setTypeModalOpen(open);
          if (!open) setTypeFormError(null);
        }}
        title={
          editingType ? t('sysDicts.editTypeTitle') : t('sysDicts.createTypeTitle')
        }
        submitLabel={typeSubmitting ? t('crud.saving') : t('crud.save')}
        cancelLabel={t('common.cancel')}
        submitting={typeSubmitting}
        onSubmit={handleSubmitType}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {typeFormError ? (
            <Alert variant="destructive" className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs">{typeFormError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-type-code`} className="text-xs">
                {t('sysDicts.field.code')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-type-code`}
                name="code"
                value={typeForm.code}
                disabled={Boolean(editingType)}
                required
                minLength={2}
                maxLength={50}
                placeholder="user_status"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) => {
                  setTypeFormError(null);
                  setTypeForm((prev) => ({ ...prev, code: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-type-status`} className="text-xs">
                {t('crud.status')}
              </Label>
              <Select
                value={typeForm.status}
                onValueChange={(value) =>
                  setTypeForm((prev) => ({ ...prev, status: value as EntityStatus }))
                }
              >
                <SelectTrigger
                  id={`${idPrefix}-type-status`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    <SelectItem value="active" className="text-xs">
                      {t('crud.statusActive')}
                    </SelectItem>
                    <SelectItem value="disabled" className="text-xs">
                      {t('crud.statusDisabled')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-type-name`} className="text-xs">
                {t('sysDicts.field.name')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-type-name`}
                name="name"
                value={typeForm.name}
                required
                maxLength={60}
                onChange={(event) => {
                  setTypeFormError(null);
                  setTypeForm((prev) => ({ ...prev, name: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-type-nameZh`} className="text-xs">
                {t('sysDicts.field.nameZh')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-type-nameZh`}
                name="nameZh"
                value={typeForm.nameZh}
                required
                maxLength={60}
                onChange={(event) => {
                  setTypeFormError(null);
                  setTypeForm((prev) => ({ ...prev, nameZh: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-type-remark`} className="text-xs">
              {t('crud.remark')}
            </Label>
            <Textarea
              id={`${idPrefix}-type-remark`}
              name="remark"
              rows={2}
              maxLength={240}
              value={typeForm.remark}
              placeholder={t('crud.remarkPlaceholder')}
              onChange={(event) =>
                setTypeForm((prev) => ({ ...prev, remark: event.target.value }))
              }
            />
          </div>
        </div>
      </CrudModal>

      <CrudModal
        open={itemModalOpen}
        onOpenChange={(open) => {
          setItemModalOpen(open);
          if (!open) setItemFormError(null);
        }}
        title={
          editingItem ? t('sysDicts.editItemTitle') : t('sysDicts.createItemTitle')
        }
        description={activeType ? `${activeTypeTitle} (${activeType.code})` : undefined}
        submitLabel={itemSubmitting ? t('crud.saving') : t('crud.save')}
        cancelLabel={t('common.cancel')}
        submitting={itemSubmitting}
        onSubmit={handleSubmitItem}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {itemFormError ? (
            <Alert variant="destructive" className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs">{itemFormError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-label`} className="text-xs">
                {t('sysDicts.field.label')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-item-label`}
                name="label"
                value={itemForm.label}
                required
                maxLength={60}
                onChange={(event) => {
                  setItemFormError(null);
                  setItemForm((prev) => ({ ...prev, label: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-labelZh`} className="text-xs">
                {t('sysDicts.field.labelZh')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-item-labelZh`}
                name="labelZh"
                value={itemForm.labelZh}
                required
                maxLength={60}
                onChange={(event) => {
                  setItemFormError(null);
                  setItemForm((prev) => ({ ...prev, labelZh: event.target.value }));
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-value`} className="text-xs">
                {t('sysDicts.field.value')}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id={`${idPrefix}-item-value`}
                name="value"
                value={itemForm.value}
                required
                maxLength={60}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                onChange={(event) => {
                  setItemFormError(null);
                  setItemForm((prev) => ({ ...prev, value: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-color`} className="text-xs">
                {t('sysDicts.field.color')}
              </Label>
              <Select
                value={itemForm.color}
                onValueChange={(value) =>
                  setItemForm((prev) => ({
                    ...prev,
                    color: value as StatusBadgeTone,
                  }))
                }
              >
                <SelectTrigger
                  id={`${idPrefix}-item-color`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    {DICT_COLOR_OPTIONS.map((tone) => (
                      <SelectItem key={tone} value={tone} className="text-xs">
                        <StatusBadge tone={tone} label={t(`sysDicts.color.${tone}`)} />
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-order`} className="text-xs">
                {t('crud.order')}
              </Label>
              <Input
                id={`${idPrefix}-item-order`}
                name="order"
                type="number"
                inputMode="numeric"
                min={0}
                max={999}
                value={itemForm.order}
                className="tabular-nums"
                onChange={(event) => {
                  setItemFormError(null);
                  setItemForm((prev) => ({ ...prev, order: event.target.value }));
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-item-status`} className="text-xs">
                {t('crud.status')}
              </Label>
              <Select
                value={itemForm.status}
                onValueChange={(value) =>
                  setItemForm((prev) => ({ ...prev, status: value as EntityStatus }))
                }
              >
                <SelectTrigger
                  id={`${idPrefix}-item-status`}
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    <SelectItem value="active" className="text-xs">
                      {t('crud.statusActive')}
                    </SelectItem>
                    <SelectItem value="disabled" className="text-xs">
                      {t('crud.statusDisabled')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-item-remark`} className="text-xs">
              {t('crud.remark')}
            </Label>
            <Textarea
              id={`${idPrefix}-item-remark`}
              name="remark"
              rows={2}
              maxLength={240}
              value={itemForm.remark}
              placeholder={t('crud.remarkPlaceholder')}
              onChange={(event) =>
                setItemForm((prev) => ({ ...prev, remark: event.target.value }))
              }
            />
          </div>
        </div>
      </CrudModal>
    </div>
  );
}
