import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { DatabaseError } from 'pg';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ErrorCode, type ErrorCodeValue } from '@shared/api';
import { UPLOAD_MAX_SIZE_BYTES } from '@shared/upload';
import { isProduction } from '@server/config';
import { checkDatabaseHealth } from '@server/db/pool';
import { generatedResources } from '@server/generated/crud';
import { openApiDocument } from '@server/lib/openapi';
import { recordAuditFailure, recordAuditSuccess } from '@server/middleware/audit';
import { loginRateLimit } from '@server/middleware/loginRateLimit';
import { repository } from '@server/store/repository';
import { fail, ok } from '@server/lib/response';
import { authRoutes } from '@server/routes/auth';
import { dashboardRoutes } from '@server/routes/dashboard';
import { rbacRoutes } from '@server/routes/rbac';
import { systemRoutes } from '@server/routes/system';
import { uploadsRoutes } from '@server/routes/uploads';
import { ServiceError } from '@server/services/error';
import type { AppEnv } from '@server/types';

const serviceErrorStatuses = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  TOKEN_EXPIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
} as const satisfies Record<ServiceError['code'], ContentfulStatusCode>;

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

function isDatabaseConflict(error: unknown): boolean {
  return (
    error instanceof DatabaseError && ['23503', '23505'].includes(error.code ?? '')
  );
}

export const app = new Hono<AppEnv>();

app.use('*', requestId());
app.use('/api/*', secureHeaders());
app.use('/api/v1/auth/*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  await next();
});
app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!isProduction()) return '*';
      const origins = process.env.CORS_ORIGINS?.split(',').map((value) => value.trim());
      return origins?.includes(origin) ? origin : undefined;
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-Read-Consistency',
    ],
    exposeHeaders: ['X-Request-Id'],
  }),
);

app.get('/api/v1/openapi.json', (c) => c.json(openApiDocument));

app.get('/api/v1/health/live', (c) =>
  ok(c, {
    status: 'ok',
    service: 'agent-admin-api',
    uptimeSec: Math.round(process.uptime()),
  }),
);

app.get('/api/v1/health', async (c) => {
  try {
    await repository.initialize();
  } catch {
    return fail(
      c,
      503,
      ErrorCode.SERVICE_UNAVAILABLE,
      'Storage is not ready',
      'SERVICE_UNAVAILABLE',
    );
  }
  const database = await checkDatabaseHealth();
  if (!database.connected) {
    return fail(
      c,
      503,
      ErrorCode.SERVICE_UNAVAILABLE,
      'Storage is unavailable',
      'SERVICE_UNAVAILABLE',
    );
  }
  return ok(c, {
    status: 'ok',
    service: 'agent-admin-api',
    database,
    timestamp: Date.now(),
    uptimeSec: Math.round(process.uptime()),
  });
});

const payloadTooLarge: NonNullable<Parameters<typeof bodyLimit>[0]['onError']> = (c) =>
  fail(
    c,
    413,
    ErrorCode.PAYLOAD_TOO_LARGE,
    'Request body exceeds the size limit',
    'PAYLOAD_TOO_LARGE',
  );
const jsonBodyLimit = bodyLimit({ maxSize: 64 * 1024, onError: payloadTooLarge });
const uploadBodyLimit = bodyLimit({
  maxSize: UPLOAD_MAX_SIZE_BYTES + 64 * 1024,
  onError: payloadTooLarge,
});

app.use('/api/v1/*', (c, next) =>
  (c.req.method === 'POST' && c.req.path === '/api/v1/uploads'
    ? uploadBodyLimit
    : jsonBodyLimit)(c, next),
);
app.post('/api/v1/auth/login', loginRateLimit);

app.use('/api/v1/*', async (c, next) => {
  const readOnly =
    ['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) ||
    c.req.path === '/api/v1/auth/refresh' ||
    c.req.path === '/api/v1/rbac/enforce';
  try {
    await repository.withRequest(!readOnly, async () => {
      await next();
      if (c.res.status >= 400) return false;
      await recordAuditSuccess(c);
      return true;
    });
  } catch (error) {
    let status = 500;
    if (error instanceof HTTPException) status = error.status;
    else if (error instanceof ServiceError) status = serviceErrorStatuses[error.code];
    else if (error instanceof SyntaxError) status = 400;
    else if (isDatabaseConflict(error)) status = 409;
    await recordAuditFailure(c, status);
    throw error;
  }
  if (c.res.status >= 400) await recordAuditFailure(c, c.res.status);
});

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/system', systemRoutes);
app.route('/api/v1/rbac', rbacRoutes);
app.route('/api/v1/uploads', uploadsRoutes);
app.route('/api/v1/dashboard', dashboardRoutes);

for (const resource of generatedResources) {
  app.route(`/api/v1${resource.path}`, resource.routes);
}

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
  if (err instanceof ServiceError) {
    return fail(
      c,
      serviceErrorStatuses[err.code],
      ErrorCode[err.code],
      err.message,
      err.code,
    );
  }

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

  if (isDatabaseConflict(err)) {
    return fail(
      c,
      409,
      ErrorCode.CONFLICT,
      'The change conflicts with stored data',
      'CONFLICT',
    );
  }

  console.error('[agent-admin-api] Unhandled error', {
    requestId: c.get('requestId'),
    error:
      err instanceof DatabaseError
        ? { code: err.code, constraint: err.constraint }
        : err,
  });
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
