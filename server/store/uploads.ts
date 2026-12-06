import { randomUUID } from 'node:crypto';
import type { UploadedFileRecord } from '@shared/upload';
import type { StoreRequestAccess } from './types';

export function createUploadsStore(store: StoreRequestAccess) {
  return {
    listUploads(): UploadedFileRecord[] {
      return [...store.data.uploads]
        .sort((a, b) => b.uploadedAt - a.uploadedAt)
        .map((item) => ({ ...item }));
    },

    getUploadById(id: string): UploadedFileRecord | undefined {
      const found = store.data.uploads.find((item) => item.id === id);
      return found ? { ...found } : undefined;
    },

    createUpload(
      input: Omit<UploadedFileRecord, 'id' | 'url' | 'uploadedAt'>,
      content: Buffer,
    ): UploadedFileRecord {
      const id = `file-${randomUUID()}`;
      const record: UploadedFileRecord = {
        id,
        originalName: input.originalName,
        mimeType: input.mimeType,
        size: input.size,
        url: `/api/v1/uploads/${id}/content`,
        previewDataUrl: input.previewDataUrl,
        uploadedBy: input.uploadedBy,
        uploadedAt: Date.now(),
      };
      if (store.client) {
        store.pendingUploads.set(id, content);
      } else {
        (store.data.uploadContents ??= {})[id] = content.toString('base64');
      }
      store.data.uploads.unshift(record);
      store.markChanged();
      return { ...record };
    },

    async getUploadContent(id: string): Promise<Buffer | undefined> {
      const { client } = store;
      if (client) {
        const result = await client.query<{ content: Buffer }>(
          'SELECT content FROM upload_contents WHERE upload_id = $1',
          [id],
        );
        return result.rows[0]?.content;
      }
      const content = store.data.uploadContents?.[id];
      return content === undefined ? undefined : Buffer.from(content, 'base64');
    },

    deleteUpload(id: string): boolean {
      const idx = store.data.uploads.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      store.data.uploads.splice(idx, 1);
      if (store.data.uploadContents) delete store.data.uploadContents[id];
      store.markChanged();
      return true;
    },
  };
}
