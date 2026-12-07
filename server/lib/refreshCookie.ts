import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { isProduction } from '@server/config';
import { REFRESH_TOKEN_TTL_SEC } from '@server/lib/jwt';
import type { AppEnv } from '@server/types';

const cookieName = 'agent-admin-refresh';

function cookieOptions() {
  return {
    path: '/api/v1/auth',
    httpOnly: true,
    sameSite: 'Strict',
    prefix: isProduction() ? 'secure' : undefined,
  } as const;
}

export function readRefreshCookie(c: Context<AppEnv>): string | undefined {
  return getCookie(c, cookieName, cookieOptions().prefix);
}

export function writeRefreshCookie(
  c: Context<AppEnv>,
  token: string,
  maxAge: number | null = REFRESH_TOKEN_TTL_SEC,
): void {
  setCookie(c, cookieName, token, {
    ...cookieOptions(),
    ...(maxAge !== null ? { maxAge } : {}),
  });
}

export function clearRefreshCookie(c: Context<AppEnv>): void {
  deleteCookie(c, cookieName, cookieOptions());
}
