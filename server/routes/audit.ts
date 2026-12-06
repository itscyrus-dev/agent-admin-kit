import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { auditQuerySchema } from '@shared/audit';
import { paginated, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const auditRoutes = new Hono<AppEnv>().get(
  '/',
  jwtAuthMiddleware,
  casbinGuard('system:audit', 'read'),
  zValidator('query', auditQuerySchema, zodErrorHook),
  async (c) => {
    c.header('Cache-Control', 'private, no-store');
    return paginated(c, await repository.listAuditEntries(c.req.valid('query')));
  },
);
