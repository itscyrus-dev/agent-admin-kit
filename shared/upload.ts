export const UPLOAD_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const UPLOAD_ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
] as const;

export interface UploadedFileRecord {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  previewDataUrl?: string;
  uploadedBy: string;
  uploadedAt: number;
}
