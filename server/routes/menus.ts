import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { ErrorCode } from '@shared/api';
import { createMenuSchema, updateMenuSchema, type EntityStatus } from '@shared/rbac';
import { created, fail, ok, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const menusRoutes = new Hono<AppEnv>();

menusRoutes.use('*', jwtAuthMiddleware);

menusRoutes
  .get('/', casbinGuard('system:menu', 'read'), async (c) => {
    const treeParam = c.req.query('tree');
    const tree = treeParam === '1' || treeParam === 'true';
    const keyword = c.req.query('keyword')?.trim() || undefined;
    const rawStatus = c.req.query('status')?.trim();
    const status: EntityStatus | undefined =
      rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : undefined;

    const menus = await repository.readBusinessSnapshot(
      c.req.header('X-Read-Consistency'),
      () => repository.listMenus({ keyword, status, tree }),
    );
    return ok(c, menus);
  })
  .post(
    '/',
    auditOperation('menu.create', 'menu'),
    casbinGuard('system:menu', 'create'),
    zValidator('json', createMenuSchema, zodErrorHook),
    (c) => {
      const input = c.req.valid('json');
      if (input.parentId && !repository.getMenuById(input.parentId)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Parent menu does not exist',
          'BAD_REQUEST',
        );
      }

      const menu = repository.createMenu(input);
      annotateAudit(c, menu.id);
      return created(c, menu, 'Menu created');
    },
  )
  .put(
    '/:id',
    auditOperation('menu.update', 'menu'),
    casbinGuard('system:menu', 'update'),
    zValidator('json', updateMenuSchema, zodErrorHook),
    (c) => {
      const id = c.req.param('id');
      const existing = repository.getMenuById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Menu not found', 'NOT_FOUND');
      }

      const input = c.req.valid('json');
      if (input.parentId) {
        if (!repository.getMenuById(input.parentId)) {
          return fail(
            c,
            400,
            ErrorCode.BAD_REQUEST,
            'Parent menu does not exist',
            'BAD_REQUEST',
          );
        }
        if (repository.isMenuDescendant(id, input.parentId)) {
          return fail(
            c,
            400,
            ErrorCode.BAD_REQUEST,
            'Cannot assign a menu under itself or one of its descendants',
            'BAD_REQUEST',
          );
        }
      }

      const updated = repository.updateMenu(id, input);
      if (!updated) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Menu not found', 'NOT_FOUND');
      }

      return ok(c, updated, 'Menu updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('menu.delete', 'menu'),
    casbinGuard('system:menu', 'delete'),
    (c) => {
      const id = c.req.param('id');
      const existing = repository.getMenuById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'Menu not found', 'NOT_FOUND');
      }

      if (repository.hasMenuChildren(id)) {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Cannot delete a menu that still has child items',
          'BAD_REQUEST',
        );
      }

      repository.deleteMenu(id);
      return ok(c, { id, deleted: true }, 'Menu deleted');
    },
  );
