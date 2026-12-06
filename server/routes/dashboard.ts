import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { dashboardQuerySchema } from '@shared/dashboard';
import { ok, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { dashboardService } from '@server/services/dashboard';
import type { AppEnv } from '@server/types';

export const dashboardRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get('/workspaces', casbinGuard('dashboard:overview', 'view'), (c) =>
    ok(c, dashboardService.listWorkspaces()),
  )
  .get(
    '/snapshot',
    casbinGuard('dashboard:overview', 'view'),
    zValidator('query', dashboardQuerySchema, zodErrorHook),
    (c) => ok(c, dashboardService.getSnapshot(c.req.valid('query'))),
  );
