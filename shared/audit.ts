import { z } from 'zod';
import { pageQuerySchema } from './api';

const entityId = z.string().trim().min(1).max(96);
const operationName = z.string().trim().min(1).max(96);
const timestamp = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const outcome = z.enum(['succeeded', 'denied', 'failed']);
const membership = z.object({ before: z.array(entityId), after: z.array(entityId) });

export const auditChangesSchema = z.strictObject({
  roles: membership.optional(),
  permissions: membership.optional(),
  status: z
    .object({
      before: z.enum(['active', 'disabled']).nullable(),
      after: z.enum(['active', 'disabled']).nullable(),
    })
    .optional(),
  passwordReset: z.literal(true).optional(),
  exportedCount: z.number().int().nonnegative().optional(),
});

export const auditEntrySchema = z.object({
  id: z.uuid(),
  actorId: entityId,
  actorUsername: z.string().max(80),
  action: operationName,
  targetType: operationName,
  targetId: entityId.nullable(),
  outcome,
  statusCode: z.number().int().min(100).max(599),
  requestId: z.string().max(255),
  changes: auditChangesSchema,
  createdAt: timestamp,
});

export const auditQuerySchema = pageQuerySchema
  .pick({ page: true, pageSize: true })
  .extend({
    actorId: entityId.optional(),
    targetId: entityId.optional(),
    action: operationName.optional(),
    outcome: outcome.optional(),
    requestId: z.string().trim().min(1).max(255).optional(),
    from: z.coerce.number().pipe(timestamp).optional(),
    to: z.coerce.number().pipe(timestamp).optional(),
  })
  .refine(({ from, to }) => from === undefined || to === undefined || from <= to, {
    path: ['to'],
    message: 'The end time must be on or after the start time',
  });

export type AuditChanges = z.infer<typeof auditChangesSchema>;
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
