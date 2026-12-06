import { Hono } from 'hono';
import { ErrorCode } from '@shared/api';
import { created, fail, ok } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { uploadsService } from '@server/services/uploads';
import type { AppEnv } from '@server/types';

export const uploadsRoutes = new Hono<AppEnv>()
  .use('*', jwtAuthMiddleware)
  .get('/', casbinGuard('file:upload', 'read'), (c) => ok(c, uploadsService.list()))
  .get('/:id', casbinGuard('file:upload', 'read'), (c) =>
    ok(c, uploadsService.get(c.req.param('id'))),
  )
  .get('/:id/content', casbinGuard('file:upload', 'read'), async (c) => {
    const { filename, content } = await uploadsService.getContent(c.req.param('id'));
    const encodedName = encodeURIComponent(Buffer.from(filename).toString()).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return c.body(new Uint8Array(content), 200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
  })
  .post(
    '/',
    auditOperation('upload.create', 'upload'),
    casbinGuard('file:upload', 'create'),
    async (c) => {
      let body: Record<string, string | File | (string | File)[]>;
      try {
        body = await c.req.parseBody();
      } catch {
        return fail(
          c,
          400,
          ErrorCode.BAD_REQUEST,
          'Expected multipart/form-data body with a "file" field',
          'BAD_REQUEST',
        );
      }

      const field = body['file'];
      const file = Array.isArray(field) ? field[0] : field;
      if (!(file instanceof File)) {
        return fail(
          c,
          400,
          ErrorCode.VALIDATION_ERROR,
          'A multipart "file" upload is required',
          'VALIDATION_ERROR',
        );
      }

      const record = await uploadsService.create(file, c.get('authUser').name);
      annotateAudit(c, record.id);
      return created(c, record, 'File uploaded');
    },
  )
  .delete(
    '/:id',
    auditOperation('upload.delete', 'upload'),
    casbinGuard('file:upload', 'delete'),
    (c) => {
      const id = c.req.param('id');
      uploadsService.remove(id);
      return ok(c, { id, deleted: true }, 'File deleted');
    },
  );
