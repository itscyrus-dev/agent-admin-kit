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
  rememberMe: z.boolean().optional(),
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
  phone: string;
  bio: string;
  avatar?: string;
  departmentId: string;
  departmentName: string;
  roles: string[];
  roleNames: string[];
  permissions: PermissionCode[];
}

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Display name is required').max(60),
  email: z.string().trim().email('Valid email address is required').max(120),
  phone: z.string().trim().max(30).default(''),
  bio: z.string().trim().max(300).default(''),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().trim().min(1, 'Current password is required').max(128),
    newPassword: z
      .string()
      .trim()
      .min(8, 'New password must be at least 8 characters')
      .max(128),
    confirmPassword: z
      .string()
      .trim()
      .min(1, 'Please confirm your new password')
      .max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from current password',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface UpdateProfileResponseData {
  user: AuthUserProfile;
}

export interface ChangePasswordResponseData {
  updated: true;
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
