import { useCallback, useMemo } from 'react';
import { splitPermissionCode, type PermissionCode } from '@shared/auth';
import { useAuth } from './useAuth';

export interface AccessCheckOptions {
  code?: PermissionCode | string;
  codes?: readonly (PermissionCode | string)[];
  roles?: readonly string[];
  match?: 'any' | 'all';
}

export interface AccessController {
  roles: readonly string[];
  permissions: readonly PermissionCode[];
  isSuper: boolean;
  hasRole: (role: string) => boolean;
  hasPermission: (code: PermissionCode | string) => boolean;
  hasAnyPermission: (codes: readonly (PermissionCode | string)[]) => boolean;
  hasAllPermissions: (codes: readonly (PermissionCode | string)[]) => boolean;
  canAccess: (options: AccessCheckOptions) => boolean;
}

const EMPTY_PERMISSIONS: readonly PermissionCode[] = [];

function normalizeRoleCode(role: string): string {
  return role.startsWith('role:') ? role.slice(5) : role;
}

export function useAccess(): AccessController {
  const { user, casbinRoles } = useAuth();

  const roles = useMemo<readonly string[]>(() => {
    const merged = new Set<string>();
    if (user?.roles) {
      for (const role of user.roles) merged.add(normalizeRoleCode(role));
    }
    for (const role of casbinRoles) merged.add(normalizeRoleCode(role));
    return [...merged];
  }, [user, casbinRoles]);

  const permissions = user?.permissions ?? EMPTY_PERMISSIONS;

  const roleSet = useMemo(() => new Set<string>(roles), [roles]);
  const permissionSet = useMemo<ReadonlySet<string>>(
    () => new Set<string>(permissions),
    [permissions],
  );

  const isSuper = roleSet.has('super');

  const hasRole = useCallback(
    (role: string) => roleSet.has(normalizeRoleCode(role)),
    [roleSet],
  );

  const hasPermission = useCallback(
    (code: PermissionCode | string): boolean => {
      if (!code) return true;
      if (isSuper) return true;
      if (permissionSet.has(code) || permissionSet.has('*')) {
        return true;
      }
      const { obj } = splitPermissionCode(code);
      return permissionSet.has(`${obj}:*`);
    },
    [isSuper, permissionSet],
  );

  const hasAnyPermission = useCallback(
    (codes: readonly (PermissionCode | string)[]): boolean => {
      if (codes.length === 0) return true;
      if (isSuper) return true;
      return codes.some((code) => hasPermission(code));
    },
    [hasPermission, isSuper],
  );

  const hasAllPermissions = useCallback(
    (codes: readonly (PermissionCode | string)[]): boolean => {
      if (codes.length === 0) return true;
      if (isSuper) return true;
      return codes.every((code) => hasPermission(code));
    },
    [hasPermission, isSuper],
  );

  const canAccess = useCallback(
    ({
      code,
      codes,
      roles: requiredRoles,
      match = 'any',
    }: AccessCheckOptions): boolean => {
      const requiredCodes: string[] = [];
      if (code) requiredCodes.push(code);
      if (codes && codes.length > 0) {
        for (const item of codes) {
          if (item) requiredCodes.push(item);
        }
      }

      const hasCodeRequirement = requiredCodes.length > 0;
      const hasRoleRequirement = Boolean(requiredRoles && requiredRoles.length > 0);

      if (!hasCodeRequirement && !hasRoleRequirement) {
        return true;
      }

      const permAllowed = !hasCodeRequirement
        ? true
        : match === 'all'
          ? hasAllPermissions(requiredCodes)
          : hasAnyPermission(requiredCodes);

      const roleAllowed = !hasRoleRequirement
        ? true
        : match === 'all'
          ? requiredRoles!.every((role) => hasRole(role))
          : requiredRoles!.some((role) => hasRole(role));

      return permAllowed && roleAllowed;
    },
    [hasAllPermissions, hasAnyPermission, hasRole],
  );

  return useMemo(
    () => ({
      roles,
      permissions,
      isSuper,
      hasRole,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      canAccess,
    }),
    [
      roles,
      permissions,
      isSuper,
      hasRole,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      canAccess,
    ],
  );
}
