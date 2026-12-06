import { sign, verify } from 'hono/jwt';

export const ACCESS_TOKEN_TTL_SEC = 60 * 60 * 2; // 2 hours
export const REFRESH_TOKEN_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

const JWT_ALG = 'HS256' as const;
const DEFAULT_JWT_SECRET = 'react-admin-dev-jwt-secret';

export interface AccessTokenPayload {
  sub: string;
  username: string;
  roles: string[];
  type: 'access';
  iat: number;
  exp: number;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
  iat: number;
  exp: number;
}

const revokedRefreshTokens = new Set<string>();

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  return secret && secret.length > 0 ? secret : DEFAULT_JWT_SECRET;
}

export function isJwtExpiredError(error: unknown): boolean {
  return error instanceof Error && error.name === 'JwtTokenExpired';
}

export async function signAccessToken(
  userId: string,
  username: string,
  roles: string[],
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    username,
    roles,
    type: 'access',
    iat: nowSec,
    exp: nowSec + ACCESS_TOKEN_TTL_SEC,
  };
  return sign(payload, getJwtSecret(), JWT_ALG);
}

export async function signRefreshToken(userId: string, jti: string): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    jti,
    type: 'refresh',
    iat: nowSec,
    exp: nowSec + REFRESH_TOKEN_TTL_SEC,
  };
  return sign(payload, getJwtSecret(), JWT_ALG);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const raw = await verify(token, getJwtSecret(), JWT_ALG);
  if (
    raw.type !== 'access' ||
    typeof raw.sub !== 'string' ||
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
    typeof raw.jti !== 'string' ||
    typeof raw.iat !== 'number' ||
    typeof raw.exp !== 'number'
  ) {
    throw new Error('Invalid refresh token payload');
  }
  return {
    sub: raw.sub,
    jti: raw.jti,
    type: 'refresh',
    iat: raw.iat,
    exp: raw.exp,
  };
}

export function revokeRefreshToken(jti: string): void {
  if (jti) {
    revokedRefreshTokens.add(jti);
  }
}

export function isRefreshTokenRevoked(jti: string): boolean {
  return revokedRefreshTokens.has(jti);
}
