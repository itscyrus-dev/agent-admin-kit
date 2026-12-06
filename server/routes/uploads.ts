import { Hono } from 'hono';
import { ErrorCode } from '@shared/api';
import { UPLOAD_ALLOWED_MIME_TYPES, UPLOAD_MAX_SIZE_BYTES } from '@shared/upload';
import { created, fail, ok } from '@server/lib/response';
import { annotateAudit, auditOperation } from '@server/middleware/audit';
import { jwtAuthMiddleware } from '@server/middleware/auth';
import { casbinGuard } from '@server/middleware/casbin';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

const ALLOWED_MIME_SET = new Set<string>(UPLOAD_ALLOWED_MIME_TYPES);
const IMAGE_PREVIEW_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export const uploadsRoutes = new Hono<AppEnv>();

uploadsRoutes.use('*', jwtAuthMiddleware);

uploadsRoutes
  .get('/', casbinGuard('file:upload', 'read'), (c) => {
    const files = repository.listUploads();
    return ok(c, files);
  })
  .get('/:id', casbinGuard('file:upload', 'read'), (c) => {
    const id = c.req.param('id');
    const file = repository.getUploadById(id);
    if (!file) {
      return fail(c, 404, ErrorCode.NOT_FOUND, 'File not found', 'NOT_FOUND');
    }
    return ok(c, file);
  })
  .get('/:id/content', casbinGuard('file:upload', 'read'), async (c) => {
    const file = repository.getUploadById(c.req.param('id'));
    const content = file && (await repository.getUploadContent(file.id));
    if (!file || !content) {
      return fail(c, 404, ErrorCode.NOT_FOUND, 'File content not found', 'NOT_FOUND');
    }
    const filename = encodeURIComponent(
      Buffer.from(file.originalName).toString(),
    ).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return c.body(new Uint8Array(content), 200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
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

      const rawFile = body['file'];
      const file = Array.isArray(rawFile) ? rawFile[0] : rawFile;

      if (!(file instanceof File)) {
        return fail(
          c,
          400,
          ErrorCode.VALIDATION_ERROR,
          'A multipart "file" upload is required',
          'VALIDATION_ERROR',
        );
      }

      const normalizedMime = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
      if (!ALLOWED_MIME_SET.has(normalizedMime)) {
        return fail(
          c,
          415,
          ErrorCode.UNSUPPORTED_MEDIA_TYPE,
          `Unsupported file type "${normalizedMime || 'unknown'}"`,
          'UNSUPPORTED_MEDIA_TYPE',
        );
      }

      if (file.size > UPLOAD_MAX_SIZE_BYTES) {
        return fail(
          c,
          413,
          ErrorCode.PAYLOAD_TOO_LARGE,
          `File exceeds maximum size limit of ${Math.round(UPLOAD_MAX_SIZE_BYTES / (1024 * 1024))} MB`,
          'PAYLOAD_TOO_LARGE',
        );
      }

      const content = Buffer.from(await file.arrayBuffer());
      let previewDataUrl: string | undefined;
      if (normalizedMime.startsWith('image/') && file.size < IMAGE_PREVIEW_MAX_BYTES) {
        previewDataUrl = `data:${normalizedMime};base64,${content.toString('base64')}`;
      }

      const authUser = c.get('authUser');
      const record = repository.createUpload(
        {
          originalName: file.name || 'untitled',
          mimeType: normalizedMime,
          size: file.size,
          previewDataUrl,
          uploadedBy: authUser.name,
        },
        content,
      );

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
      const existing = repository.getUploadById(id);
      if (!existing) {
        return fail(c, 404, ErrorCode.NOT_FOUND, 'File not found', 'NOT_FOUND');
      }

      repository.deleteUpload(id);
      return ok(c, { id, deleted: true }, 'File deleted');
    },
  );
