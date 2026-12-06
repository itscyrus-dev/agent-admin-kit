import { randomUUID } from 'node:crypto';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { auditChangesSchema, type AuditChanges, type AuditEntry } from '@shared/audit';
import { repository } from '@server/store/repository';
import type { AppEnv } from '@server/types';

export interface AuditedOperation {
  action: string;
  targetType: string;
  targetId?: string;
  changes?: AuditChanges;
}

type AuditContext = Context<AppEnv>;

function safeTargetId(id: string | undefined): string | undefined {
  return id && id.length <= 96 && !/[^a-zA-Z0-9_-]/.test(id) ? id : undefined;
}

export function auditOperation(action: string, targetType: string, param = 'id') {
  return createMiddleware<AppEnv>(async (c, next) => {
    c.set('auditOperation', {
      action,
      targetType,
      targetId: safeTargetId(c.req.param(param)),
    });
    await next();
  });
}

export function annotateAudit(
  c: AuditContext,
  targetId: string | undefined,
  changes: AuditChanges = {},
): void {
  const operation = c.get('auditOperation');
  if (!operation)
    throw new Error('Audit middleware must be registered for this operation.');
  operation.targetId = safeTargetId(targetId) ?? operation.targetId;
  operation.changes = { ...operation.changes, ...auditChangesSchema.parse(changes) };
}

function getEntry(c: AuditContext, statusCode: number): AuditEntry | undefined {
  const operation = c.get('auditOperation');
  const actor = c.get('authUser');
  if (!operation || !actor) return undefined;
  const outcome =
    statusCode < 400 ? 'succeeded' : statusCode === 403 ? 'denied' : 'failed';
  return {
    id: randomUUID(),
    actorId: actor.id,
    actorUsername: actor.username,
    action: operation.action,
    targetType: operation.targetType,
    targetId: operation.targetId ?? null,
    outcome,
    statusCode,
    requestId: c.get('requestId'),
    changes: outcome === 'succeeded' ? (operation.changes ?? {}) : {},
    createdAt: Date.now(),
  };
}

export async function recordAuditSuccess(c: AuditContext): Promise<void> {
  const entry = getEntry(c, c.res.status);
  if (entry) await repository.appendAuditEntry(entry);
}

export async function recordAuditFailure(
  c: AuditContext,
  statusCode: number,
): Promise<void> {
  const entry = getEntry(c, statusCode);
  if (!entry) return;
  try {
    await repository.appendFailedAuditEntry(entry);
  } catch {
    console.error(
      '[agent-admin-api] Could not record unsuccessful management operation',
      {
        requestId: entry.requestId,
        action: entry.action,
      },
    );
  }
}
