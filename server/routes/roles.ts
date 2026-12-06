import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { ErrorCode } from '@shared/api';
import { splitPermissionCode } from '@shared/auth';
import {
  createRoleSchema,
  updateRolePoliciesSchema,
  updateRoleSchema,
  type EntityStatus,
} from '@shared/rbac';
import {
  canGrantPermissions,
  canManageRoles,
  sameMembers,
} from '@server/lib/authorization';
import { syncCasbinPolicies } from '@server/lib/casbin';
import { created, fail, ok, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const rolesRoutes = new Hono<AppEnv>();

rolesRoutes.use('*', jwtAuthMiddleware);

rolesRoutes
  .get('/', casbinGuard('system:role', 'read'), (c) => {
    const keyword = c.req.query('keyword')?.trim() || undefined;
    const rawStatus = c.req.query('status')?.trim();
    const status: EntityStatus | undefined =
      rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : undefined;

    const roles = repository.listRoles({ keyword, status });
    return ok(c, roles);
  })
  .post(
    '/',
    auditOperation('role.create', 'role'),
    casbinGuard('system:role', 'create'),
    zValidator('json', createRoleSchema, zodErrorHook),
    async (c) => {
      const input = c.req.valid('json');
      if (repository.hasRoleCode(input.code)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Role code "${input.code}" already exists`,
          'CONFLICT',
        );
      }

      const actor = c.get('authUser');
      if (
        input.code.toLowerCase() === 'super' ||
        (input.permissions.length > 0 &&
          (!actor.permissions.includes('system:role:assign') ||
            !canGrantPermissions(actor, input.permissions)))
      ) {
        return fail(
          c,
          403,
          ErrorCode.FORBIDDEN,
          'Cannot grant the selected permissions',
          'FORBIDDEN',
        );
      }
      const role = repository.createRole(input);
      annotateAudit(c, role.id, {
        permissions: { before: [], after: role.permissions },
        status: { before: null, after: role.status },
      });
      await syncCasbinPolicies();
      return created(c, role, 'Role created');
    },
  )
  .put(
    '/:id',
    auditOperation('role.update', 'role'),
    casbinGuard('system:role', 'update'),
    zValidator('json', updateRoleSchema, zodErrorHook),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getRoleById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      const input = c.req.valid('json');
      if (existing.code === 'super' && input.status === 'disabled') {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Super Admin role cannot be disabled',
          'BAD_REQUEST',
        );
      }

      const actor = c.get('authUser');
      const changesPermissions =
        input.permissions !== undefined &&
        !sameMembers(input.permissions, existing.permissions);
      if (
        !canManageRoles(actor, [id]) ||
        (changesPermissions &&
          (!actor.permissions.includes('system:role:assign') ||
            !canGrantPermissions(actor, input.permissions ?? [])))
      ) {
        return fail(
          c,
          403,
          ErrorCode.FORBIDDEN,
          'Cannot make the requested role changes',
          'FORBIDDEN',
        );
      }

      const updated = repository.updateRole(id, input);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      annotateAudit(c, id, {
        ...(changesPermissions
          ? {
              permissions: { before: existing.permissions, after: updated.permissions },
            }
          : {}),
        ...(existing.status !== updated.status
          ? { status: { before: existing.status, after: updated.status } }
          : {}),
      });
      return ok(c, updated, 'Role updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('role.delete', 'role'),
    casbinGuard('system:role', 'delete'),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getRoleById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      if (existing.builtIn) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Built-in system roles cannot be deleted',
          'BAD_REQUEST',
        );
      }

      if (!canManageRoles(c.get('authUser'), [id])) {
        return fail(
          c,
          403,
          ErrorCode.FORBIDDEN,
          'Cannot manage this role',
          'FORBIDDEN',
        );
      }
      repository.deleteRole(id);
      await syncCasbinPolicies();
      return ok(c, { id, deleted: true }, 'Role deleted');
    },
  )
  .get('/:id/policies', casbinGuard('system:role', 'read'), (c) => {
    const id = c.req.param('id');
    const role = repository.getRoleById(id);
    if (!role) {
      return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
    }

    const roleSub = `role:${role.code}`;
    const casbinPolicies = role.permissions.map((permission) => {
      const { obj, act } = splitPermissionCode(permission);
      return { sub: roleSub, obj, act };
    });

    return ok(c, {
      roleId: role.id,
      roleCode: role.code,
      permissions: role.permissions,
      casbinPolicies,
    });
  })
  .put(
    '/:id/policies',
    auditOperation('role.permissions.update', 'role'),
    casbinGuard('system:role', 'assign'),
    zValidator('json', updateRolePoliciesSchema, zodErrorHook),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getRoleById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      const { permissions } = c.req.valid('json');
      const actor = c.get('authUser');
      if (!canManageRoles(actor, [id]) || !canGrantPermissions(actor, permissions)) {
        return fail(
          c,
          403,
          ErrorCode.FORBIDDEN,
          'Cannot grant the selected permissions',
          'FORBIDDEN',
        );
      }
      const updated = repository.updateRolePolicies(id, permissions);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      annotateAudit(c, id, {
        permissions: { before: existing.permissions, after: updated.permissions },
      });
      return ok(c, updated, 'Role policies updated and synced to Casbin');
    },
  );
