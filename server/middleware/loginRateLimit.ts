import { createHash } from 'node:crypto';
import { createMiddleware } from 'hono/factory';
import { ErrorCode } from '@shared/api';
import { loginSchema } from '@shared/auth';
import { getPool, isPostgresConfigured } from '@server/db/pool';
import { fail } from '@server/lib/response';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

const windowMs = 60_000;
const accountLimit = 10;
const localBuckets = new Map<string, number>();
let localWindow = 0;
let lastPrunedWindow = 0;

async function acceptLogin(account: string, windowStart: number): Promise<boolean> {
  if (!isPostgresConfigured()) {
    if (windowStart > localWindow) {
      localWindow = windowStart;
      localBuckets.clear();
    }
    const attempts = localBuckets.get(account) ?? 0;
    if (attempts >= accountLimit) return false;
    localBuckets.set(account, attempts + 1);
    return true;
  }

  const pool = getPool();
  if (windowStart > lastPrunedWindow) {
    lastPrunedWindow = windowStart;
    // Keep the previous window so requests near a minute boundary do not race cleanup.
    await pool
      .query('DELETE FROM auth_login_limits WHERE window_start < $1', [
        windowStart - windowMs,
      ])
      .catch((error: unknown) => {
        console.error('[agent-admin-api] Failed to prune login limits:', error);
      });
  }
  const result = await pool.query(
    `INSERT INTO auth_login_limits AS limits (bucket, window_start, attempts)
       VALUES ($1, $2, 1)
     ON CONFLICT (bucket) DO UPDATE
       SET window_start = EXCLUDED.window_start,
           attempts = CASE WHEN limits.window_start < EXCLUDED.window_start
                           THEN 1 ELSE limits.attempts + 1 END
     WHERE limits.window_start < EXCLUDED.window_start
        OR (limits.window_start = EXCLUDED.window_start AND limits.attempts < $3)`,
    [account, windowStart, accountLimit],
  );
  return result.rowCount === 1;
}

export const loginRateLimit = createMiddleware<AppEnv>(async (c, next) => {
  const request = loginSchema.safeParse(await c.req.json().catch(() => null));
  if (!request.success) return next();

  await repository.initialize();
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const account = createHash('sha256')
    .update(request.data.username.toLowerCase())
    .digest('hex');
  if (!(await acceptLogin(account, windowStart))) {
    c.header('Retry-After', String(Math.ceil((windowStart + windowMs - now) / 1000)));
    return fail(
      c,
      429,
      ErrorCode.RATE_LIMITED,
      'Too many sign-in attempts',
      'RATE_LIMITED',
    );
  }
  await next();
});
