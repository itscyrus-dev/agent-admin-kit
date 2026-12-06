import type { UploadedFileRecord } from '@shared/upload';

const SEEDED_SVG_PREVIEW = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none"><rect width="128" height="128" rx="24" fill="#111111"/><rect x="28" y="28" width="32" height="32" rx="6" fill="#FAFAFA"/><rect x="68" y="28" width="32" height="32" rx="6" fill="#525252"/><rect x="28" y="68" width="32" height="32" rx="6" fill="#525252"/><rect x="68" y="68" width="32" height="32" rx="6" fill="#FAFAFA"/></svg>`,
  'utf8',
).toString('base64')}`;

export function createDemoUploads(now: number, dayMs: number): UploadedFileRecord[] {
  return [
    {
      id: 'file-001',
      originalName: 'brand-monochrome-mark.svg',
      mimeType: 'image/svg+xml',
      size: 412,
      url: '/api/v1/uploads/file-001',
      previewDataUrl: SEEDED_SVG_PREVIEW,
      uploadedBy: 'Alex Rivera',
      uploadedAt: now - 3 * dayMs,
    },
    {
      id: 'file-002',
      originalName: 'q4-security-audit-summary.pdf',
      mimeType: 'application/pdf',
      size: 248_320,
      url: '/api/v1/uploads/file-002',
      uploadedBy: 'Maya Lin',
      uploadedAt: now - dayMs,
    },
  ];
}
