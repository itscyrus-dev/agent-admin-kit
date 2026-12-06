import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { ErrorCode } from '@shared/api';
import {
  createDictItemSchema,
  createDictTypeSchema,
  updateDictItemSchema,
  updateDictTypeSchema,
  type EntityStatus,
} from '@shared/rbac';
import { created, fail, ok, zodErrorHook } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export const dictsRoutes = new Hono<AppEnv>();

dictsRoutes.use('*', jwtAuthMiddleware);

dictsRoutes
  .get('/', casbinGuard('system:dict', 'read'), async (c) => {
    const keyword = c.req.query('keyword')?.trim() || undefined;
    const rawStatus = c.req.query('status')?.trim();
    const status: EntityStatus | undefined =
      rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : undefined;

    const types = await repository.readBusinessSnapshot(
      c.req.header('X-Read-Consistency'),
      () => repository.listDictTypes({ keyword, status }),
    );
    return ok(c, types);
  })
  .post(
    '/',
    auditOperation('dictionary.create', 'dictionary'),
    casbinGuard('system:dict', 'create'),
    zValidator('json', createDictTypeSchema, zodErrorHook),
    (c) => {
      const input = c.req.valid('json');
      if (repository.hasDictTypeCode(input.code)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Dictionary code "${input.code}" already exists`,
          'CONFLICT',
        );
      }

      const dictType = repository.createDictType(input);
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
      const id = c.req.param('id');
      const existing = repository.getDictTypeById(id);
      if (!existing) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary type not found',
          'NOT_FOUND',
        );
      }

      const input = c.req.valid('json');
      const updated = repository.updateDictType(id, input);
      if (!updated) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary type not found',
          'NOT_FOUND',
        );
      }

      return ok(c, updated, 'Dictionary updated');
    },
  )
  .delete(
    '/:id',
    auditOperation('dictionary.delete', 'dictionary'),
    casbinGuard('system:dict', 'delete'),
    (c) => {
      const id = c.req.param('id');
      const existing = repository.getDictTypeById(id);
      if (!existing) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary type not found',
          'NOT_FOUND',
        );
      }

      repository.deleteDictType(id);
      return ok(c, { id, deleted: true }, 'Dictionary deleted');
    },
  )
  .get('/:code/items', casbinGuard('system:dict', 'read'), (c) => {
    const code = c.req.param('code');
    const dictType = repository.getDictTypeByCode(code);
    if (!dictType) {
      return fail(
        c,
        404,
        ErrorCode.NOT_FOUND,
        `Dictionary "${code}" not found`,
        'NOT_FOUND',
      );
    }

    const items = repository.listDictItems(dictType.code);
    return ok(c, items);
  })
  .post(
    '/:code/items',
    auditOperation('dictionary-item.create', 'dictionary-item'),
    casbinGuard('system:dict', 'create'),
    zValidator('json', createDictItemSchema, zodErrorHook),
    (c) => {
      const code = c.req.param('code');
      const dictType = repository.getDictTypeByCode(code);
      if (!dictType) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          `Dictionary "${code}" not found`,
          'NOT_FOUND',
        );
      }

      const input = c.req.valid('json');
      if (repository.hasDictItemValue(dictType.code, input.value)) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Item value "${input.value}" already exists in "${dictType.code}"`,
          'CONFLICT',
        );
      }

      const item = repository.createDictItem(dictType.code, input);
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
      const code = c.req.param('code');
      const itemId = c.req.param('itemId');
      const dictType = repository.getDictTypeByCode(code);
      if (!dictType) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          `Dictionary "${code}" not found`,
          'NOT_FOUND',
        );
      }

      const existing = repository.getDictItemById(dictType.code, itemId);
      if (!existing) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary item not found',
          'NOT_FOUND',
        );
      }

      const input = c.req.valid('json');
      if (
        input.value &&
        repository.hasDictItemValue(dictType.code, input.value, itemId)
      ) {
        return fail(
          c,
          409,
          ErrorCode.CONFLICT,
          `Item value "${input.value}" already exists in "${dictType.code}"`,
          'CONFLICT',
        );
      }

      const updated = repository.updateDictItem(dictType.code, itemId, input);
      if (!updated) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary item not found',
          'NOT_FOUND',
        );
      }

      return ok(c, updated, 'Dictionary item updated');
    },
  )
  .delete(
    '/:code/items/:itemId',
    auditOperation('dictionary-item.delete', 'dictionary-item', 'itemId'),
    casbinGuard('system:dict', 'delete'),
    (c) => {
      const code = c.req.param('code');
      const itemId = c.req.param('itemId');
      const dictType = repository.getDictTypeByCode(code);
      if (!dictType) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          `Dictionary "${code}" not found`,
          'NOT_FOUND',
        );
      }

      const existing = repository.getDictItemById(dictType.code, itemId);
      if (!existing) {
        return fail(
          c,
          404,
          ErrorCode.NOT_FOUND,
          'Dictionary item not found',
          'NOT_FOUND',
        );
      }

      repository.deleteDictItem(dictType.code, itemId);
      return ok(c, { id: itemId, deleted: true }, 'Dictionary item deleted');
    },
  );
