import type {
  ConcreteRegionId,
  DashboardFilters,
  DashboardView,
  EnvironmentId,
  RegionId,
  WindowDays,
  WorkspaceMetadata,
} from '@/types/dashboard';
import { DEFAULT_VIEW, isDashboardView } from './navigation';

export interface EnvironmentOption {
  id: EnvironmentId;
  label: string;
  shortLabel: string;
  description: string;
  isSynthetic: boolean;
}

export interface RegionOption {
  id: RegionId;
  label: string;
  shortLabel: string;
}

export interface DaysOption {
  value: WindowDays;
  label: string;
  shortLabel: string;
}

export const WORKSPACE_CATALOG: readonly WorkspaceMetadata[] = [
  {
    id: 'acme-cloud',
    name: 'Acme Cloud',
    domain: 'acme.dev',
    planTier: 'Enterprise',
    description: 'Core B2B SaaS platform and infrastructure workspace',
  },
  {
    id: 'nova-commerce',
    name: 'Nova Commerce',
    domain: 'novacommerce.io',
    planTier: 'Pro',
    description: 'Headless storefront and subscription checkout engine',
  },
  {
    id: 'pulse-ai',
    name: 'Pulse AI',
    domain: 'pulseapi.dev',
    planTier: 'Enterprise',
    description: 'Developer inference gateway and usage-based billing API',
  },
] as const;

export const DEFAULT_WORKSPACE: WorkspaceMetadata = WORKSPACE_CATALOG[0]!;

export const ENVIRONMENT_OPTIONS: readonly EnvironmentOption[] = [
  {
    id: 'production',
    label: 'Production',
    shortLabel: 'Prod',
    description: 'Live customer traffic and revenue telemetry',
    isSynthetic: false,
  },
  {
    id: 'staging',
    label: 'Staging',
    shortLabel: 'Staging',
    description: 'Pre-release verification and internal QA data',
    isSynthetic: false,
  },
  {
    id: 'sandbox',
    label: 'Sandbox',
    shortLabel: 'Sandbox',
    description: 'Synthetic demo records isolated from live metrics',
    isSynthetic: true,
  },
] as const;

export const REGION_OPTIONS: readonly RegionOption[] = [
  { id: 'all', label: 'All Regions', shortLabel: 'Global' },
  { id: 'na', label: 'North America', shortLabel: 'NA' },
  { id: 'eu', label: 'Europe', shortLabel: 'EU' },
  { id: 'apac', label: 'Asia-Pacific', shortLabel: 'APAC' },
] as const;

export const DAYS_OPTIONS: readonly DaysOption[] = [
  { value: 7, label: 'Last 7 days', shortLabel: '7d' },
  { value: 14, label: 'Last 14 days', shortLabel: '14d' },
  { value: 30, label: 'Last 30 days', shortLabel: '30d' },
  { value: 90, label: 'Last 90 days', shortLabel: '90d' },
] as const;

export const DEFAULT_FILTERS: DashboardFilters = {
  workspace: DEFAULT_WORKSPACE.id,
  environment: 'production',
  region: 'all',
  days: 30,
};

const VALID_ENVIRONMENTS = new Set<string>(ENVIRONMENT_OPTIONS.map((o) => o.id));
const VALID_REGIONS = new Set<string>(REGION_OPTIONS.map((o) => o.id));
const VALID_DAYS = new Set<number>(DAYS_OPTIONS.map((o) => o.value));
const ALLOWED_PARAM_KEYS = new Set([
  'view',
  'workspace',
  'environment',
  'region',
  'days',
  'auth',
]);

export interface ParsedUrlState {
  view: DashboardView;
  filters: DashboardFilters;
  wasNormalized: boolean;
}

export function isEnvironmentId(
  value: string | null | undefined,
): value is EnvironmentId {
  return typeof value === 'string' && VALID_ENVIRONMENTS.has(value);
}

