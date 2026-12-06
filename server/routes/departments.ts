import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { ErrorCode } from '@shared/api';
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  type EntityStatus,
} from '@shared/rbac';
import { created, fail, ok, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const departmentsRoutes = new Hono<AppEnv>();

departmentsRoutes.use('*', jwtAuthMiddleware);

departmentsRoutes
  .get('/', casbinGuard('system:dept', 'read'), async (c) => {
    const treeParam = c.req.query('tree');
    const tree = treeParam === '1' || treeParam === 'true';
    const keyword = c.req.query('keyword')?.trim() || undefined;
    const rawStatus = c.req.query('status')?.trim();
    const status: EntityStatus | undefined =
      rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : undefined;

    const departments = await repository.readBusinessSnapshot(
      c.req.header('X-Read-Consistency'),
      () => repository.listDepartments({ keyword, status, tree }),
    );
    return ok(c, departments);
  })
  .post(
    '/',
    auditOperation('department.create', 'department'),
    casbinGuard('system:dept', 'create'),
    zValidator('json', createDepartmentSchema, zodErrorHook),
    (c) => {
      const input = c.req.valid('json');
      if (repository.hasDepartmentCode(input.code)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Department code "${input.code}" already exists`,
          'CONFLICT',
        );
      }

      if (input.parentId && !repository.getDepartmentById(input.parentId)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Parent department does not exist',
          'BAD_REQUEST',
        );
      }

      const dept = repository.createDepartment(input);
      annotateAudit(c, dept.id);
      return created(c, dept, 'Department created');
    },
  )
  .put(
    '/:id',
    auditOperation('department.update', 'department'),
    casbinGuard('system:dept', 'update'),
    zValidator('json', updateDepartmentSchema, zodErrorHook),
    (c) => {
      const id = c.req.param('id');
      const existing = repository.getDepartmentById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Department not found', 'NOT_FOUND');
      }

      const input = c.req.valid('json');
      if (input.code && repository.hasDepartmentCode(input.code, id)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Department code "${input.code}" already exists`,
          'CONFLICT',
        );
      }

      if (input.parentId) {
        if (!repository.getDepartmentById(input.parentId)) {
          return fail(
            c,
            400,
            ErrorCode.BAD_REQUEST,
            'Parent department does not exist',
            'BAD_REQUEST',
          );
        }
        if (repository.isDepartmentDescendant(id, input.parentId)) {
          return fail(
            c,
            400,
            ErrorCode.BAD_REQUEST,
            'Cannot assign a department under itself or one of its descendants',
            'BAD_REQUEST',
          );
        }
      }

      const updated = repository.updateDepartment(id, input);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Department not found', 'NOT_FOUND');
      }

      return ok(c, updated, 'Department updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('department.delete', 'department'),
    casbinGuard('system:dept', 'delete'),
    (c) => {
      const id = c.req.param('id');
      const existing = repository.getDepartmentById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Department not found', 'NOT_FOUND');
      }

      if (repository.hasDepartmentChildren(id)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Cannot delete a department that still has sub-departments',
          'BAD_REQUEST',
        );
      }

      if (repository.hasDepartmentMembers(id)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Cannot delete a department that still has assigned members',
          'BAD_REQUEST',
        );
      }

      repository.deleteDepartment(id);
      return ok(c, { id, deleted: true }, 'Department deleted');
    },
  );
