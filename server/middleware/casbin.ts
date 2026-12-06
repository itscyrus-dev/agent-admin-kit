import { createMiddleware } from 'hono/factory';
import { ErrorCode } from '@shared/api';
import { enforcePermission } from '@server/lib/casbin';
import { fail } from '@server/lib/response';
import type { AppEnv } from '@server/types';

export function casbinGuard(obj: string, act: string) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const userSub = c.get('userSub');
    if (!userSub) {
      return fail(
        c,
        401,
        ErrorCode.UNAUTHORIZED,
        'Authentication required',
        'UNAUTHORIZED',
      );
    }

    const allowed = await enforcePermission(userSub, obj, act);
    if (!allowed) {
      return fail(
        c,
        403,
        ErrorCode.FORBIDDEN,
        `Forbidden: missing permission "${obj}:${act}"`,
        'FORBIDDEN',
      );
    }

    await next();
  });
}
