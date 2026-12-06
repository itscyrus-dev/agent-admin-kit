import { UPLOAD_ALLOWED_MIME_TYPES, UPLOAD_MAX_SIZE_BYTES } from '@shared/upload';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

const allowedMimes = new Set<string>(UPLOAD_ALLOWED_MIME_TYPES);
const imagePreviewMaxBytes = 2 * 1024 * 1024;

export const uploadsService = {
  list() {
    return repository.listUploads();
  },

  get(id: string) {
    const file = repository.getUploadById(id);
    if (!file) throw new ServiceError('NOT_FOUND', 'File not found');
    return file;
  },

  async getContent(id: string) {
    const file = repository.getUploadById(id);
    const content = file && (await repository.getUploadContent(file.id));
    if (!file || !content)
      throw new ServiceError('NOT_FOUND', 'File content not found');
    return { filename: file.originalName, content };
  },

  async create(file: File, uploadedBy: string) {
    const mimeType = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
    if (!allowedMimes.has(mimeType)) {
      throw new ServiceError(
        'UNSUPPORTED_MEDIA_TYPE',
        `Unsupported file type "${mimeType || 'unknown'}"`,
      );
    }
    if (file.size > UPLOAD_MAX_SIZE_BYTES) {
      throw new ServiceError(
        'PAYLOAD_TOO_LARGE',
        `File exceeds maximum size limit of ${Math.round(UPLOAD_MAX_SIZE_BYTES / (1024 * 1024))} MB`,
      );
    }

    const content = Buffer.from(await file.arrayBuffer());
    const previewDataUrl =
      mimeType.startsWith('image/') && file.size < imagePreviewMaxBytes
        ? `data:${mimeType};base64,${content.toString('base64')}`
        : undefined;

    return repository.createUpload(
      {
        originalName: file.name || 'untitled',
        mimeType,
        size: file.size,
        previewDataUrl,
        uploadedBy,
      },
      content,
    );
  },

  remove(id: string): void {
    if (!repository.deleteUpload(id))
      throw new ServiceError('NOT_FOUND', 'File not found');
  },
};