export function isRegionId(value: string | null | undefined): value is RegionId {
  return typeof value === 'string' && VALID_REGIONS.has(value);
}

export function isWindowDays(value: number): value is WindowDays {
  return VALID_DAYS.has(value);
}

function sanitizeIdentifierParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 80) return null;
  return trimmed;
}

export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search);
  let wasNormalized = false;

  for (const key of params.keys()) {
    if (!ALLOWED_PARAM_KEYS.has(key)) {
      wasNormalized = true;
    }
  }

  const rawView = params.get('view');
  let view: DashboardView = DEFAULT_VIEW;
  if (rawView !== null) {
    if (isDashboardView(rawView)) {
      view = rawView;
    } else {
      wasNormalized = true;
    }
  }

  const rawWorkspace = params.get('workspace');
  const cleanWorkspace = sanitizeIdentifierParam(rawWorkspace);
  const workspace = cleanWorkspace ?? DEFAULT_FILTERS.workspace;
  if (rawWorkspace !== null && cleanWorkspace === null) {
    wasNormalized = true;
  }

  const rawEnv = params.get('environment');
  let environment: EnvironmentId = DEFAULT_FILTERS.environment;
  if (rawEnv !== null) {
    if (isEnvironmentId(rawEnv)) {
      environment = rawEnv;
    } else {
      wasNormalized = true;
    }
  }

  const rawRegion = params.get('region');
  let region: RegionId = DEFAULT_FILTERS.region;
  if (rawRegion !== null) {
    if (isRegionId(rawRegion)) {
      region = rawRegion;
    } else {
      wasNormalized = true;
    }
  }

  const rawDays = params.get('days');
  let days: WindowDays = DEFAULT_FILTERS.days;
  if (rawDays !== null) {
    const parsed = Number(rawDays);
    if (Number.isInteger(parsed) && isWindowDays(parsed)) {
      days = parsed;
    } else {
      wasNormalized = true;
    }
  }

  return {
    view,
    filters: { workspace, environment, region, days },
    wasNormalized,
  };
}

/** Query string for API requests (strictly the 4 filter dimensions, excluding view). */
export function serializeFiltersToSearch(filters: DashboardFilters): string {
  const params = new URLSearchParams();
  params.set('workspace', filters.workspace);
  params.set('environment', filters.environment);
  params.set('region', filters.region);
  params.set('days', String(filters.days));
  return `?${params.toString()}`;
}

/** Query string for browser address bar (records active view and all filter dimensions). */
export function serializeUrlState(
  view: DashboardView,
  filters: DashboardFilters,
): string {
  const params = new URLSearchParams();
  params.set('view', view);
  params.set('workspace', filters.workspace);
  params.set('environment', filters.environment);
  params.set('region', filters.region);
  params.set('days', String(filters.days));
  return `?${params.toString()}`;
}

export function filtersEqual(a: DashboardFilters, b: DashboardFilters): boolean {
  return (
    a.workspace === b.workspace &&
    a.environment === b.environment &&
    a.region === b.region &&
    a.days === b.days
  );
}

export function getFilterKey(filters: DashboardFilters): string {
  return `${filters.workspace}|${filters.environment}|${filters.region}|${filters.days}`;
}

export function getEnvironmentOption(env: string): EnvironmentOption {
  const found = ENVIRONMENT_OPTIONS.find((item) => item.id === env);
  if (found) return found;
  return ENVIRONMENT_OPTIONS[0]!;
}

export function getRegionOption(region: string): RegionOption {
  const found = REGION_OPTIONS.find((item) => item.id === region);
  if (found) return found;
  return REGION_OPTIONS[0]!;
}

export function getRegionLabel(region: ConcreteRegionId): string {
  return getRegionOption(region).label;
}

export function getDaysLabel(days: number): string {
  const found = DAYS_OPTIONS.find((item) => item.value === days);
  return found ? found.label : `Last ${days} days`;
}
