import type { AuditChanges } from '@shared/audit';
import { splitPermissionCode, type AuthUserProfile } from '@shared/auth';
import type {
  CreateRoleInput,
  ListRolesQuery,
  UpdateRoleInput,
  UpdateRolePoliciesInput,
} from '@shared/rbac';
import {
  canGrantPermissions,
  canManageRoles,
  sameMembers,
} from '@server/lib/authorization';
import { syncCasbinPolicies } from '@server/lib/casbin';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

function requireRole(id: string) {
  const role = repository.getRoleById(id);
  if (!role) throw new ServiceError('NOT_FOUND', 'Role not found');
  return role;
}

function listRoles(query: ListRolesQuery) {
  return repository.listRoles(query);
}

async function createRole(input: CreateRoleInput, actor: AuthUserProfile) {
  if (repository.hasRoleCode(input.code)) {
    throw new ServiceError('CONFLICT', `Role code "${input.code}" already exists`);
  }
  if (
    input.code.toLowerCase() === 'super' ||
    (input.permissions.length > 0 &&
      (!actor.permissions.includes('system:role:assign') ||
        !canGrantPermissions(actor, input.permissions)))
  ) {
    throw new ServiceError('FORBIDDEN', 'Cannot grant the selected permissions');
  }

  const role = repository.createRole(input);
  await syncCasbinPolicies();
  const changes: AuditChanges = {
    permissions: { before: [], after: role.permissions },
    status: { before: null, after: role.status },
  };
  return { role, changes };
}

async function updateRole(id: string, input: UpdateRoleInput, actor: AuthUserProfile) {
  const existing = requireRole(id);
  if (existing.code === 'super' && input.status === 'disabled') {
    throw new ServiceError('BAD_REQUEST', 'Super Admin role cannot be disabled');
  }

  const changesPermissions =
    input.permissions !== undefined &&
    !sameMembers(input.permissions, existing.permissions);
  if (
    !canManageRoles(actor, [id]) ||
    (changesPermissions &&
      (!actor.permissions.includes('system:role:assign') ||
        !canGrantPermissions(actor, input.permissions ?? [])))
  ) {
    throw new ServiceError('FORBIDDEN', 'Cannot make the requested role changes');
  }

  const role = repository.updateRole(id, input);
  if (!role) throw new ServiceError('NOT_FOUND', 'Role not found');

  await syncCasbinPolicies();
  const changes: AuditChanges = {
    ...(changesPermissions
      ? { permissions: { before: existing.permissions, after: role.permissions } }
      : {}),
    ...(existing.status !== role.status
      ? { status: { before: existing.status, after: role.status } }
      : {}),
  };
  return { role, changes };
}

async function deleteRole(id: string, actor: AuthUserProfile): Promise<void> {
  const existing = requireRole(id);
  if (existing.builtIn) {
    throw new ServiceError('BAD_REQUEST', 'Built-in system roles cannot be deleted');
  }
  if (!canManageRoles(actor, [id])) {
    throw new ServiceError('FORBIDDEN', 'Cannot manage this role');
  }
  repository.deleteRole(id);
  await syncCasbinPolicies();
}

function getRolePolicies(id: string) {
  const role = requireRole(id);
  return {
    roleId: role.id,
    roleCode: role.code,
    permissions: role.permissions,
    casbinPolicies: role.permissions.map((permission) => ({
      sub: `role:${role.code}`,
      ...splitPermissionCode(permission),
    })),
  };
}

async function updateRolePolicies(
  id: string,
  { permissions }: UpdateRolePoliciesInput,
  actor: AuthUserProfile,
) {
  const existing = requireRole(id);
  if (!canManageRoles(actor, [id]) || !canGrantPermissions(actor, permissions)) {
    throw new ServiceError('FORBIDDEN', 'Cannot grant the selected permissions');
  }
  const role = repository.updateRolePolicies(id, permissions);
  if (!role) throw new ServiceError('NOT_FOUND', 'Role not found');

  await syncCasbinPolicies();
  const changes: AuditChanges = {
    permissions: { before: existing.permissions, after: role.permissions },
  };
  return { role, changes };
}

export const rolesService = {
  list: listRoles,
  create: createRole,
  update: updateRole,
  remove: deleteRole,
  getPolicies: getRolePolicies,
  updatePolicies: updateRolePolicies,
};
