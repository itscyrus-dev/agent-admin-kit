import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ErrorCode, type ErrorCodeValue } from '@shared/api';
import { checkDatabaseHealth } from '@server/db/pool';
import { fail, ok } from '@server/lib/response';
import { authRoutes } from '@server/routes/auth';
import { dashboardRoutes } from '@server/routes/dashboard';
import { departmentsRoutes } from '@server/routes/departments';
import { dictsRoutes } from '@server/routes/dicts';
import { menusRoutes } from '@server/routes/menus';
import { rbacRoutes } from '@server/routes/rbac';
import { rolesRoutes } from '@server/routes/roles';
import { uploadsRoutes } from '@server/routes/uploads';
import { usersRoutes } from '@server/routes/users';
import type { AppEnv } from '@server/types';

function mapHttpStatusToErrorCode(status: number): {
  code: ErrorCodeValue;
  error: string;
} {
  switch (status) {
    case 400:
      return { code: ErrorCode.BAD_REQUEST, error: 'BAD_REQUEST' };
    case 401:
      return { code: ErrorCode.UNAUTHORIZED, error: 'UNAUTHORIZED' };
    case 403:
      return { code: ErrorCode.FORBIDDEN, error: 'FORBIDDEN' };
    case 404:
      return { code: ErrorCode.NOT_FOUND, error: 'NOT_FOUND' };
    case 409:
      return { code: ErrorCode.CONFLICT, error: 'CONFLICT' };
    case 413:
      return { code: ErrorCode.PAYLOAD_TOO_LARGE, error: 'PAYLOAD_TOO_LARGE' };
    case 415:
      return {
        code: ErrorCode.UNSUPPORTED_MEDIA_TYPE,
        error: 'UNSUPPORTED_MEDIA_TYPE',
      };
    default:
      return { code: ErrorCode.INTERNAL_ERROR, error: 'INTERNAL_ERROR' };
  }
}

export const app = new Hono<AppEnv>();

app.use('*', requestId());
app.use(
  '/api/*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposeHeaders: ['X-Request-Id'],
  }),
);

app.get('/api/v1/health', async (c) => {
  const database = await checkDatabaseHealth();
  return ok(c, {
    status: database.connected ? 'ok' : 'degraded',
    service: 'react-admin-api',
    database,
    timestamp: Date.now(),
    uptimeSec: Math.round(process.uptime()),
  });
});

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/system/users', usersRoutes);
app.route('/api/v1/system/roles', rolesRoutes);
app.route('/api/v1/system/menus', menusRoutes);
app.route('/api/v1/system/departments', departmentsRoutes);
app.route('/api/v1/system/dicts', dictsRoutes);
app.route('/api/v1/rbac', rbacRoutes);
app.route('/api/v1/uploads', uploadsRoutes);
app.route('/api/v1/dashboard', dashboardRoutes);

app.notFound((c) => {
  return fail(
    c,
    404,
    ErrorCode.NOT_FOUND,
    `Route ${c.req.method} ${c.req.path} not found`,
    'NOT_FOUND',
  );
});

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    const status = err.status as ContentfulStatusCode;
    const mapped = mapHttpStatusToErrorCode(err.status);
    return fail(c, status, mapped.code, err.message || mapped.error, mapped.error);
  }

  if (err instanceof SyntaxError) {
    return fail(
      c,
      400,
      ErrorCode.BAD_REQUEST,
      'Malformed JSON request body',
      'BAD_REQUEST',
    );
  }

  console.error('[react-admin-api] Unhandled error:', err);
  return fail(
    c,
    500,
    ErrorCode.INTERNAL_ERROR,
    'Internal server error',
    'INTERNAL_ERROR',
  );
});

export type AppType = typeof app;
export default app;
