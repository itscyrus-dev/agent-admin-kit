import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { ErrorCode } from '@shared/api';
import {
  loginSchema,
  refreshTokenSchema,
  type AuthMeResponseData,
  type LoginResponseData,
  type RefreshResponseData,
} from '@shared/auth';
import { getCasbinRolesForUser, resolveUserPermissions } from '@server/lib/casbin';
import {
  ACCESS_TOKEN_TTL_SEC,
  isJwtExpiredError,
  REFRESH_TOKEN_TTL_SEC,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@server/lib/jwt';
import { fail, ok, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { isProduction } from '@server/config';
import { verifyPassword } from '@server/lib/password';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const authRoutes = new Hono<AppEnv>()
  .post('/login', zValidator('json', loginSchema, zodErrorHook), async (c) => {
    const { username, password } = c.req.valid('json');
    const user = repository.findUserByLogin(username);

    const passwordMatches = await verifyPassword(password, user?.passwordHash);
    if (!user || !passwordMatches || (isProduction() && password === '123456')) {
      return fail(
        c,
        401,
        ErrorCode.UNAUTHORIZED,
        'Invalid username or password',
        'UNAUTHORIZED',
      );
    }

    if (user.status !== 'active') {
      return fail(
        c,
        403,
        ErrorCode.FORBIDDEN,
        'This account has been disabled',
        'FORBIDDEN',
      );
    }

    repository.touchUserLogin(user.id);
    const userSub = `user:${user.id}`;
    const permissions = await resolveUserPermissions(userSub);
    const profile = repository.toAuthUserProfile(user, permissions);

    const sessionId = randomUUID();
    await repository.createSession({
      id: sessionId,
      userId: user.id,
      expiresAt: Date.now() + REFRESH_TOKEN_TTL_SEC * 1000,
    });
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(user.id, sessionId, user.username, profile.roles),
      signRefreshToken(user.id, sessionId),
    ]);

    const data: LoginResponseData = {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SEC,
      user: profile,
    };

    return ok(c, data, 'Login successful');
  })
  .post('/refresh', zValidator('json', refreshTokenSchema, zodErrorHook), async (c) => {
    const { refreshToken } = c.req.valid('json');

    let payload;
    try {
      payload = await verifyRefreshToken(refreshToken);
    } catch (error) {
      if (isJwtExpiredError(error)) {
        return fail(
          c,
          401,
          ErrorCode.TOKEN_EXPIRED,
          'Refresh token has expired',
          'TOKEN_EXPIRED',
        );
      }
      return fail(
        c,
        401,
        ErrorCode.UNAUTHORIZED,
        'Invalid refresh token',
        'UNAUTHORIZED',
      );
    }

    if (!(await repository.hasSession(payload.sid, payload.sub))) {
      return fail(
        c,
        401,
        ErrorCode.UNAUTHORIZED,
        'Refresh token has been revoked',
        'UNAUTHORIZED',
      );
    }

    const user = repository.getUserRecordById(payload.sub);
    if (!user || user.status !== 'active') {
      return fail(
        c,
        401,
        ErrorCode.UNAUTHORIZED,
        'User account is unavailable',
        'UNAUTHORIZED',
      );
    }

    const permissions = await resolveUserPermissions(`user:${user.id}`);
    const profile = repository.toAuthUserProfile(user, permissions);
    const accessToken = await signAccessToken(
      user.id,
      payload.sid,
      user.username,
      profile.roles,
    );

    const data: RefreshResponseData = {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SEC,
    };

    return ok(c, data, 'Token refreshed');
  })
  .post('/logout', async (c) => {
    const body: unknown = await c.req.json().catch(() => null);
    const input = refreshTokenSchema.safeParse(body);
    if (input.success) {
      const payload = await verifyRefreshToken(input.data.refreshToken).catch(
        () => undefined,
      );
      if (payload) await repository.revokeSession(payload.sid, payload.sub);
    }

    return ok(c, { loggedOut: true }, 'Logged out');
  })
  .get('/me', jwtAuthMiddleware, async (c) => {
    const authUser = c.get('authUser');
    const userSub = c.get('userSub');
    const casbinRoles = await getCasbinRolesForUser(userSub);

    const data: AuthMeResponseData = {
      user: authUser,
      casbinRoles,
    };

    return ok(c, data);
  });
