import { createHash } from 'node:crypto';
import { createMiddleware } from 'hono/factory';
import { ErrorCode } from '@shared/api';
import { loginSchema } from '@shared/auth';
import { isPostgresConfigured } from '@server/db/pool';
import { inTransaction } from '@server/db/transaction';
import { fail } from '@server/lib/response';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

const windowMs = 60_000;
const globalLimit = 120;
const accountLimit = 10;
const localBuckets = new Map<string, number>();
let localWindow = 0;

async function acceptLogin(account: string, windowStart: number): Promise<boolean> {
  if (!isPostgresConfigured()) {
    if (windowStart > localWindow) {
      localWindow = windowStart;
      localBuckets.clear();
    }
    const globalAttempts = localBuckets.get('global') ?? 0;
    if (globalAttempts >= globalLimit) return false;
    localBuckets.set('global', globalAttempts + 1);
    const attempts = (localBuckets.get(account) ?? 0) + 1;
    localBuckets.set(account, attempts);
    return attempts <= accountLimit;
  }

  return inTransaction(false, async (client) => {
    const countAttempt = async (bucket: string, limit: number) => {
      const result = await client.query(
        `INSERT INTO auth_login_limits AS limits (bucket, window_start, attempts)
           VALUES ($1, $2, 1)
         ON CONFLICT (bucket) DO UPDATE
           SET window_start = EXCLUDED.window_start,
               attempts = CASE WHEN limits.window_start < EXCLUDED.window_start
                               THEN 1 ELSE limits.attempts + 1 END
         WHERE limits.window_start < EXCLUDED.window_start OR limits.attempts < $3
         RETURNING bucket`,
        [bucket, windowStart, limit],
      );
      return result.rowCount === 1;
    };

    if (!(await countAttempt('global', globalLimit))) return false;
    await client.query('DELETE FROM auth_login_limits WHERE window_start < $1', [
      windowStart,
    ]);
    return countAttempt(account, accountLimit);
  });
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
