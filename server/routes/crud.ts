import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { z } from 'zod';
import { ErrorCode } from '@shared/api';
import { crudIdSchema, crudQuerySchema, crudRecordSchema } from '@shared/crud';
import { created, fail, ok, paginated, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { createCrudStore } from '@server/store/crud';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export function createCrudResource(resource: string, schema: z.ZodObject) {
  const permission = `system:${resource}`;
  const store = createCrudStore(resource);
  const updateSchema = schema.partial();
  const routes = new Hono<AppEnv>();
  const notFound = (c: Parameters<typeof fail>[0]) =>
    fail(c, 404, ErrorCode.NOT_FOUND, 'Record not found', 'NOT_FOUND');

  routes.use('*', jwtAuthMiddleware);
  routes.get(
    '/',
    casbinGuard(permission, 'read'),
    zValidator('query', crudQuerySchema, zodErrorHook),
    async (c) => {
      const query = c.req.valid('query');
      const page = await repository.readBusiness(
        c.req.header('X-Read-Consistency'),
        () => store.list(query),
      );
      return paginated(c, page);
    },
  );
  routes.get(
    '/:id',
    casbinGuard(permission, 'read'),
    zValidator('param', crudIdSchema, zodErrorHook),
    async (c) => {
      const record = await store.get(c.req.valid('param').id);
      return record ? ok(c, record) : notFound(c);
    },
  );
  routes.post(
    '/',
    auditOperation(`${resource}.create`, resource),
    casbinGuard(permission, 'create'),
    zValidator('json', schema, zodErrorHook),
    async (c) => {
      const record = await store.create(c.req.valid('json'));
      annotateAudit(c, record.id);
      return created(c, record);
    },
  );
  routes.put(
    '/:id',
    auditOperation(`${resource}.update`, resource),
    casbinGuard(permission, 'update'),
    zValidator('param', crudIdSchema, zodErrorHook),
    zValidator('json', updateSchema, zodErrorHook),
    async (c) => {
      const updated = await store.update(c.req.valid('param').id, c.req.valid('json'));
      return updated ? ok(c, updated) : notFound(c);
    },
  );
  routes.delete(
    '/:id',
    auditOperation(`${resource}.delete`, resource),
    casbinGuard(permission, 'delete'),
    zValidator('param', crudIdSchema, zodErrorHook),
    async (c) => {
      const { id } = c.req.valid('param');
      return (await store.remove(id)) ? ok(c, { id, deleted: true }) : notFound(c);
    },
  );

  return {
    path: `/system/${resource}`,
    permission,
    request: schema,
    update: updateSchema,
    record: crudRecordSchema(schema),
    routes,
  };
}

export type CrudResource = ReturnType<typeof createCrudResource>;
