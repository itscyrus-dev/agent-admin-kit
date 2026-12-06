import { IconAlertCircle, IconLock, IconReload, IconUpload } from '@tabler/icons-react';
import { useCallback, useEffect, useState } from 'react';
import type { UploadedFileRecord } from '@shared/upload';
import { useAccess } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import { FileUploader, PageHeader, StatusBadge } from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useI18n } from '@/i18n';
import { uploadsApi } from '@/lib/adminApi';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function KitUploadPage() {
  const { t } = useI18n();
  const { hasPermission } = useAccess();
  const { showToast, updateToast } = useToast();

  const canReadUploads = hasPermission('file:upload:read');
  const canCreateUploads = hasPermission('file:upload:create');

  const [files, setFiles] = useState<UploadedFileRecord[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadFilesError, setLoadFilesError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadFiles = useCallback(async () => {
    if (!canReadUploads) {
      setFiles([]);
      return;
    }
    setLoadingFiles(true);
    setLoadFilesError(null);
    try {
      const result = await uploadsApi.list();
      setFiles(result);
    } catch (error) {
      setLoadFilesError(getErrorMessage(error, t('crud.loadFailed')));
    } finally {
      setLoadingFiles(false);
    }
  }, [canReadUploads, t]);

  useEffect(() => {
    if (!canReadUploads) return;
    let cancelled = false;
    void uploadsApi
      .list()
      .then((result) => {
        if (!cancelled) {
          setFiles(result);
          setLoadFilesError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadFilesError(getErrorMessage(error, t('crud.loadFailed')));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canReadUploads, t]);

  const handleUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const created = await uploadsApi.upload(file);
        setFiles((prev) => [created, ...prev]);
        showToast({
          variant: 'success',
          title: t('upload.success', { name: created.originalName }),
        });
      } catch (error) {
        showToast({
          variant: 'error',
          title: t('upload.failed', {
            message: getErrorMessage(error, 'Upload failed'),
          }),
        });
        throw error;
      } finally {
        setUploading(false);
      }
    },
    [showToast, t],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      const target = files.find((item) => item.id === id);
      const name = target?.originalName ?? id;
      const toastId = showToast({
        variant: 'loading',
        placement: 'top-center',
        title: t('crud.deleting', { name }),
      });
      try {
        await uploadsApi.remove(id);
        setFiles((prev) => prev.filter((item) => item.id !== id));
        updateToast(toastId, {
          variant: 'success',
          title: t('upload.deleted', { name }),
        });
      } catch (error) {
        updateToast(toastId, {
          variant: 'error',
          title: t('crud.actionFailed', {
            message: getErrorMessage(error, 'Delete failed'),
          }),
        });
        throw error;
      }
    },
    [files, showToast, t, updateToast],
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={t('kitDemo.uploadSection')}
        description={t('kitDemo.uploadDesc')}
        badge={
          <StatusBadge
            tone="success"
            label={`${t('crud.totalCount', { count: files.length })} · API`}
          />
        }
      />

      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <IconUpload aria-hidden="true" className="size-4 text-primary" />
            <span>FileUploader</span>
          </CardTitle>
          <CardDescription className="text-xs">
            /api/v1/uploads · MIME &amp; 5 MB validation · Casbin RBAC
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!canReadUploads || loadingFiles}
              onClick={() => void loadFiles()}
              className="h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs hover:bg-[var(--control-bg-hover)]"
            >
              <IconReload
                aria-hidden="true"
                data-icon="inline-start"
                className={cn(loadingFiles && 'animate-spin')}
              />
              <span>{t('crud.refresh')}</span>
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-0">
          {!canCreateUploads ? (
            <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/45 px-3.5 py-2.5 text-xs text-muted-foreground">
              <IconLock
                aria-hidden="true"
                className="size-4 shrink-0 text-foreground"
              />
              <span>
                {t('forbidden.requiredPermission', {
                  permission: 'file:upload:create',
                })}
              </span>
            </div>
          ) : null}

          {loadFilesError ? (
            <Alert variant="destructive" className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="flex items-center justify-between gap-2 text-xs">
                <span>{loadFilesError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => void loadFiles()}
                >
                  {t('common.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <FileUploader
            files={files}
            uploading={uploading}
            disabled={!canCreateUploads}
            deletePermission="file:upload:delete"
            onUpload={handleUpload}
            onDelete={handleDelete}
            labels={{
              dropTitle: t('upload.dropTitle'),
              dropSubtitle: t('upload.dropHint', { maxSize: '5 MB' }),
              selectButton: t('upload.browse'),
              uploading: t('upload.uploading'),
              emptyList: t('upload.empty'),
              openFile: t('upload.preview'),
              deleteFile: t('upload.delete'),
              deleteConfirmTitle: t('crud.confirmDelete'),
              deleteConfirmDesc: (name) => t('crud.deletePrompt', { name }),
              confirmLabel: t('crud.confirmAction'),
              cancelLabel: t('common.cancel'),
              deleteDisabledReason: t('forbidden.requiredPermission', {
                permission: 'file:upload:delete',
              }),
              sizeLimitError: (maxLabel) =>
                t('upload.maxSizeError', { name: 'file', maxSize: maxLabel }),
              typeError: (mime) => t('upload.invalidTypeError', { name: mime }),
              uploadFailed: t('upload.failed', { message: t('crud.loadFailed') }),
              uploadedFilesCount: (count) => t('crud.totalCount', { count }),
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
