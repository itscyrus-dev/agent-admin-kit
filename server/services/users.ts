import type { AuditChanges } from '@shared/audit';
import type { AuthUserProfile } from '@shared/auth';
import type { CreateUserInput, EntityStatus, UpdateUserInput } from '@shared/rbac';
import { canManageRoles, sameMembers } from '@server/lib/authorization';
import { syncCasbinPolicies } from '@server/lib/casbin';
import { repository, type ListUsersFilter } from '@server/store/repository';
import { ServiceError } from './error';

function requireUser(id: string) {
  const user = repository.getUserById(id);
  if (!user) throw new ServiceError('NOT_FOUND', 'User not found');
  return user;
}

function validateUserReferences(departmentId?: string, roleIds?: string[]): void {
  if (departmentId && !repository.getDepartmentById(departmentId)) {
    throw new ServiceError('BAD_REQUEST', 'Selected department does not exist');
  }
  if (roleIds && !repository.hasAllRoleIds(roleIds)) {
    throw new ServiceError('BAD_REQUEST', 'One or more selected roles do not exist');
  }
}

function isLastActiveSuperAdmin(id: string): boolean {
  return repository.isUserSuperAdmin(id) && repository.countActiveSuperAdmins(id) === 0;
}

function listUsers(query: ListUsersFilter) {
  return repository.listUsers(query);
}

async function createUser(input: CreateUserInput, actor: AuthUserProfile) {
  if (repository.hasUsername(input.username)) {
    throw new ServiceError('CONFLICT', `Username "${input.username}" already exists`);
  }
  if (repository.hasEmail(input.email)) {
    throw new ServiceError('CONFLICT', `Email "${input.email}" is already in use`);
  }
  validateUserReferences(input.departmentId, input.roleIds);

  const viewer = repository
    .getRawRoles()
    .find((role) => role.code === 'viewer' && role.status === 'active');
  const grantsBasicViewer =
    viewer !== undefined && sameMembers(input.roleIds, [viewer.id]);
  if (
    !canManageRoles(actor, input.roleIds) ||
    (!grantsBasicViewer && !actor.permissions.includes('system:user:assign'))
  ) {
    throw new ServiceError('FORBIDDEN', 'Cannot assign the selected roles');
  }

  const user = await repository.createUser(input);
  await syncCasbinPolicies();
  const changes: AuditChanges = {
    roles: { before: [], after: user.roleIds },
    status: { before: null, after: user.status },
  };
  return { user, changes };
}

async function updateUser(id: string, input: UpdateUserInput, actor: AuthUserProfile) {
  const existing = requireUser(id);

  if (input.email && repository.hasEmail(input.email, id)) {
    throw new ServiceError('CONFLICT', `Email "${input.email}" is already in use`);
  }
  validateUserReferences(input.departmentId, input.roleIds);

  const changesRoles =
    input.roleIds !== undefined && !sameMembers(input.roleIds, existing.roleIds);
  if (
    !canManageRoles(actor, existing.roleIds) ||
    (changesRoles &&
      (!actor.permissions.includes('system:user:assign') ||
        !canManageRoles(actor, input.roleIds ?? []))) ||
    (input.password !== undefined &&
      !actor.permissions.includes('system:user:reset-password'))
  ) {
    throw new ServiceError('FORBIDDEN', 'Cannot make the requested account changes');
  }
  if (input.status === 'disabled' && actor.id === id) {
    throw new ServiceError('BAD_REQUEST', 'You cannot disable your own account');
  }

  const superRole = repository.getRawRoles().find((role) => role.code === 'super');
  const removesSuperRole =
    superRole !== undefined &&
    input.roleIds !== undefined &&
    !input.roleIds.includes(superRole.id);
  if ((removesSuperRole || input.status === 'disabled') && isLastActiveSuperAdmin(id)) {
    throw new ServiceError(
      'BAD_REQUEST',
      'Cannot disable or remove super role from the last active Super Admin',
    );
  }

  const user = await repository.updateUser(id, input);
  if (!user) throw new ServiceError('NOT_FOUND', 'User not found');

  if (input.password !== undefined || input.status === 'disabled') {
    await repository.revokeUserSessions(id);
  }
  if (
    changesRoles ||
    (input.status !== existing.status && input.status !== undefined)
  ) {
    await syncCasbinPolicies();
  }
  const changes: AuditChanges = {
    ...(changesRoles
      ? { roles: { before: existing.roleIds, after: user.roleIds } }
      : {}),
    ...(existing.status !== user.status
      ? { status: { before: existing.status, after: user.status } }
      : {}),
    ...(input.password !== undefined ? { passwordReset: true } : {}),
  };
  return { user, changes };
}

async function updateUserStatus(
  id: string,
  status: EntityStatus,
  actor: AuthUserProfile,
) {
  const existing = requireUser(id);
  if (!canManageRoles(actor, existing.roleIds)) {
    throw new ServiceError('FORBIDDEN', 'Cannot manage this account');
  }
  if (status === 'disabled' && id === actor.id) {
    throw new ServiceError('BAD_REQUEST', 'You cannot disable your own account');
  }
  if (status === 'disabled' && isLastActiveSuperAdmin(id)) {
    throw new ServiceError('BAD_REQUEST', 'Cannot disable the last active Super Admin');
  }

  const user = repository.updateUserStatus(id, status);
  if (!user) throw new ServiceError('NOT_FOUND', 'User not found');
  if (status === 'disabled') await repository.revokeUserSessions(id);
  await syncCasbinPolicies();

  const changes: AuditChanges = {
    status: { before: existing.status, after: user.status },
  };
  return { user, changes };
}

async function deleteUser(id: string, actor: AuthUserProfile): Promise<void> {
  const existing = requireUser(id);
  if (id === actor.id) {
    throw new ServiceError('BAD_REQUEST', 'You cannot delete your own account');
  }
  if (!canManageRoles(actor, existing.roleIds)) {
    throw new ServiceError('FORBIDDEN', 'Cannot manage this account');
  }
  if (isLastActiveSuperAdmin(id)) {
    throw new ServiceError('BAD_REQUEST', 'Cannot delete the last Super Admin account');
  }

  await repository.revokeUserSessions(id);
  repository.deleteUser(id);
  await syncCasbinPolicies();
}

export const usersService = {
  list: listUsers,
  create: createUser,
  update: updateUser,
  updateStatus: updateUserStatus,
  remove: deleteUser,
};
