import { createMiddleware } from 'hono/factory';
import { ErrorCode } from '@shared/api';
import { resolveUserPermissions } from '@server/lib/casbin';
import { isJwtExpiredError, verifyAccessToken } from '@server/lib/jwt';
import { fail } from '@server/lib/response';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const jwtAuthMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'Missing or malformed Authorization header',
      'UNAUTHORIZED',
    );
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'Access token is required',
      'UNAUTHORIZED',
    );
  }

  let payload;
  try {
    payload = await verifyAccessToken(token);
  } catch (error) {
    if (isJwtExpiredError(error)) {
      return fail(
        c,
        401,
        ErrorCode.TOKEN_EXPIRED,
        'Access token has expired',
        'TOKEN_EXPIRED',
      );
    }
    return fail(c, 401, ErrorCode.UNAUTHORIZED, 'Invalid access token', 'UNAUTHORIZED');
  }

  const user = repository.getUserRecordById(payload.sub);
  if (!user) {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'Authenticated user no longer exists',
      'UNAUTHORIZED',
    );
  }

  if (user.status !== 'active') {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'User account is disabled',
      'UNAUTHORIZED',
    );
  }

  if (!(await repository.hasSession(payload.sid, user.id))) {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'Session is unavailable',
      'UNAUTHORIZED',
    );
  }
  const userSub = `user:${user.id}`;
  const permissions = await resolveUserPermissions(userSub);
  const profile = repository.toAuthUserProfile(user, permissions);

  c.set('authUser', profile);
  c.set('userSub', userSub);
  c.set('sessionId', payload.sid);

  await next();
});
