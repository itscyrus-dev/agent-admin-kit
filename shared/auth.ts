import { z } from 'zod';
import { GENERATED_PERMISSIONS } from './generated-permissions';

export type RoleCode = 'super' | 'admin' | 'viewer' | (string & {});

export const PERMISSION_CODES = [
  'dashboard:overview:view',
  'dashboard:analytics:view',
  'system:user:read',
  'system:user:create',
  'system:user:update',
  'system:user:delete',
  'system:user:assign',
  'system:user:reset-password',
  'system:user:export',
  'system:role:read',
  'system:role:create',
  'system:role:update',
  'system:role:delete',
  'system:role:assign',
  'system:rbac:inspect',
  'system:audit:read',
  'system:menu:read',
  'system:menu:create',
  'system:menu:update',
  'system:menu:delete',
  'system:dept:read',
  'system:dept:create',
  'system:dept:update',
  'system:dept:delete',
  'system:dict:read',
  'system:dict:create',
  'system:dict:update',
  'system:dict:delete',
  'file:upload:read',
  'file:upload:create',
  'file:upload:delete',
  ...GENERATED_PERMISSIONS,
  // <demos-only>
  'demo:components:view',
  'demo:access:view',
  // </demos-only>
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

export interface CasbinResourceAction {
  obj: string;
  act: string;
}

export function splitPermissionCode(code: string): CasbinResourceAction {
  const lastColon = code.lastIndexOf(':');
  if (lastColon <= 0) {
    return { obj: code, act: '*' };
  }
  return {
    obj: code.slice(0, lastColon),
    act: code.slice(lastColon + 1),
  };
}

export function formatPermissionCode(obj: string, act: string): string {
  return `${obj}:${act}`;
}

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username or email is required').max(80),
  password: z.string().trim().min(1, 'Password is required').max(128),
});

export type LoginRequest = z.infer<typeof loginSchema>;

export const BROWSER_AUTH_HEADER = 'X-Auth-Mode';
export const BROWSER_AUTH_MODE = 'cookie';

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required').max(4096),
});

export type RefreshTokenRequest = z.infer<typeof refreshTokenSchema>;

export interface AuthUserProfile {
  id: string;
  username: string;
  name: string;
  email: string;
  avatar?: string;
  departmentId: string;
  departmentName: string;
  roles: string[];
  roleNames: string[];
  permissions: PermissionCode[];
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface LoginResponseData extends TokenPair {
  user: AuthUserProfile;
}

export type BrowserLoginResponseData = Omit<LoginResponseData, 'refreshToken'>;

export interface RefreshResponseData {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface AuthMeResponseData {
  user: AuthUserProfile;
  casbinRoles: string[];
}
