import { type AuthUserProfile, type PermissionCode } from '@shared/auth';
import { repository } from '@server/store/repository';

export function canGrantPermissions(
  actor: AuthUserProfile,
  permissions: readonly string[],
): boolean {
  return (
    actor.roles.includes('super') ||
    permissions.every((permission) =>
      actor.permissions.includes(permission as PermissionCode),
    )
  );
}

export function canManageRoles(
  actor: AuthUserProfile,
  roleIds: readonly string[],
): boolean {
  if (actor.roles.includes('super')) return true;
  return repository
    .getRawRoles()
    .filter((role) => roleIds.includes(role.id))
    .every(
      (role) => role.code !== 'super' && canGrantPermissions(actor, role.permissions),
    );
}

export function sameMembers(
  left: readonly string[],
  right: readonly string[],
): boolean {
  const members = new Set(left);
  const other = new Set(right);
  return members.size === other.size && right.every((member) => members.has(member));
}
