import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { ErrorCode, pageQuerySchema } from '@shared/api';
import { createUserSchema, updateStatusSchema, updateUserSchema } from '@shared/rbac';
import { syncCasbinPolicies } from '@server/lib/casbin';
import { created, fail, ok, paginated, zodErrorHook } from '@server/lib/response';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { isBuiltInDemoUser, repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const listUsersQuerySchema = pageQuerySchema.extend({
  status: z.preprocess(emptyToUndefined, z.enum(['active', 'disabled']).optional()),
  departmentId: z.preprocess(emptyToUndefined, z.string().trim().max(64).optional()),
  roleId: z.preprocess(emptyToUndefined, z.string().trim().max(64).optional()),
});

export const usersRoutes = new Hono<AppEnv>();

usersRoutes.use('*', jwtAuthMiddleware);

usersRoutes
  .get(
    '/',
    casbinGuard('system:user', 'read'),
    zValidator('query', listUsersQuerySchema, zodErrorHook),
    (c) => {
      const query = c.req.valid('query');
      const result = repository.listUsers(query);
      return paginated(c, result);
    },
  )
  .post(
    '/',
    casbinGuard('system:user', 'create'),
    zValidator('json', createUserSchema, zodErrorHook),
    async (c) => {
      const input = c.req.valid('json');

      if (repository.hasUsername(input.username)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Username "${input.username}" already exists`,
          'CONFLICT',
        );
      }

      if (repository.hasEmail(input.email)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Email "${input.email}" is already in use`,
          'CONFLICT',
        );
      }

      if (!repository.getDepartmentById(input.departmentId)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Selected department does not exist',
          'BAD_REQUEST',
        );
      }

      if (!repository.hasAllRoleIds(input.roleIds)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'One or more selected roles do not exist',
          'BAD_REQUEST',
        );
      }

      const user = repository.createUser(input);
      await syncCasbinPolicies();
      return created(c, user, 'User created');
    },
  )
  .put(
    '/:id',
    casbinGuard('system:user', 'update'),
    zValidator('json', updateUserSchema, zodErrorHook),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getUserById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'User not found', 'NOT_FOUND');
      }

      const input = c.req.valid('json');

      if (input.email && repository.hasEmail(input.email, id)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Email "${input.email}" is already in use`,
          'CONFLICT',
        );
      }

      if (input.departmentId && !repository.getDepartmentById(input.departmentId)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Selected department does not exist',
          'BAD_REQUEST',
        );
      }

      if (input.roleIds && !repository.hasAllRoleIds(input.roleIds)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'One or more selected roles do not exist',
          'BAD_REQUEST',
        );
      }

      const isSuper = repository.isUserSuperAdmin(id);
      if (isSuper) {
        const superRole = repository
          .getRawRoles()
          .find((role) => role.code === 'super');
        const removesSuperRole =
          superRole !== undefined &&
          input.roleIds !== undefined &&
          !input.roleIds.includes(superRole.id);
        const disablesUser = input.status === 'disabled';

        if (
          (removesSuperRole || disablesUser) &&
          repository.countActiveSuperAdmins(id) === 0
        ) {
          return fail(
            c,
            400,
            ErrorCode.BAD_REQUEST,
            'Cannot disable or remove super role from the last active Super Admin',
            'BAD_REQUEST',
          );
        }
      }

      const updated = repository.updateUser(id, input);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'User not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      return ok(c, updated, 'User updated');
    },
  )
  .patch(
    '/:id/status',
    casbinGuard('system:user', 'update'),
    zValidator('json', updateStatusSchema, zodErrorHook),
    async (c) => {
      const id = c.req.param('id');
      const existing = repository.getUserById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'User not found', 'NOT_FOUND');
      }

      const { status } = c.req.valid('json');
      const authUser = c.get('authUser');

      if (status === 'disabled' && id === authUser.id) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'You cannot disable your own account',
          'BAD_REQUEST',
        );
      }

      if (
        status === 'disabled' &&
        repository.isUserSuperAdmin(id) &&
        repository.countActiveSuperAdmins(id) === 0
      ) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Cannot disable the last active Super Admin',
          'BAD_REQUEST',
        );
      }

      const updated = repository.updateUserStatus(id, status);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'User not found', 'NOT_FOUND');
      }

      await syncCasbinPolicies();
      return ok(c, updated, 'User status updated');
    },
  )
  .delete('/:id', casbinGuard('system:user', 'delete'), async (c) => {
    const id = c.req.param('id');
    const existing = repository.getUserById(id);
    if (!existing) {
      return fail(c, 404, ErrorCode.NOT_FOUND, 'User not found', 'NOT_FOUND');
    }

    const authUser = c.get('authUser');
    if (id === authUser.id) {
      return fail(
        c,
        400,
        ErrorCode.BAD_REQUEST,
        'You cannot delete your own account',
        'BAD_REQUEST',
      );
    }

    if (isBuiltInDemoUser(existing.username)) {
      return fail(
        c,
        400,
        ErrorCode.BAD_REQUEST,
        'Built-in demo accounts cannot be deleted',
        'BAD_REQUEST',
      );
    }

    if (
      repository.isUserSuperAdmin(id) &&
      repository.countActiveSuperAdmins(id) === 0
    ) {
      return fail(
        c,
        400,
        ErrorCode.BAD_REQUEST,
        'Cannot delete the last Super Admin account',
        'BAD_REQUEST',
      );
    }

    repository.deleteUser(id);
    await syncCasbinPolicies();
    return ok(c, { id, deleted: true }, 'User deleted');
  });
