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
import { syncCasbinPolicies } from '@server/lib/casbin';
import { created, fail, ok, zodErrorHook } from '@server/lib/response';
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

      const role = repository.createRole(input);
      await syncCasbinPolicies();
      return created(c, role, 'Role created');
    },
  )
  .put(
    '/:id',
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

      const updated = repository.updateRole(id, input);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      return ok(c, updated, 'Role updated');
    },
  )
  .delete('/:id', casbinGuard('system:role', 'delete'), async (c) => {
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

    repository.deleteRole(id);
    await syncCasbinPolicies();
    return ok(c, { id, deleted: true }, 'Role deleted');
  })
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
    casbinGuard('system:role', 'assign'),
    zValidator('json', updateRolePoliciesSchema, zodErrorHook),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getRoleById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      const { permissions } = c.req.valid('json');
      const updated = repository.updateRolePolicies(id, permissions);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Role not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      return ok(c, updated, 'Role policies updated and synced to Casbin');
    },
  );
