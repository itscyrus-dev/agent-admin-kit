import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { casbinEnforceSchema } from '@shared/rbac';
import { ok, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { rbacService } from '@server/services/rbac';
import type { AppEnv } from '@server/types';

export const rbacRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware, casbinGuard('system:rbac', 'inspect'))
  .get('/policies', async (c) => ok(c, await rbacService.listPolicies()))
  .post('/enforce', zValidator('json', casbinEnforceSchema, zodErrorHook), async (c) =>
    ok(c, await rbacService.simulateEnforce(c.req.valid('json'))),
  );
