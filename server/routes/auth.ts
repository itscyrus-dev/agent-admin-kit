import { Hono, type Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { zValidator } from '@hono/zod-validator';
import {
  BROWSER_AUTH_HEADER,
  BROWSER_AUTH_MODE,
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
  updateProfileSchema,
} from '@shared/auth';
import { ErrorCode } from '@shared/api';
import {
  REFRESH_TOKEN_TTL_SEC,
  REMEMBER_ME_REFRESH_TOKEN_TTL_SEC,
} from '@server/lib/jwt';
import {
  clearRefreshCookie,
  readRefreshCookie,
  writeRefreshCookie,
} from '@server/lib/refreshCookie';
import { fail, ok, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { authService } from '@server/services/auth';
import type { AppEnv } from '@server/types';

function usesRefreshCookie(c: Context<AppEnv>): boolean {
  return c.req.header(BROWSER_AUTH_HEADER) === BROWSER_AUTH_MODE;
}

const requireSameOrigin = createMiddleware<AppEnv>(async (c, next) => {
  const fetchSite = c.req.header('Sec-Fetch-Site');
  // Cookie mode requires a non-simple header that the API does not allow in CORS.
  if (usesRefreshCookie(c) && fetchSite && fetchSite !== 'same-origin') {
    return fail(
      c,
      403,
      ErrorCode.FORBIDDEN,
      'Same-origin request required',
      'FORBIDDEN',
    );
  }
  await next();
});

const refreshFromCookie = createMiddleware<AppEnv>(async (c, next) => {
  if (!usesRefreshCookie(c)) return next();
  const token = readRefreshCookie(c);
  if (!token) {
    return fail(
      c,
      401,
      ErrorCode.UNAUTHORIZED,
      'Refresh cookie required',
      'UNAUTHORIZED',
    );
  }
  return ok(c, await authService.refresh(token), 'Token refreshed');
});

export const authRoutes = new Hono<AppEnv>()
  .use('*', requireSameOrigin)
  .post('/login', zValidator('json', loginSchema, zodErrorHook), async (c) => {
    const input = c.req.valid('json');
    const result = await authService.login(input);
    if (!usesRefreshCookie(c)) return ok(c, result, 'Login successful');

    const { refreshToken, ...body } = result;
    const cookieMaxAge =
      input.rememberMe === true
        ? REMEMBER_ME_REFRESH_TOKEN_TTL_SEC
        : input.rememberMe === false
          ? null
          : REFRESH_TOKEN_TTL_SEC;
    writeRefreshCookie(c, refreshToken, cookieMaxAge);
    return ok(c, body, 'Login successful');
  })
  .post(
    '/refresh',
    refreshFromCookie,
    zValidator('json', refreshTokenSchema, zodErrorHook),
    async (c) =>
      ok(
        c,
        await authService.refresh(c.req.valid('json').refreshToken),
        'Token refreshed',
      ),
  )
  .post('/logout', async (c) => {
    if (usesRefreshCookie(c)) {
      await authService.logout(readRefreshCookie(c));
      clearRefreshCookie(c);
    } else {
      const body: unknown = await c.req.json().catch(() => null);
      const input = refreshTokenSchema.safeParse(body);
      await authService.logout(input.data?.refreshToken);
    }
    return ok(c, { loggedOut: true }, 'Logged out');
  })
  .get('/me', jwtAuthMiddleware, async (c) =>
    ok(c, await authService.me(c.get('authUser'), c.get('userSub'))),
  )
  .put(
    '/profile',
    jwtAuthMiddleware,
    auditOperation('profile.update', 'user'),
    zValidator('json', updateProfileSchema, zodErrorHook),
    async (c) => {
      const actor = c.get('authUser');
      const result = await authService.updateProfile(actor.id, c.req.valid('json'));
      annotateAudit(c, actor.id);
      return ok(c, result, 'Profile updated');
    },
  )
  .put(
    '/password',
    jwtAuthMiddleware,
    auditOperation('profile.password.update', 'user'),
    zValidator('json', changePasswordSchema, zodErrorHook),
    async (c) => {
      const actor = c.get('authUser');
      const result = await authService.changePassword(
        actor.id,
        c.req.valid('json'),
        c.get('sessionId'),
      );
      annotateAudit(c, actor.id, { passwordReset: true });
      return ok(c, result, 'Password updated');
    },
  );
