import { Hono } from 'hono';
import type {
  DashboardFilters,
  EnvironmentId,
  RegionId,
  WindowDays,
} from '@shared/dashboard';
import {
  WORKSPACE_CATALOG,
  buildApiDashboardSnapshot,
} from '@server/lib/dashboardData';
import { ok } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import type { AppEnv } from '@server/types';

const VALID_ENVIRONMENTS = new Set<EnvironmentId>(['production', 'staging', 'sandbox']);
const VALID_REGIONS = new Set<RegionId>(['all', 'na', 'eu', 'apac']);
const VALID_DAYS = new Set<WindowDays>([7, 14, 30, 90]);

function parseDashboardFilters(
  query: Record<string, string | undefined>,
): DashboardFilters {
  const workspace = query.workspace?.trim() || 'acme-cloud';

  const rawEnv = query.environment?.trim() as EnvironmentId | undefined;
  const environment: EnvironmentId =
    rawEnv && VALID_ENVIRONMENTS.has(rawEnv) ? rawEnv : 'production';

  const rawRegion = query.region?.trim() as RegionId | undefined;
  const region: RegionId =
    rawRegion && VALID_REGIONS.has(rawRegion) ? rawRegion : 'all';

  const parsedDays = Number(query.days) as WindowDays;
  const days: WindowDays = VALID_DAYS.has(parsedDays) ? parsedDays : 30;

  return {
    workspace,
    environment,
    region,
    days,
  };
}

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.use('*', jwtAuthMiddleware);

dashboardRoutes
  .get('/workspaces', casbinGuard('dashboard:overview', 'view'), (c) => {
    return ok(c, [...WORKSPACE_CATALOG]);
  })
  .get('/snapshot', casbinGuard('dashboard:overview', 'view'), (c) => {
    const filters = parseDashboardFilters({
      workspace: c.req.query('workspace'),
      environment: c.req.query('environment'),
      region: c.req.query('region'),
      days: c.req.query('days'),
    });
    const snapshot = buildApiDashboardSnapshot(filters);
    return ok(c, snapshot);
  });
