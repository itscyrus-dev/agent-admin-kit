import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { auditQuerySchema } from '@shared/audit';
import {
  createDepartmentSchema,
  createDictItemSchema,
  createDictTypeSchema,
  createMenuSchema,
  createRoleSchema,
  createUserSchema,
  entityListQuerySchema,
  listRolesQuerySchema,
  listUsersQuerySchema,
  treeListQuerySchema,
  updateDepartmentSchema,
  updateDictItemSchema,
  updateDictTypeSchema,
  updateMenuSchema,
  updateRolePoliciesSchema,
  updateRoleSchema,
  updateStatusSchema,
  updateUserSchema,
} from '@shared/rbac';
import { created, ok, paginated, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { auditService } from '@server/services/audit';
import { departmentsService } from '@server/services/departments';
import { dictsService } from '@server/services/dicts';
import { menusService } from '@server/services/menus';
import { rolesService } from '@server/services/roles';
import { usersService } from '@server/services/users';
import type { AppEnv } from '@server/types';

const auditRoutes = new Hono<AppEnv>().get(
  '/',
  jwtAuthMiddleware,
  casbinGuard('system:audit', 'read'),
  zValidator('query', auditQuerySchema, zodErrorHook),
  async (c) => {
    c.header('Cache-Control', 'private, no-store');
    return paginated(c, await auditService.list(c.req.valid('query')));
  },
);

const usersRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get(
    '/',
    casbinGuard('system:user', 'read'),
    zValidator('query', listUsersQuerySchema, zodErrorHook),
    (c) => paginated(c, usersService.list(c.req.valid('query'))),
  )
  .post(
    '/export',
    auditOperation('user.export', 'user'),
    casbinGuard('system:user', 'export'),
    casbinGuard('system:user', 'read'),
    zValidator('json', listUsersQuerySchema, zodErrorHook),
    (c) => {
      const { items } = usersService.list(c.req.valid('json'));
      annotateAudit(c, undefined, { exportedCount: items.length });
      c.header('Cache-Control', 'private, no-store');
      return ok(c, { items });
    },
  )
  .post(
    '/',
    auditOperation('user.create', 'user'),
    casbinGuard('system:user', 'create'),
    zValidator('json', createUserSchema, zodErrorHook),
    async (c) => {
      const { user, changes } = await usersService.create(
        c.req.valid('json'),
        c.get('authUser'),
      );
      annotateAudit(c, user.id, changes);
      return created(c, user, 'User created');
    },
  )
  .put(
    '/:id',
    auditOperation('user.update', 'user'),
    casbinGuard('system:user', 'update'),
    zValidator('json', updateUserSchema, zodErrorHook),
    async (c) => {
      const { user, changes } = await usersService.update(
        c.req.param('id'),
        c.req.valid('json'),
        c.get('authUser'),
      );
      annotateAudit(c, user.id, changes);
      return ok(c, user, 'User updated');
    },
  )
  .patch(
    '/:id/status',
    auditOperation('user.status.update', 'user'),
    casbinGuard('system:user', 'update'),
    zValidator('json', updateStatusSchema, zodErrorHook),
    async (c) => {
      const { user, changes } = await usersService.updateStatus(
        c.req.param('id'),
        c.req.valid('json').status,
        c.get('authUser'),
      );
      annotateAudit(c, user.id, changes);
      return ok(c, user, 'User status updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('user.delete', 'user'),
    casbinGuard('system:user', 'delete'),
    async (c) => {
      const id = c.req.param('id');
      await usersService.remove(id, c.get('authUser'));
      return ok(c, { id, deleted: true }, 'User deleted');
    },
  );

const rolesRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get(
    '/',
    casbinGuard('system:role', 'read'),
    zValidator('query', listRolesQuerySchema, zodErrorHook),
    (c) => ok(c, rolesService.list(c.req.valid('query'))),
  )
  .post(
    '/',
    auditOperation('role.create', 'role'),
    casbinGuard('system:role', 'create'),
    zValidator('json', createRoleSchema, zodErrorHook),
    async (c) => {
      const { role, changes } = await rolesService.create(
        c.req.valid('json'),
        c.get('authUser'),
      );
      annotateAudit(c, role.id, changes);
      return created(c, role, 'Role created');
    },
  )
  .put(
    '/:id',
    auditOperation('role.update', 'role'),
    casbinGuard('system:role', 'update'),
    zValidator('json', updateRoleSchema, zodErrorHook),
    async (c) => {
      const { role, changes } = await rolesService.update(
        c.req.param('id'),
        c.req.valid('json'),
        c.get('authUser'),
      );
      annotateAudit(c, role.id, changes);
      return ok(c, role, 'Role updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('role.delete', 'role'),
    casbinGuard('system:role', 'delete'),
    async (c) => {
      const id = c.req.param('id');
      await rolesService.remove(id, c.get('authUser'));
      return ok(c, { id, deleted: true }, 'Role deleted');
    },
  )
  .get('/:id/policies', casbinGuard('system:role', 'read'), (c) =>
    ok(c, rolesService.getPolicies(c.req.param('id'))),
  )
  .put(
    '/:id/policies',
    auditOperation('role.permissions.update', 'role'),
    casbinGuard('system:role', 'assign'),
    zValidator('json', updateRolePoliciesSchema, zodErrorHook),
    async (c) => {
      const { role, changes } = await rolesService.updatePolicies(
        c.req.param('id'),
        c.req.valid('json'),
        c.get('authUser'),
      );
      annotateAudit(c, role.id, changes);
      return ok(c, role, 'Role policies updated and synced to Casbin');
    },
  );

const menusRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get(
    '/',
    casbinGuard('system:menu', 'read'),
    zValidator('query', treeListQuerySchema, zodErrorHook),
    async (c) => {
      const menus = await menusService.list(
        c.req.valid('query'),
        c.req.header('X-Read-Consistency'),
      );
      return ok(c, menus);
    },
  )
  .post(
    '/',
    auditOperation('menu.create', 'menu'),
    casbinGuard('system:menu', 'create'),
    zValidator('json', createMenuSchema, zodErrorHook),
    (c) => {
      const menu = menusService.create(c.req.valid('json'));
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
      const menu = menusService.update(c.req.param('id'), c.req.valid('json'));
      return ok(c, menu, 'Menu updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('menu.delete', 'menu'),
    casbinGuard('system:menu', 'delete'),
    (c) => {
      const id = c.req.param('id');
      menusService.remove(id);
      return ok(c, { id, deleted: true }, 'Menu deleted');
    },
  );

const departmentsRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get(
    '/',
    casbinGuard('system:dept', 'read'),
    zValidator('query', treeListQuerySchema, zodErrorHook),
    async (c) => {
      const departments = await departmentsService.list(
        c.req.valid('query'),
        c.req.header('X-Read-Consistency'),
      );
      return ok(c, departments);
    },
  )
  .post(
    '/',
    auditOperation('department.create', 'department'),
    casbinGuard('system:dept', 'create'),
    zValidator('json', createDepartmentSchema, zodErrorHook),
    (c) => {
      const department = departmentsService.create(c.req.valid('json'));
      annotateAudit(c, department.id);
      return created(c, department, 'Department created');
    },
  )
  .put(
    '/:id',
    auditOperation('department.update', 'department'),
    casbinGuard('system:dept', 'update'),
    zValidator('json', updateDepartmentSchema, zodErrorHook),
    (c) => {
      const department = departmentsService.update(
        c.req.param('id'),
        c.req.valid('json'),
      );
      return ok(c, department, 'Department updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('department.delete', 'department'),
    casbinGuard('system:dept', 'delete'),
    (c) => {
      const id = c.req.param('id');
      departmentsService.remove(id);
      return ok(c, { id, deleted: true }, 'Department deleted');
    },
  );

const dictsRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get(
    '/',
    casbinGuard('system:dict', 'read'),
    zValidator('query', entityListQuerySchema, zodErrorHook),
    async (c) => {
      const types = await dictsService.listTypes(
        c.req.valid('query'),
        c.req.header('X-Read-Consistency'),
      );
      return ok(c, types);
    },
  )
  .post(
    '/',
    auditOperation('dictionary.create', 'dictionary'),
    casbinGuard('system:dict', 'create'),
    zValidator('json', createDictTypeSchema, zodErrorHook),
    (c) => {
      const dictType = dictsService.createType(c.req.valid('json'));
      annotateAudit(c, dictType.id);
      return created(c, dictType, 'Dictionary created');
    },
  )
  .put(
    '/:id',
    auditOperation('dictionary.update', 'dictionary'),
    casbinGuard('system:dict', 'update'),
    zValidator('json', updateDictTypeSchema, zodErrorHook),
    (c) => {
      const dictType = dictsService.updateType(c.req.param('id'), c.req.valid('json'));
      return ok(c, dictType, 'Dictionary updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('dictionary.delete', 'dictionary'),
    casbinGuard('system:dict', 'delete'),
    (c) => {
      const id = c.req.param('id');
      dictsService.removeType(id);
      return ok(c, { id, deleted: true }, 'Dictionary deleted');
    },
  )
  .get('/:code/items', casbinGuard('system:dict', 'read'), (c) =>
    ok(c, dictsService.listItems(c.req.param('code'))),
  )
  .post(
    '/:code/items',
    auditOperation('dictionary-item.create', 'dictionary-item'),
    casbinGuard('system:dict', 'create'),
    zValidator('json', createDictItemSchema, zodErrorHook),
    (c) => {
      const item = dictsService.createItem(c.req.param('code'), c.req.valid('json'));
      annotateAudit(c, item.id);
      return created(c, item, 'Dictionary item created');
    },
  )
  .put(
    '/:code/items/:itemId',
    auditOperation('dictionary-item.update', 'dictionary-item', 'itemId'),
    casbinGuard('system:dict', 'update'),
    zValidator('json', updateDictItemSchema, zodErrorHook),
    (c) => {
      const item = dictsService.updateItem(
        c.req.param('code'),
        c.req.param('itemId'),
        c.req.valid('json'),
      );
      return ok(c, item, 'Dictionary item updated');
    },
  )
  .delete(
    '/:code/items/:itemId',
    auditOperation('dictionary-item.delete', 'dictionary-item', 'itemId'),
    casbinGuard('system:dict', 'delete'),
    (c) => {
      const itemId = c.req.param('itemId');
      dictsService.removeItem(c.req.param('code'), itemId);
      return ok(c, { id: itemId, deleted: true }, 'Dictionary item deleted');
    },
  );

export const systemRoutes = new Hono<AppEnv>()
  .route('/audit-logs', auditRoutes)
  .route('/users', usersRoutes)
  .route('/roles', rolesRoutes)
  .route('/menus', menusRoutes)
  .route('/departments', departmentsRoutes)
  .route('/dicts', dictsRoutes);
