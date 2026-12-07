import { sign, verify } from 'hono/jwt';
import { getJwtSecret } from '@server/config';

export const ACCESS_TOKEN_TTL_SEC = 60 * 15; // 15 minutes
export const REFRESH_TOKEN_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
export const REMEMBER_ME_REFRESH_TOKEN_TTL_SEC = 60 * 60 * 24 * 30; // 30 days

const JWT_ALG = 'HS256' as const;
const SESSION_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  username: string;
  roles: string[];
  type: 'access';
  iat: number;
  exp: number;
}

export interface RefreshTokenPayload {
  sub: string;
  sid: string;
  type: 'refresh';
  iat: number;
  exp: number;
}

export function isJwtExpiredError(error: unknown): boolean {
  return error instanceof Error && error.name === 'JwtTokenExpired';
}

export async function signAccessToken(
  userId: string,
  sessionId: string,
  username: string,
  roles: string[],
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    sid: sessionId,
    username,
    roles,
    type: 'access',
    iat: nowSec,
    exp: nowSec + ACCESS_TOKEN_TTL_SEC,
  };
  return sign(payload, getJwtSecret(), JWT_ALG);
}

export async function signRefreshToken(
  userId: string,
  sessionId: string,
  ttlSec = REFRESH_TOKEN_TTL_SEC,
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    sid: sessionId,
    type: 'refresh',
    iat: nowSec,
    exp: nowSec + ttlSec,
  };
  return sign(payload, getJwtSecret(), JWT_ALG);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const raw = await verify(token, getJwtSecret(), JWT_ALG);
  if (
    raw.type !== 'access' ||
    typeof raw.sub !== 'string' ||
    typeof raw.sid !== 'string' ||
    !SESSION_ID.test(raw.sid) ||
    typeof raw.username !== 'string' ||
    !Array.isArray(raw.roles) ||
    typeof raw.iat !== 'number' ||
    typeof raw.exp !== 'number'
  ) {
    throw new Error('Invalid access token payload');
  }
  const roles = raw.roles.filter((role): role is string => typeof role === 'string');
  return {
    sub: raw.sub,
    sid: raw.sid,
    username: raw.username,
    roles,
    type: 'access',
    iat: raw.iat,
    exp: raw.exp,
  };
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
  const raw = await verify(token, getJwtSecret(), JWT_ALG);
  if (
    raw.type !== 'refresh' ||
    typeof raw.sub !== 'string' ||
    typeof raw.sid !== 'string' ||
    !SESSION_ID.test(raw.sid) ||
    typeof raw.iat !== 'number' ||
    typeof raw.exp !== 'number'
  ) {
    throw new Error('Invalid refresh token payload');
  }
  return {
    sub: raw.sub,
    sid: raw.sid,
    type: 'refresh',
    iat: raw.iat,
    exp: raw.exp,
  };
}
