import {
  IconAlertCircle,
  IconExternalLink,
  IconFile,
  IconFileCode,
  IconFileText,
  IconFileTypePdf,
  IconPhoto,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import type { PermissionCode } from '@shared/auth';
import {
  UPLOAD_ALLOWED_MIME_TYPES,
  UPLOAD_MAX_SIZE_BYTES,
  type UploadedFileRecord,
} from '@shared/upload';
import { AccessControl } from '@/auth/AccessControl';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { Popconfirm } from './Popconfirm';

export interface FileUploaderLabels {
  dropTitle?: string;
  dropSubtitle?: string;
  selectButton?: string;
  uploading?: string;
  emptyList?: string;
  openFile?: string;
  deleteFile?: string;
  deleteConfirmTitle?: string;
  deleteConfirmDesc?: (name: string) => string;
  confirmLabel?: string;
  cancelLabel?: string;
  deleteDisabledReason?: string;
  sizeLimitError?: (maxLabel: string) => string;
  typeError?: (mime: string) => string;
  uploadFailed?: string;
  uploadedFilesCount?: (count: number) => string;
}

export interface FileUploaderProps {
  files: readonly UploadedFileRecord[];
  uploading?: boolean;
  disabled?: boolean;
  canDelete?: boolean;
  deletePermission?: PermissionCode | string;
  accept?: string;
  allowedMimeTypes?: readonly string[];
  maxSizeBytes?: number;
  onUpload: (file: File) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  labels?: FileUploaderLabels;
  className?: string;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageMime(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('image/');
}

function renderFileTypeIcon(mimeType: string) {
  const normalized = mimeType.toLowerCase();
  if (normalized === 'application/pdf') {
    return (
      <IconFileTypePdf aria-hidden="true" className="size-5 text-muted-foreground" />
    );
  }
  if (normalized.startsWith('image/')) {
    return <IconPhoto aria-hidden="true" className="size-5 text-muted-foreground" />;
  }
  if (normalized === 'application/json') {
    return <IconFileCode aria-hidden="true" className="size-5 text-muted-foreground" />;
  }
  if (normalized.startsWith('text/')) {
    return <IconFileText aria-hidden="true" className="size-5 text-muted-foreground" />;
  }
  return <IconFile aria-hidden="true" className="size-5 text-muted-foreground" />;
}

export function FileUploader({
  files,
  uploading = false,
  disabled = false,
  canDelete = true,
  deletePermission,
  accept,
  allowedMimeTypes = UPLOAD_ALLOWED_MIME_TYPES,
  maxSizeBytes = UPLOAD_MAX_SIZE_BYTES,
  onUpload,
  onDelete,
  labels,
  className,
}: FileUploaderProps) {
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const progressTimerRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [localUploadingName, setLocalUploadingName] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const clearProgressTimer = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearProgressTimer, [clearProgressTimer]);

  const effectiveAccept = accept ?? allowedMimeTypes.join(',');
  const maxSizeLabel = formatFileSize(maxSizeBytes);
  const isBusy = uploading || localUploadingName !== null;
  const isDropDisabled = disabled || isBusy;

  const validateFile = useCallback(
    (file: File): string | null => {
      if (file.size > maxSizeBytes) {
        return labels?.sizeLimitError
          ? labels.sizeLimitError(maxSizeLabel)
          : `File exceeds the ${maxSizeLabel} maximum size limit.`;
      }

      if (
        allowedMimeTypes.length > 0 &&
        file.type &&
        !allowedMimeTypes.includes(file.type)
      ) {
        return labels?.typeError
          ? labels.typeError(file.type)
          : `Unsupported file type (${file.type}).`;
      }

      return null;
    },
    [allowedMimeTypes, labels, maxSizeBytes, maxSizeLabel],
  );

  const handleSelectedFile = useCallback(
    async (file: File) => {
      const error = validateFile(file);
      if (error) {
        setValidationError(error);
        return;
      }

      setValidationError(null);
      setLocalUploadingName(file.name);
      setProgress(18);
      clearProgressTimer();

      progressTimerRef.current = window.setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          return Math.min(90, prev + Math.max(4, Math.round((92 - prev) * 0.28)));
        });
      }, 160);

      try {
        await onUpload(file);
        setProgress(100);
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : (labels?.uploadFailed ?? 'Failed to upload file.');
        setValidationError(message);
      } finally {
        clearProgressTimer();
        setLocalUploadingName(null);
        setProgress(0);
      }
    },
    [clearProgressTimer, labels?.uploadFailed, onUpload, validateFile],
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void handleSelectedFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (isDropDisabled) return;
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (isDragging) setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isDropDisabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
  };

  const handleDelete = async (id: string) => {
    if (!onDelete || deletingId !== null) return;
    setDeletingId(id);
    setValidationError(null);
    try {
      await onDelete(id);
    } catch (err) {
      const message =
        err instanceof Error && err.message ? err.message : 'Failed to delete file.';
      setValidationError(message);
    } finally {
      setDeletingId(null);
    }
  };

  const progressValue = localUploadingName !== null ? progress : uploading ? 65 : 0;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={effectiveAccept}
        disabled={isDropDisabled}
        onChange={handleInputChange}
        className="sr-only"
      />

      <button
        type="button"
        disabled={isDropDisabled}
        aria-describedby={hintId}
        onClick={() => inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'group flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-7 text-center transition-colors outline-none focus-visible:border-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50',
          isDragging
            ? 'border-primary bg-accent/70'
            : 'border-border bg-muted/35 hover:border-foreground/30 hover:bg-muted/60',
        )}
      >
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-xl bg-background text-foreground shadow-xs ring-1 ring-border"
        >
          {isBusy ? (
            <Spinner className="size-4.5" />
          ) : (
            <IconUpload className="size-4.5" />
          )}
        </span>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            {isBusy
              ? (labels?.uploading ??
                (localUploadingName
                  ? `Uploading ${localUploadingName}...`
                  : 'Uploading file...'))
              : (labels?.dropTitle ?? 'Drop a file here, or click to browse')}
          </span>
          <span id={hintId} className="text-xs text-muted-foreground">
            {labels?.dropSubtitle ??
              `PNG, JPG, WebP, SVG, PDF, CSV, JSON or TXT up to ${maxSizeLabel}`}
          </span>
        </div>

        <span className="mt-1 inline-flex h-7 items-center rounded-full bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground transition-colors group-hover:bg-[var(--control-bg-hover)]">
          {labels?.selectButton ?? 'Choose file'}
        </span>
      </button>

      {isBusy ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-foreground">
              {localUploadingName ?? labels?.uploading ?? 'Uploading...'}
            </span>
            <span className="text-muted-foreground tabular-nums">{progressValue}%</span>
          </div>
          <Progress value={progressValue} className="h-1.5" />
        </div>
      ) : null}

      {validationError ? (
        <Alert
          variant="destructive"
          className="border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]"
        >
          <IconAlertCircle aria-hidden="true" />
          <AlertDescription className="text-xs text-[var(--danger-soft-foreground)]">
            {validationError}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {labels?.uploadedFilesCount
              ? labels.uploadedFilesCount(files.length)
              : `${files.length} uploaded ${files.length === 1 ? 'file' : 'files'}`}
          </span>
        </div>

        {files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-muted/25 px-4 py-5 text-center text-xs text-muted-foreground">
            {labels?.emptyList ?? 'No files uploaded yet.'}
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {files.map((file) => {
              const previewSrc = isImageMime(file.mimeType)
                ? file.previewDataUrl || file.url
                : null;
              const isDeleting = deletingId === file.id;

              const deleteButton = onDelete ? (
                <Popconfirm
                  title={labels?.deleteConfirmTitle ?? labels?.deleteFile ?? 'Delete'}
                  description={
                    labels?.deleteConfirmDesc
                      ? labels.deleteConfirmDesc(file.originalName)
                      : `Delete "${file.originalName}"?`
                  }
                  confirmLabel={labels?.confirmLabel ?? 'Confirm'}
                  cancelLabel={labels?.cancelLabel ?? 'Cancel'}
                  variant="destructive"
                  disabled={!canDelete || isDeleting || disabled}
                  onConfirm={() => handleDelete(file.id)}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={!canDelete || isDeleting || disabled}
                    aria-label={`${labels?.deleteFile ?? 'Delete'} ${file.originalName}`}
                    className="touch-target rounded-lg text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-foreground)]"
                  >
                    {isDeleting ? (
                      <Spinner aria-hidden="true" />
                    ) : (
                      <IconTrash aria-hidden="true" />
                    )}
                  </Button>
                </Popconfirm>
              ) : null;

              return (
                <li
                  key={file.id}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-2.5 transition-colors hover:bg-muted/30"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted ring-1 ring-border/70">
                    {previewSrc ? (
                      <img
                        src={previewSrc}
                        alt={file.originalName}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      renderFileTypeIcon(file.mimeType)
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-xs font-medium text-foreground">
                      {file.originalName}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="tabular-nums">{formatFileSize(file.size)}</span>
                      <span aria-hidden="true">·</span>
                      <Badge
                        variant="secondary"
                        className="h-4 border-0 bg-muted px-1.5 font-mono text-[10px] font-normal text-muted-foreground"
                      >
                        {file.mimeType}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {file.url ? (
                      <Button
                        asChild
                        variant="ghost"
                        size="icon-sm"
                        className="touch-target rounded-lg text-muted-foreground hover:text-foreground"
                      >
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${labels?.openFile ?? 'Open'} ${file.originalName}`}
                        >
                          <IconExternalLink aria-hidden="true" />
                        </a>
                      </Button>
                    ) : null}

                    {deleteButton ? (
                      deletePermission ? (
                        <AccessControl
                          code={deletePermission}
                          mode="disable"
                          disabledReason={labels?.deleteDisabledReason}
                        >
                          {deleteButton}
                        </AccessControl>
                      ) : canDelete ? (
                        deleteButton
                      ) : null
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
