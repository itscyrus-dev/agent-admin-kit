import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { casbinEnforceSchema } from '@shared/rbac';
import { getCasbinSnapshot, simulateEnforce } from '@server/lib/casbin';
import { ok, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import type { AppEnv } from '@server/types';

export const rbacRoutes = new Hono<AppEnv>();

rbacRoutes.use('*', jwtAuthMiddleware);

rbacRoutes
  .get('/policies', async (c) => {
    const snapshot = await getCasbinSnapshot();
    return ok(c, snapshot);
  })
  .post(
    '/enforce',
    zValidator('json', casbinEnforceSchema, zodErrorHook),
    async (c) => {
      const { sub, obj, act } = c.req.valid('json');
      const result = await simulateEnforce(sub, obj, act);
      return ok(c, result);
    },
  );
