import { IconRotate } from '@tabler/icons-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useI18n } from '@/i18n';
import {
  DAYS_OPTIONS,
  DEFAULT_FILTERS,
  ENVIRONMENT_OPTIONS,
  REGION_OPTIONS,
  isEnvironmentId,
  isRegionId,
  isWindowDays,
} from '@/lib/filters';
import type { DashboardFilters, WorkspaceMetadata } from '@/types/dashboard';
import { FilterSelectField, type FilterSelectOption } from './FilterSelectField';

interface FilterToolbarProps {
  workspaces: WorkspaceMetadata[];
  activeWorkspace: WorkspaceMetadata;
  filters: DashboardFilters;
  onChange: (patch: Partial<DashboardFilters>) => void;
  onReset: () => void;
}

export function FilterToolbar({
  workspaces,
  activeWorkspace,
  filters,
  onChange,
  onReset,
}: FilterToolbarProps) {
  const { t } = useI18n();

  const workspaceOptions = useMemo<FilterSelectOption[]>(
    () =>
      (workspaces.length > 0 ? workspaces : [activeWorkspace]).map((item) => ({
        id: item.id,
        label: item.name,
      })),
    [workspaces, activeWorkspace],
  );

  const envOptions = useMemo<FilterSelectOption[]>(
    () =>
      ENVIRONMENT_OPTIONS.map((opt) => ({
        id: opt.id,
        label: t(`filters.env.${opt.id}.label`),
        description: t(`filters.env.${opt.id}.desc`),
        isWarning: opt.isSynthetic,
      })),
    [t],
  );

  const regionOptions = useMemo<FilterSelectOption[]>(
    () =>
      REGION_OPTIONS.map((opt) => ({
        id: opt.id,
        label: t(`filters.region.${opt.id}.label`),
      })),
    [t],
  );

  const daysOptions = useMemo<FilterSelectOption[]>(
    () =>
      DAYS_OPTIONS.map((opt) => ({
        id: String(opt.value),
        label: t('filters.days.label', { days: opt.value }),
      })),
    [t],
  );

  const defaultWorkspaceId = workspaces[0]?.id ?? DEFAULT_FILTERS.workspace;
  const hasNonDefaultFilters =
    filters.workspace !== defaultWorkspaceId ||
    filters.environment !== DEFAULT_FILTERS.environment ||
    filters.region !== DEFAULT_FILTERS.region ||
    filters.days !== DEFAULT_FILTERS.days;

  return (
    <Card
      role="toolbar"
      aria-label={t('filters.toolbarLabel')}
      className="glass-panel w-full min-w-0 rounded-2xl ring-0"
    >
      <CardContent className="min-w-0">
        <div className="grid w-full min-w-0 grid-flow-row grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end sm:gap-x-4 sm:gap-y-3 2xl:gap-x-6">
          <FilterSelectField
            className="col-span-2"
            label={t('filters.workspace')}
            placeholder={t('filters.selectWorkspace')}
            value={filters.workspace}
            options={workspaceOptions}
            onChange={(id) => onChange({ workspace: id })}
          />

          <FilterSelectField
            className="col-span-1"
            label={t('filters.environment')}
            placeholder={t('filters.selectEnvironment')}
            value={filters.environment}
            options={envOptions}
            tone={filters.environment === 'sandbox' ? 'warning' : 'default'}
            onChange={(id) => {
              if (isEnvironmentId(id)) onChange({ environment: id });
            }}
          />

          <FilterSelectField
            className="col-span-1"
            label={t('filters.region')}
            placeholder={t('filters.selectRegion')}
            value={filters.region}
            options={regionOptions}
            onChange={(id) => {
              if (isRegionId(id)) onChange({ region: id });
            }}
          />

          <FilterSelectField
            className="col-span-2 sm:col-span-1"
            label={t('filters.dateRange')}
            placeholder={t('filters.selectWindow')}
            value={String(filters.days)}
            options={daysOptions}
            tabular
            onChange={(id) => {
              const parsed = Number(id);
              if (isWindowDays(parsed)) onChange({ days: parsed });
            }}
          />

          {hasNonDefaultFilters ? (
            <div className="col-span-2 flex min-w-0 justify-end sm:ml-auto sm:w-auto">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onReset}
                className="control-pill touch-target h-9 w-full min-w-0 rounded-full border-0 text-xs font-medium text-foreground sm:w-auto sm:px-3.5"
              >
                <IconRotate aria-hidden="true" data-icon="inline-start" />
                <span className="truncate">{t('common.reset')}</span>
              </Button>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
